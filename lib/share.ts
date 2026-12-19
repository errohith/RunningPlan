import { DAY_NAMES, formatDisplayDate } from "./dates";
import { GOAL_LABEL, formatPaceRange, formatTime } from "./pace";
import type { DayPlan, Plan, RunnerInputs } from "./types";

const TYPE_TITLE: Record<DayPlan["type"], string> = {
  Easy: "Easy run",
  Recovery: "Recovery run",
  Long: "Long run",
  Tempo: "Tempo run",
  Intervals: "Intervals",
  Strength: "Strength and mobility",
  Rest: "Rest day",
  Race: "Race day",
};

export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Encode plan inputs for a share link. Health notes and foods to avoid are left out on purpose. */
export function encodeInputs(inputs: RunnerInputs): string {
  const { injuries: _i, avoidFoods: _a, ...rest } = inputs;
  void _i;
  void _a;
  return toBase64Url(JSON.stringify(rest));
}

export function decodeInputs(token: string): RunnerInputs | undefined {
  try {
    const v = JSON.parse(fromBase64Url(token));
    if (v && typeof v === "object" && typeof v.name === "string" && typeof v.goal === "string" && typeof v.level === "string") return v as RunnerInputs;
  } catch {
    // ignore bad links
  }
  return undefined;
}

export function planLink(origin: string, inputs: RunnerInputs): string {
  return `${origin}/?plan=${encodeInputs(inputs)}`;
}

export function workoutShareText(day: DayPlan, siteUrl: string): string {
  const lines = [`🏃 ${DAY_NAMES[day.dayIndex]}, ${formatDisplayDate(day.date)} – Week ${day.week}`, `${TYPE_TITLE[day.type]}${day.distanceKm ? `: ${day.distanceKm} km` : ""}`];
  if (day.pace) lines.push(`Pace ${formatPaceRange(day.pace)} min/km`);
  if (day.hr) lines.push(`Heart rate ${day.hr.low}–${day.hr.high} bpm`);
  if (day.rpe) lines.push(`Effort ${day.rpe[0]}–${day.rpe[1]} out of 10`);
  if (day.structure && day.pace) lines.push(day.structure);
  if (!day.pace) lines.push(day.purpose ?? "");
  lines.push("", `Make your own free running plan: ${siteUrl}`);
  return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
}

export function planShareText(plan: Plan, link: string): string {
  const s = plan.summary;
  const target = s.targetTimeSec ? ` – target ${formatTime(s.targetTimeSec)}` : "";
  return [
    `My ${GOAL_LABEL[s.goal]} training plan${target}`,
    `${s.weeks} weeks, race day ${formatDisplayDate(s.raceDate)}`,
    "",
    `See my plan: ${link}`,
  ].join("\n");
}

export function quoteShareText(quote: string, siteUrl: string): string {
  return `“${quote}”\n\nToday's running motivation from Running Plan: ${siteUrl}`;
}
