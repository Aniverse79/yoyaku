import type { Locale } from "./types";

export interface CandidateDateItem {
  id: string;
  /** "YYYY-MM-DD" when structured calendar date */
  dateKey?: string;
  year?: number;
  /** 1-12 */
  month?: number;
  /** 1-31 */
  day?: number;
  /** 0=Sun ... 6=Sat */
  weekday?: number;
  /** Editable time text, e.g. "19:00~", "終日", "" */
  time: string;
  /** Fallback text when line does not follow M/D format */
  rawLabel?: string;
  /** Preserved DB date id for EditEventView */
  dbId?: number;
}

const WEEKDAYS_BY_LOCALE: Record<Locale, string[]> = {
  ja: ["日", "月", "火", "水", "木", "金", "土"],
  ko: ["일", "월", "화", "수", "목", "금", "토"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

const WEEKDAY_TOKEN_TO_INDEX: Record<string, number> = {
  日: 0,
  月: 1,
  火: 2,
  水: 3,
  木: 4,
  金: 5,
  土: 6,
  일: 0,
  월: 1,
  화: 2,
  수: 3,
  목: 4,
  금: 5,
  토: 6,
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

let seq = 0;
export function createCandidateId(prefix = "cand"): string {
  seq += 1;
  return `${prefix}-${Date.now()}-${seq}`;
}

export function buildDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function buildMonthDayKey(month: number, day: number): string {
  return `${month}/${day}`;
}

/**
 * Infer the most plausible year for a month/day string without an explicit year.
 * Defaults to referenceYear (or current year); if the date is more than ~2 months in the past,
 * rolls forward to next year unless it matches the currently viewed month/year.
 */
export function inferYearForMonthDay(
  month: number,
  day: number,
  referenceDate: Date = new Date()
): number {
  const refYear = referenceDate.getFullYear();
  const candidateThisYear = new Date(refYear, month - 1, day);
  const twoMonthsAgo = new Date(
    refYear,
    referenceDate.getMonth() - 2,
    referenceDate.getDate()
  );
  if (candidateThisYear < twoMonthsAgo) {
    return refYear + 1;
  }
  return refYear;
}

export function createStructuredCandidate(params: {
  year: number;
  month: number;
  day: number;
  time: string;
  dbId?: number;
}): CandidateDateItem {
  const dateObj = new Date(params.year, params.month - 1, params.day);
  const weekday = dateObj.getDay();
  return {
    id: createCandidateId("cal"),
    dateKey: buildDateKey(params.year, params.month, params.day),
    year: params.year,
    month: params.month,
    day: params.day,
    weekday,
    time: params.time,
    dbId: params.dbId,
  };
}

export function getWeekdayLabel(weekday: number, locale: Locale): string {
  return WEEKDAYS_BY_LOCALE[locale][weekday] ?? "";
}

export function getWeekdayBadgeClass(weekday?: number): string {
  if (weekday === 0) {
    return "bg-rose-50 text-rose-600 border border-rose-100";
  }
  if (weekday === 6) {
    return "bg-blue-50 text-blue-600 border border-blue-100";
  }
  return "bg-slate-100 text-slate-600 border border-slate-200/60";
}

export function formatCandidateLabel(
  item: CandidateDateItem,
  locale: Locale
): string {
  if (item.month !== undefined && item.day !== undefined) {
    const wd =
      item.weekday !== undefined ? getWeekdayLabel(item.weekday, locale) : "";
    const datePart =
      locale === "en"
        ? wd
          ? `${item.month}/${item.day} (${wd})`
          : `${item.month}/${item.day}`
        : wd
          ? `${item.month}/${item.day}(${wd})`
          : `${item.month}/${item.day}`;
    const trimmedTime = item.time.trim();
    return trimmedTime ? `${datePart} ${trimmedTime}` : datePart;
  }
  const raw = (item.rawLabel ?? "").trim();
  const trimmedTime = item.time.trim();
  if (!raw) return trimmedTime;
  return trimmedTime ? `${raw} ${trimmedTime}` : raw;
}

/**
 * Parse a single label string (like "12/24(木) 19:00~", "2026/12/24 18:00~", "12/24 (Thu) All day")
 * into a structured CandidateDateItem when possible, or a rawLabel fallback.
 */
export function parseCandidateLine(
  line: string,
  options?: {
    referenceYear?: number;
    dbId?: number;
    id?: string;
  }
): CandidateDateItem | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Match optional YYYY/ or YYYY-, followed by M/D or M-D, optional (weekday), and optional trailing time
  const match = trimmed.match(
    /^(?:(\d{4})[\/\-])?(\d{1,2})[\/\-](\d{1,2})(?:\s*[\(（]\s*([日月火水木金土일월화수목금토]|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s*[\)）])?(?:\s+(.*))?$/i
  );

  if (match) {
    const explicitYear = match[1] ? Number(match[1]) : undefined;
    const month = Number(match[2]);
    const day = Number(match[3]);
    const weekdayToken = match[4];
    const timePart = (match[5] ?? "").trim();

    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const year =
        explicitYear ??
        options?.referenceYear ??
        inferYearForMonthDay(month, day);
      const dateObj = new Date(year, month - 1, day);
      // Verify valid calendar date (e.g. reject 2/31)
      if (
        dateObj.getMonth() === month - 1 &&
        dateObj.getDate() === day
      ) {
        const computedWeekday = dateObj.getDay();
        const weekday =
          weekdayToken !== undefined
            ? (WEEKDAY_TOKEN_TO_INDEX[weekdayToken.toLowerCase()] ??
              WEEKDAY_TOKEN_TO_INDEX[weekdayToken] ??
              computedWeekday)
            : computedWeekday;

        return {
          id: options?.id ?? createCandidateId("parsed"),
          dateKey: buildDateKey(year, month, day),
          year,
          month,
          day,
          weekday: explicitYear ? computedWeekday : weekday,
          time: timePart,
          dbId: options?.dbId,
        };
      }
    }
  }

  return {
    id: options?.id ?? createCandidateId("raw"),
    rawLabel: trimmed,
    time: "",
    dbId: options?.dbId,
  };
}

export function parseCandidatesFromText(
  text: string,
  referenceYear?: number
): CandidateDateItem[] {
  const lines = text.split(/\r?\n/);
  const items: CandidateDateItem[] = [];
  for (const line of lines) {
    const parsed = parseCandidateLine(line, { referenceYear });
    if (parsed) items.push(parsed);
  }
  return items;
}

export function serializeCandidatesToText(
  items: CandidateDateItem[],
  locale: Locale
): string {
  return items.map((item) => formatCandidateLabel(item, locale)).join("\n");
}

/**
 * Chronologically sort structured date candidates while keeping freeform items in order at the end.
 */
export function sortCandidates(items: CandidateDateItem[]): CandidateDateItem[] {
  return [...items].sort((a, b) => {
    const aHasDate = a.year !== undefined && a.month !== undefined && a.day !== undefined;
    const bHasDate = b.year !== undefined && b.month !== undefined && b.day !== undefined;

    if (aHasDate && bHasDate) {
      const aVal = (a.year as number) * 10000 + (a.month as number) * 100 + (a.day as number);
      const bVal = (b.year as number) * 10000 + (b.month as number) * 100 + (b.day as number);
      if (aVal !== bVal) return aVal - bVal;
      return a.time.localeCompare(b.time);
    }
    if (aHasDate) return -1;
    if (bHasDate) return 1;
    return 0;
  });
}

/**
 * Parse any display label (e.g. from DB EventDateItem) into visual parts for rendering
 * crisp date + colored weekday badge + time in EventView / Preview Modal.
 */
export function parseDisplayDateParts(label: string): {
  isStructured: boolean;
  datePart: string;
  weekdayText?: string;
  weekdayIndex?: number;
  timePart: string;
} {
  const trimmed = label.trim();
  const match = trimmed.match(
    /^((?:\d{4}[\/\-])?\d{1,2}[\/\-]\d{1,2})(?:\s*[\(（]\s*([日月火水木金土일월화수목금토]|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s*[\)）])?(?:\s+(.*))?$/i
  );

  if (match) {
    const datePart = match[1];
    const weekdayText = match[2];
    const timePart = (match[3] ?? "").trim();
    const weekdayIndex =
      weekdayText !== undefined
        ? (WEEKDAY_TOKEN_TO_INDEX[weekdayText.toLowerCase()] ??
          WEEKDAY_TOKEN_TO_INDEX[weekdayText])
        : undefined;

    return {
      isStructured: true,
      datePart,
      weekdayText,
      weekdayIndex,
      timePart,
    };
  }

  const spaceIdx = trimmed.indexOf(" ");
  if (spaceIdx > 0 && spaceIdx < trimmed.length - 1) {
    return {
      isStructured: false,
      datePart: trimmed.slice(0, spaceIdx),
      timePart: trimmed.slice(spaceIdx + 1),
    };
  }

  return {
    isStructured: false,
    datePart: trimmed,
    timePart: "",
  };
}
