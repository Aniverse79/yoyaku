export type AttendanceStatus = "ok" | "maybe" | "ng";

export type Locale = "ko" | "ja" | "en";

export interface EventDateItem {
  id: number;
  label: string;
  sortOrder: number;
}

export interface ParticipantItem {
  id: number;
  name: string;
  comment: string;
  responses: Record<number, AttendanceStatus>;
  createdAt: string;
  updatedAt: string;
}

export interface EventDetail {
  id: string;
  title: string;
  memo: string;
  confirmedDateId: number | null;
  dates: EventDateItem[];
  participants: ParticipantItem[];
  createdAt: string;
  updatedAt: string;
}

export interface RecentEventEntry {
  id: string;
  title: string;
  visitedAt: string;
}
