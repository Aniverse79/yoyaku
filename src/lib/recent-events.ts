import type { RecentEventEntry } from "./types";

const STORAGE_KEY = "yoyaku-recent-events";
const MAX_RECENT = 8;

export function getRecentEvents(): RecentEventEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentEventEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as RecentEventEntry).id === "string" &&
        typeof (item as RecentEventEntry).title === "string"
    );
  } catch {
    return [];
  }
}

export function recordRecentEvent(id: string, title: string): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getRecentEvents().filter((item) => item.id !== id);
    const updated: RecentEventEntry[] = [
      { id, title, visitedAt: new Date().toISOString() },
      ...existing,
    ].slice(0, MAX_RECENT);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

export function clearRecentEvents(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
