import type { DayIndex } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Parse YYYY-MM-DD as a UTC date (no time zone drift). */
export function parseDate(iso: string): Date | undefined {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return undefined;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY_MS);
}

/** 0 = Monday ... 6 = Sunday */
export function dayIndexOf(d: Date): DayIndex {
  return ((d.getUTCDay() + 6) % 7) as DayIndex;
}

export function mondayOf(d: Date): Date {
  return addDays(d, -dayIndexOf(d));
}

/** The Monday on or after the given date. */
export function nextMonday(d: Date): Date {
  const idx = dayIndexOf(d);
  return idx === 0 ? d : addDays(d, 7 - idx);
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

export function formatDisplayDate(iso: string): string {
  const d = parseDate(iso);
  if (!d) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function todayIso(): string {
  const now = new Date();
  return toIso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}
