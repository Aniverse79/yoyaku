import { NextResponse } from "next/server";
import { addParticipant } from "@/lib/db";
import type { AttendanceStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeResponses(raw: unknown): Record<number, AttendanceStatus> {
  const result: Record<number, AttendanceStatus> = {};
  if (!raw || typeof raw !== "object") {
    return result;
  }
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const dateId = Number(key);
    if (
      Number.isInteger(dateId) &&
      (value === "ok" || value === "maybe" || value === "ng")
    ) {
      result[dateId] = value;
    }
  }
  return result;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: unknown;
      comment?: unknown;
      responses?: unknown;
    };

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const comment = typeof body.comment === "string" ? body.comment.trim() : "";

    if (!name || name.length > 40) {
      return NextResponse.json(
        { error: "Name must be between 1 and 40 characters." },
        { status: 400 }
      );
    }
    if (comment.length > 300) {
      return NextResponse.json(
        { error: "Comment must be 300 characters or fewer." },
        { status: 400 }
      );
    }

    const responses = sanitizeResponses(body.responses);
    const event = await addParticipant(id, { name, comment, responses });
    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    console.error("POST /api/events/[id]/participants failed:", error);
    return NextResponse.json(
      { error: "Failed to save attendance." },
      { status: 500 }
    );
  }
}
