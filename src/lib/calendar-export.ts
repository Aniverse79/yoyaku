interface ParsedSchedule {
  start: Date;
  end: Date;
  allDay: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalCompactDate(d: Date): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}

function formatLocalCompactDateTime(d: Date): string {
  return `${formatLocalCompactDate(d)}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
}

/**
 * Parses natural Chouseisan-style schedule strings such as:
 * - "12/24(木) 19:00~"
 * - "12/24(목) 19:00~21:30"
 * - "2027/1/5 12:30-14:00"
 * - "12月24日 19:00"
 * - "12/24 (Thu)" (all-day)
 */
export function parseScheduleLabel(
  label: string,
  referenceDate: Date = new Date()
): ParsedSchedule {
  const normalized = label
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/：/g, ":")
    .replace(/[～〜−–—]/g, "~");

  // Match YYYY/MM/DD or YYYY-MM-DD or MM/DD or MM月DD日 or MM월 DD일
  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;

  const fullDateMatch = normalized.match(
    /(20\d{2})\s*[/\-年.]\s*(\d{1,2})\s*[/\-月.]\s*(\d{1,2})/
  );
  if (fullDateMatch) {
    year = Number(fullDateMatch[1]);
    month = Number(fullDateMatch[2]);
    day = Number(fullDateMatch[3]);
  } else {
    const mdMatch = normalized.match(
      /(\d{1,2})\s*(?:\/|月|월\s*|-)\s*(\d{1,2})(?:\s*(?:日|일))?/
    );
    if (mdMatch) {
      month = Number(mdMatch[1]);
      day = Number(mdMatch[2]);
      // Infer year: if date is more than 60 days in the past, assume next year
      const currentYear = referenceDate.getFullYear();
      const candidate = new Date(currentYear, month - 1, day);
      const diffDays =
        (candidate.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24);
      year = diffDays < -60 ? currentYear + 1 : currentYear;
    }
  }

  // Fallback if free-form text has no recognizable date
  if (
    year === null ||
    month === null ||
    day === null ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    const start = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() + 1
    );
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    return { start, end, allDay: true };
  }

  // Match time range e.g. "19:00~21:30" or single time "19:00~"
  const timeRangeMatch = normalized.match(
    /(\d{1,2}):(\d{2})\s*[~-]\s*(\d{1,2}):(\d{2})/
  );
  if (timeRangeMatch) {
    const startH = Number(timeRangeMatch[1]);
    const startM = Number(timeRangeMatch[2]);
    const endH = Number(timeRangeMatch[3]);
    const endM = Number(timeRangeMatch[4]);
    const start = new Date(year, month - 1, day, startH, startM);
    const end = new Date(year, month - 1, day, endH, endM);
    if (end.getTime() <= start.getTime()) {
      end.setDate(end.getDate() + 1);
    }
    return { start, end, allDay: false };
  }

  const singleTimeMatch = normalized.match(/(\d{1,2}):(\d{2})/);
  if (singleTimeMatch) {
    const startH = Number(singleTimeMatch[1]);
    const startM = Number(singleTimeMatch[2]);
    const start = new Date(year, month - 1, day, startH, startM);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000); // default 2 hours
    return { start, end, allDay: false };
  }

  // All-day event
  const start = new Date(year, month - 1, day);
  const end = new Date(year, month - 1, day + 1);
  return { start, end, allDay: true };
}

export function buildGoogleCalendarUrl(params: {
  title: string;
  dateLabel: string;
  memo?: string;
  eventUrl?: string;
}): string {
  const parsed = parseScheduleLabel(params.dateLabel);
  const datesParam = parsed.allDay
    ? `${formatLocalCompactDate(parsed.start)}/${formatLocalCompactDate(parsed.end)}`
    : `${formatLocalCompactDateTime(parsed.start)}/${formatLocalCompactDateTime(parsed.end)}`;

  const detailParts: string[] = [];
  if (params.dateLabel) detailParts.push(params.dateLabel);
  if (params.memo?.trim()) detailParts.push(params.memo.trim());
  if (params.eventUrl) detailParts.push(params.eventUrl);

  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: params.title,
    dates: datesParam,
    details: detailParts.join("\n\n"),
  });

  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function buildIcsContent(params: {
  title: string;
  dateLabel: string;
  memo?: string;
  eventUrl?: string;
}): string {
  const parsed = parseScheduleLabel(params.dateLabel);
  const dtStamp = `${formatLocalCompactDateTime(new Date())}Z`;
  const uid = `yoyaku-${Date.now()}@yoyaku.app`;

  const detailParts: string[] = [];
  if (params.dateLabel) detailParts.push(params.dateLabel);
  if (params.memo?.trim()) detailParts.push(params.memo.trim());
  if (params.eventUrl) detailParts.push(params.eventUrl);

  const dtStartLine = parsed.allDay
    ? `DTSTART;VALUE=DATE:${formatLocalCompactDate(parsed.start)}`
    : `DTSTART:${formatLocalCompactDateTime(parsed.start)}`;
  const dtEndLine = parsed.allDay
    ? `DTEND;VALUE=DATE:${formatLocalCompactDate(parsed.end)}`
    : `DTEND:${formatLocalCompactDateTime(parsed.end)}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yoyaku//Schedule Poll//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    dtStartLine,
    dtEndLine,
    `SUMMARY:${escapeIcsText(params.title)}`,
    `DESCRIPTION:${escapeIcsText(detailParts.join("\n\n"))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
