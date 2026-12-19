import { daysBetween, parseDate } from "./dates";
import type { DayPlan, Plan } from "./types";

export interface TodayInfo {
  status: "before" | "during" | "after";
  today?: DayPlan;
  /** The next day with a run or strength session after today (or the first one, before the plan starts) */
  next?: DayPlan;
  week: number;
  daysToStart: number;
  daysToRace: number;
  /** 0–1 share of the plan's days already passed */
  progress: number;
}

export function todayInfo(plan: Plan, todayIso: string): TodayInfo {
  const days = plan.weeks.flatMap((w) => w.days);
  const today = parseDate(todayIso)!;
  const start = parseDate(plan.summary.startDate)!;
  const race = parseDate(plan.summary.raceDate)!;
  const daysToStart = daysBetween(today, start);
  const daysToRace = daysBetween(today, race);
  const isSession = (d: DayPlan) => d.type !== "Rest";
  if (daysToStart > 0) {
    return { status: "before", next: days.find(isSession), week: 0, daysToStart, daysToRace, progress: 0 };
  }
  const idx = days.findIndex((d) => d.date === todayIso);
  if (idx === -1 || daysToRace < 0) {
    return { status: "after", week: plan.weeks.length, daysToStart, daysToRace, progress: 1 };
  }
  const t = days[idx];
  return {
    status: "during",
    today: t,
    next: days.slice(idx + 1).find(isSession),
    week: t.week,
    daysToStart,
    daysToRace,
    progress: Math.min(1, Math.max(0, daysBetween(start, today) / Math.max(1, daysBetween(start, race)))),
  };
}
