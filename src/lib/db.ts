import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Client } from "@libsql/client";
import type {
  AttendanceStatus,
  EventDateItem,
  EventDetail,
  ParticipantItem,
} from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __yoyakuClientPromise: Promise<Client> | undefined;
  // eslint-disable-next-line no-var
  var __yoyakuSchemaReady: Promise<void> | undefined;
}

function cleanEnv(value: string | undefined): string {
  if (!value) return "";
  return value.trim().replace(/^["']|["']$/g, "");
}

async function createDbClient(): Promise<Client> {
  const tursoUrl = cleanEnv(process.env.TURSO_DATABASE_URL);
  const tursoToken = cleanEnv(process.env.TURSO_AUTH_TOKEN);

  if (tursoUrl) {
    if (
      !tursoUrl.startsWith("libsql://") &&
      !tursoUrl.startsWith("https://") &&
      !tursoUrl.startsWith("http://")
    ) {
      throw new Error(
        "TURSO_DATABASE_URL must start with libsql:// or https:// (please check if URL and Auth Token were swapped in Vercel Environment Variables)."
      );
    }

    // Use pure-JS HTTP client on Turso/Vercel to avoid any native sqlite binary issues
    const { createClient } = await import("@libsql/client/http");
    return createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
  }

  if (process.env.VERCEL) {
    throw new Error(
      "TURSO_DATABASE_URL is not set in Vercel Environment Variables."
    );
  }

  // Local development fallback: local SQLite file inside data/yoyaku.db
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const localDbPath = path.join(dataDir, "yoyaku.db");
  const normalizedPath = localDbPath.replace(/\\/g, "/");
  const { createClient } = await import("@libsql/client");
  return createClient({
    url: `file:${normalizedPath}`,
  });
}

async function getClient(): Promise<Client> {
  if (!globalThis.__yoyakuClientPromise) {
    globalThis.__yoyakuClientPromise = createDbClient().catch((err) => {
      globalThis.__yoyakuClientPromise = undefined;
      throw err;
    });
  }
  return globalThis.__yoyakuClientPromise;
}

async function initSchema(client: Client): Promise<void> {
  const statements = [
    `CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      memo TEXT NOT NULL DEFAULT '',
      confirmed_date_id INTEGER NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS event_dates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL,
      label TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id TEXT NOT NULL,
      name TEXT NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      participant_id INTEGER NOT NULL,
      date_id INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('ok', 'maybe', 'ng')),
      UNIQUE(participant_id, date_id),
      FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
      FOREIGN KEY (date_id) REFERENCES event_dates(id) ON DELETE CASCADE
    )`,
    `CREATE INDEX IF NOT EXISTS idx_event_dates_event_id ON event_dates(event_id, sort_order)`,
    `CREATE INDEX IF NOT EXISTS idx_participants_event_id ON participants(event_id, id)`,
    `CREATE INDEX IF NOT EXISTS idx_responses_participant_id ON responses(participant_id)`,
  ];

  await client.batch(statements, "write");

  // Safe migration for existing databases created before confirmed_date_id existed
  try {
    const colsRes = await client.execute(`PRAGMA table_info(events)`);
    const hasConfirmedCol = colsRes.rows.some(
      (row) => String(row.name) === "confirmed_date_id"
    );
    if (!hasConfirmedCol) {
      await client.execute(
        `ALTER TABLE events ADD COLUMN confirmed_date_id INTEGER NULL`
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.toLowerCase().includes("duplicate column")) {
      console.warn("Schema migration warning:", msg);
    }
  }
}

async function getReadyClient(): Promise<Client> {
  const client = await getClient();
  if (!globalThis.__yoyakuSchemaReady) {
    globalThis.__yoyakuSchemaReady = initSchema(client).catch((err) => {
      globalThis.__yoyakuSchemaReady = undefined;
      throw err;
    });
  }
  await globalThis.__yoyakuSchemaReady;
  return client;
}

function generateEventId(): string {
  return crypto.randomBytes(9).toString("base64url");
}

function isValidStatus(value: unknown): value is AttendanceStatus {
  return value === "ok" || value === "maybe" || value === "ng";
}

export async function getEventById(
  eventId: string
): Promise<EventDetail | null> {
  const client = await getReadyClient();

  const eventRes = await client.execute({
    sql: `SELECT id, title, memo, confirmed_date_id, created_at, updated_at FROM events WHERE id = ?`,
    args: [eventId],
  });

  const eventRow = eventRes.rows[0];
  if (!eventRow) {
    return null;
  }

  const [datesRes, participantsRes, responsesRes] = await Promise.all([
    client.execute({
      sql: `SELECT id, label, sort_order FROM event_dates WHERE event_id = ? ORDER BY sort_order ASC, id ASC`,
      args: [eventId],
    }),
    client.execute({
      sql: `SELECT id, name, comment, created_at, updated_at FROM participants WHERE event_id = ? ORDER BY id ASC`,
      args: [eventId],
    }),
    client.execute({
      sql: `SELECT r.participant_id, r.date_id, r.status
            FROM responses r
            INNER JOIN participants p ON p.id = r.participant_id
            WHERE p.event_id = ?`,
      args: [eventId],
    }),
  ]);

  const dates: EventDateItem[] = datesRes.rows.map((row) => ({
    id: Number(row.id),
    label: String(row.label),
    sortOrder: Number(row.sort_order),
  }));

  const responsesByParticipant = new Map<
    number,
    Record<number, AttendanceStatus>
  >();
  for (const row of responsesRes.rows) {
    const pid = Number(row.participant_id);
    const did = Number(row.date_id);
    const status = String(row.status);
    let map = responsesByParticipant.get(pid);
    if (!map) {
      map = {};
      responsesByParticipant.set(pid, map);
    }
    if (isValidStatus(status)) {
      map[did] = status;
    }
  }

  const participants: ParticipantItem[] = participantsRes.rows.map((row) => {
    const pid = Number(row.id);
    return {
      id: pid,
      name: String(row.name),
      comment: String(row.comment),
      responses: responsesByParticipant.get(pid) ?? {},
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  });

  const rawConfirmed = eventRow.confirmed_date_id;
  const confirmedDateId =
    rawConfirmed !== null &&
    rawConfirmed !== undefined &&
    dates.some((d) => d.id === Number(rawConfirmed))
      ? Number(rawConfirmed)
      : null;

  return {
    id: String(eventRow.id),
    title: String(eventRow.title),
    memo: String(eventRow.memo),
    confirmedDateId,
    dates,
    participants,
    createdAt: String(eventRow.created_at),
    updatedAt: String(eventRow.updated_at),
  };
}

export async function createEvent(input: {
  title: string;
  memo: string;
  dates: string[];
}): Promise<EventDetail> {
  const client = await getReadyClient();
  const id = generateEventId();
  const now = new Date().toISOString();

  const tx = await client.transaction("write");
  try {
    await tx.execute({
      sql: `INSERT INTO events (id, title, memo, confirmed_date_id, created_at, updated_at) VALUES (?, ?, ?, NULL, ?, ?)`,
      args: [id, input.title, input.memo, now, now],
    });

    for (let index = 0; index < input.dates.length; index += 1) {
      await tx.execute({
        sql: `INSERT INTO event_dates (event_id, label, sort_order) VALUES (?, ?, ?)`,
        args: [id, input.dates[index], index],
      });
    }

    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }

  const created = await getEventById(id);
  if (!created) {
    throw new Error("Failed to load created event");
  }
  return created;
}

export async function updateEvent(
  eventId: string,
  input: {
    title: string;
    memo: string;
    dates: Array<{ id?: number; label: string }>;
  }
): Promise<EventDetail | null> {
  const client = await getReadyClient();
  const existing = await getEventById(eventId);
  if (!existing) {
    return null;
  }

  const existingDateIds = new Set(existing.dates.map((d) => d.id));
  const keptDateIds = new Set<number>();
  const now = new Date().toISOString();

  const tx = await client.transaction("write");
  try {
    await tx.execute({
      sql: `UPDATE events SET title = ?, memo = ?, updated_at = ? WHERE id = ?`,
      args: [input.title, input.memo, now, eventId],
    });

    for (let index = 0; index < input.dates.length; index += 1) {
      const item = input.dates[index];
      if (item.id && existingDateIds.has(item.id)) {
        await tx.execute({
          sql: `UPDATE event_dates SET label = ?, sort_order = ? WHERE id = ? AND event_id = ?`,
          args: [item.label, index, item.id, eventId],
        });
        keptDateIds.add(item.id);
      } else {
        await tx.execute({
          sql: `INSERT INTO event_dates (event_id, label, sort_order) VALUES (?, ?, ?)`,
          args: [eventId, item.label, index],
        });
      }
    }

    for (const oldId of existingDateIds) {
      if (!keptDateIds.has(oldId)) {
        await tx.execute({
          sql: `DELETE FROM responses WHERE date_id = ?`,
          args: [oldId],
        });
        await tx.execute({
          sql: `DELETE FROM event_dates WHERE id = ? AND event_id = ?`,
          args: [oldId, eventId],
        });
      }
    }

    if (
      existing.confirmedDateId !== null &&
      !keptDateIds.has(existing.confirmedDateId)
    ) {
      await tx.execute({
        sql: `UPDATE events SET confirmed_date_id = NULL WHERE id = ?`,
        args: [eventId],
      });
    }

    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }

  return getEventById(eventId);
}

export async function setConfirmedDate(
  eventId: string,
  dateId: number | null
): Promise<EventDetail | null> {
  const client = await getReadyClient();
  const existing = await getEventById(eventId);
  if (!existing) {
    return null;
  }

  if (dateId !== null && !existing.dates.some((d) => d.id === dateId)) {
    throw new Error("INVALID_DATE_ID");
  }

  const now = new Date().toISOString();
  await client.execute({
    sql: `UPDATE events SET confirmed_date_id = ?, updated_at = ? WHERE id = ?`,
    args: [dateId, now, eventId],
  });

  return getEventById(eventId);
}

export async function addParticipant(
  eventId: string,
  input: {
    name: string;
    comment: string;
    responses: Record<number, AttendanceStatus>;
  }
): Promise<EventDetail | null> {
  const client = await getReadyClient();
  const existing = await getEventById(eventId);
  if (!existing) {
    return null;
  }

  const validDateIds = new Set(existing.dates.map((d) => d.id));
  const now = new Date().toISOString();

  const tx = await client.transaction("write");
  try {
    const result = await tx.execute({
      sql: `INSERT INTO participants (event_id, name, comment, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
      args: [eventId, input.name, input.comment, now, now],
    });

    const participantId = Number(result.lastInsertRowid);
    for (const [dateIdStr, status] of Object.entries(input.responses)) {
      const dateId = Number(dateIdStr);
      if (validDateIds.has(dateId) && isValidStatus(status)) {
        await tx.execute({
          sql: `INSERT INTO responses (participant_id, date_id, status) VALUES (?, ?, ?)`,
          args: [participantId, dateId, status],
        });
      }
    }

    await tx.execute({
      sql: `UPDATE events SET updated_at = ? WHERE id = ?`,
      args: [now, eventId],
    });

    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }

  return getEventById(eventId);
}

export async function updateParticipant(
  eventId: string,
  participantId: number,
  input: {
    name: string;
    comment: string;
    responses: Record<number, AttendanceStatus>;
  }
): Promise<EventDetail | null> {
  const client = await getReadyClient();
  const existing = await getEventById(eventId);
  if (!existing) {
    return null;
  }

  const participantExists = existing.participants.some(
    (p) => p.id === participantId
  );
  if (!participantExists) {
    return null;
  }

  const validDateIds = new Set(existing.dates.map((d) => d.id));
  const now = new Date().toISOString();

  const tx = await client.transaction("write");
  try {
    await tx.execute({
      sql: `UPDATE participants SET name = ?, comment = ?, updated_at = ? WHERE id = ? AND event_id = ?`,
      args: [input.name, input.comment, now, participantId, eventId],
    });

    await tx.execute({
      sql: `DELETE FROM responses WHERE participant_id = ?`,
      args: [participantId],
    });

    for (const [dateIdStr, status] of Object.entries(input.responses)) {
      const dateId = Number(dateIdStr);
      if (validDateIds.has(dateId) && isValidStatus(status)) {
        await tx.execute({
          sql: `INSERT INTO responses (participant_id, date_id, status) VALUES (?, ?, ?)`,
          args: [participantId, dateId, status],
        });
      }
    }

    await tx.execute({
      sql: `UPDATE events SET updated_at = ? WHERE id = ?`,
      args: [now, eventId],
    });

    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }

  return getEventById(eventId);
}

export async function deleteParticipant(
  eventId: string,
  participantId: number
): Promise<EventDetail | null> {
  const client = await getReadyClient();
  const existing = await getEventById(eventId);
  if (!existing) {
    return null;
  }

  const participantExists = existing.participants.some(
    (p) => p.id === participantId
  );
  if (!participantExists) {
    return null;
  }

  const now = new Date().toISOString();
  const tx = await client.transaction("write");
  try {
    await tx.execute({
      sql: `DELETE FROM responses WHERE participant_id = ?`,
      args: [participantId],
    });
    await tx.execute({
      sql: `DELETE FROM participants WHERE id = ? AND event_id = ?`,
      args: [participantId, eventId],
    });
    await tx.execute({
      sql: `UPDATE events SET updated_at = ? WHERE id = ?`,
      args: [now, eventId],
    });
    await tx.commit();
  } catch (err) {
    await tx.rollback();
    throw err;
  }

  return getEventById(eventId);
}
