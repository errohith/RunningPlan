import { addDays, dayIndexOf, daysBetween, formatDisplayDate, mondayOf, nextMonday, parseDate, toIso } from "./dates";
import {
  GOAL_KM,
  GOAL_LABEL,
  defaultRacePace,
  formatTime,
  paceFromTime,
  parsePace,
  parseTime,
  realismCheck,
  riegel,
  trainingPaces,
} from "./pace";
import { STRENGTH_DURATION_MIN, cooldownText, isHard, warmupText } from "./routines";
import { enrichDay } from "./workout";
import { hrProfile } from "./effort";
import type {
  DayIndex,
  DayKind,
  DayPlan,
  GoalDistance,
  Level,
  PaceRange,
  PaceSource,
  Plan,
  PlanMessage,
  PlanResult,
  RunnerInputs,
  SessionType,
  TrainingPaces,
  WeekPhase,
  WeekPlan,
  WorkoutDetail,
  RaceSplit,
} from "./types";

export const SAFETY_NOTE =
  "This plan is general guidance, not medical advice. Check with a doctor before starting, especially if you have a health condition or injury.";

export const MAX_WEEKS = 20;
export const MIN_WEEKS = 2;

/** Minimum sensible plan length (weeks) by goal and level. */
export const MIN_WEEKS_FOR_GOAL: Record<GoalDistance, Record<Level, number>> = {
  "5k": { beginner: 6, intermediate: 4, advanced: 3 },
  "10k": { beginner: 8, intermediate: 6, advanced: 4 },
  half: { beginner: 12, intermediate: 8, advanced: 6 },
  full: { beginner: 16, intermediate: 12, advanced: 10 },
};

/** Taper length in weeks, including race week. */
export const TAPER_WEEKS: Record<GoalDistance, number> = { "5k": 1, "10k": 1, half: 2, full: 3 };

const DEFAULT_START_KM: Record<Level, number> = { beginner: 12, intermediate: 25, advanced: 40 };

const PEAK_KM: Record<GoalDistance, Record<Level, number>> = {
  "5k": { beginner: 20, intermediate: 30, advanced: 45 },
  "10k": { beginner: 25, intermediate: 40, advanced: 55 },
  half: { beginner: 35, intermediate: 50, advanced: 65 },
  full: { beginner: 45, intermediate: 65, advanced: 85 },
};

const LONG_CAP_KM: Record<GoalDistance, Record<Level, number>> = {
  "5k": { beginner: 8, intermediate: 10, advanced: 12 },
  "10k": { beginner: 10, intermediate: 14, advanced: 16 },
  half: { beginner: 16, intermediate: 19, advanced: 21 },
  full: { beginner: 28, intermediate: 32, advanced: 32 },
};

const TEMPO_MAX_KM: Record<GoalDistance, number> = { "5k": 4, "10k": 6, half: 10, full: 12 };

const LONG_FRACTION: Record<number, number> = { 3: 0.4, 4: 0.35, 5: 0.3, 6: 0.28 };

/** Run-day offsets from the long-run day (0 = long run). Offset 1, the day after the long run, is never a run day. */
const RUN_OFFSETS: Record<number, number[]> = {
  3: [0, 2, 4],
  4: [0, 2, 4, 5],
  5: [0, 2, 3, 4, 6],
  6: [0, 2, 3, 4, 5, 6],
};

const QUALITY_PREFERENCE = [2, 4, 5, 3, 6];

export const LIGHTER_WEEK_FACTOR = 0.75;
export const MAX_WEEKLY_INCREASE = 0.1;
const CONSERVATIVE_INCREASE = 0.05;

const round05 = (x: number) => Math.round(x * 2) / 2;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

function circularDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 7;
  return Math.min(d, 7 - d);
}

function mid(r: PaceRange): number {
  return (r.fast + r.slow) / 2;
}

interface WeekLayout {
  /** dayIndex -> planned session type (before distances) */
  runDays: DayIndex[];
  longDay: DayIndex;
  qualityDays: DayIndex[];
  strengthOnlyDays: DayIndex[];
  strengthAfterRunDays: DayIndex[];
  recoveryDays: DayIndex[];
}

/**
 * Lay out one week: run days, quality days (never next to another hard day,
 * including across the week boundary), strength days (on non-run days where
 * possible, else after an easy run, never on a hard day), and at least one
 * full rest day (the day after the long run).
 */
export function layoutWeek(params: {
  runDays: number;
  longDay: DayIndex;
  qualityCount: number;
  strengthCount: number;
  level: Level;
}): WeekLayout {
  const { longDay, level } = params;
  const n = clamp(Math.round(params.runDays), 3, 6);
  const offsets = RUN_OFFSETS[n];
  const toDay = (off: number) => ((longDay + off) % 7) as DayIndex;

  const hardOffsets = [0];
  for (const off of QUALITY_PREFERENCE) {
    if (hardOffsets.length - 1 >= params.qualityCount) break;
    if (!offsets.includes(off)) continue;
    if (hardOffsets.some((h) => circularDistance(h, off) <= 1)) continue;
    hardOffsets.push(off);
  }
  const qualityOffsets = hardOffsets.slice(1);

  // Recovery: for 5–6 run days (intermediate/advanced), the easy day before the long run.
  const recoveryOffsets = n >= 5 && level !== "beginner" && offsets.includes(6) && !hardOffsets.includes(6) ? [6] : [];

  // Strength: non-run days except the rest day (offset 1) and the day before the long run (offset 6).
  const nonRun = [0, 1, 2, 3, 4, 5, 6].filter((o) => !offsets.includes(o));
  const strengthPref = [3, 5, 4, 2];
  const strengthOnly: number[] = [];
  for (const off of strengthPref) {
    if (strengthOnly.length >= params.strengthCount) break;
    if (nonRun.includes(off) && off !== 1) strengthOnly.push(off);
  }
  // Then after an easy run, preferring days not next to another strength day.
  const strengthAfterRun: number[] = [];
  const easyOffsets = strengthPref.filter((off) => offsets.includes(off) && !hardOffsets.includes(off) && !recoveryOffsets.includes(off));
  const spaced = (off: number) => [...strengthOnly, ...strengthAfterRun].every((s) => circularDistance(s, off) > 1);
  for (const pass of [true, false]) {
    for (const off of easyOffsets) {
      if (strengthOnly.length + strengthAfterRun.length >= params.strengthCount) break;
      if (strengthAfterRun.includes(off)) continue;
      if (pass && !spaced(off)) continue;
      strengthAfterRun.push(off);
    }
  }

  return {
    runDays: offsets.map(toDay),
    longDay,
    qualityDays: qualityOffsets.map(toDay),
    strengthOnlyDays: strengthOnly.map(toDay),
    strengthAfterRunDays: strengthAfterRun.map(toDay),
    recoveryDays: recoveryOffsets.map(toDay),
  };
}

export function qualityCountFor(level: Level, runDays: number, week: number, conservative: boolean): number {
  if (conservative) return 0;
  if (level === "beginner") return week <= 2 ? 0 : 1;
  if (level === "intermediate") return runDays <= 4 ? 1 : 2;
  return runDays <= 3 ? 1 : 2;
}

export function sessionNote(type: SessionType, durationMin: number): string {
  switch (type) {
    case "Easy":
      return "Keep it relaxed and conversational. Drink water through the day and aim for 7 to 9 hours of sleep.";
    case "Recovery":
      return "Very easy, shorter steps. The aim is to loosen up, not to train. Walk breaks are fine.";
    case "Tempo":
      return 'Tempo should feel "comfortably hard" – you can speak a few words, not full sentences.';
    case "Intervals":
      return "Run each repeat hard but controlled, at an even pace. Jog slowly between repeats. Stop if something hurts.";
    case "Long":
      return durationMin > 65
        ? "Start slower than you think and keep it steady. Carry water and take electrolytes, as this run is over 60 to 75 minutes."
        : "Start slower than you think and keep it steady. Drink water before and after.";
    case "Strength":
      return "Move slowly with good form. Stop any exercise that causes pain. Finish with the mobility routine.";
    case "Rest":
      return "Full rest. Gentle walking is fine. Sleep well and eat normally.";
    case "Race":
      return "Start a little slower than goal pace for the first km, then settle in. Drink at aid stations. Trust your training.";
  }
}

export function dayKindOf(type: SessionType): DayKind {
  if (isHard(type)) return "hard";
  if (type === "Rest") return "rest";
  return "easy";
}

interface BuildContext {
  inputs: RunnerInputs;
  paces: TrainingPaces;
  goalKm: number;
  conservative: boolean;
  start: Date;
  raceDate: Date;
  weeks: number;
  buildWeeks: number;
  hasPaceBasis: boolean;
}

/** Rep lengths rotate every two weeks so the sessions vary. */
const REP_OPTIONS: Record<Level, Record<"short" | "long", number[]>> = {
  beginner: { short: [400, 600], long: [400, 600] },
  intermediate: { short: [400, 800, 1000], long: [800, 1000, 1200] },
  advanced: { short: [600, 800, 1000], long: [1000, 1200, 1600] },
};

export function intervalSpec(level: Level, volume: number, goal: GoalDistance = "10k", week = 1) {
  const options = REP_OPTIONS[level][goal === "half" || goal === "full" ? "long" : "short"];
  const repM = options[Math.floor((week - 1) / 2) % options.length];
  const workKm = clamp(volume * 0.08, 2, level === "beginner" ? 3 : 6);
  const reps = Math.max(3, Math.round((workKm * 1000) / repM));
  const jogM = repM <= 600 ? 200 : 400;
  const workTotal = (reps * repM) / 1000;
  const total = round05(3 + workTotal + ((reps - 1) * jogM) / 1000);
  return { repM, reps, jogM, workTotal, total };
}

/** Race-pace finish for half and full marathon long runs (km), or 0. */
export function racePaceFinishKm(params: { goal: GoalDistance; level: Level; long: number; week: number; buildWeeks: number; conservative: boolean; hasPaceBasis: boolean }): number {
  const { goal, level, long, week, buildWeeks, conservative, hasPaceBasis } = params;
  if (conservative || level === "beginner" || !hasPaceBasis) return 0;
  if (goal !== "half" && goal !== "full") return 0;
  if (week <= Math.ceil(buildWeeks * 0.4) || week % 2 !== 0) return 0;
  const km = goal === "full" ? Math.min(8, Math.floor(long * 0.3)) : Math.min(5, Math.floor(long * 0.3));
  return km >= 2 ? km : 0;
}

function tempoKm(goal: GoalDistance, volume: number): number {
  return clamp(round05(volume * 0.12), 2, TEMPO_MAX_KM[goal]);
}

function makeDay(ctx: BuildContext, week: number, dayIndex: DayIndex, type: SessionType, distanceKm: number, extra: Partial<DayPlan> = {}): DayPlan {
  const { paces } = ctx;
  let pace: PaceRange | undefined;
  let durationMin = 0;
  let structure: string | undefined;
  const easyMid = mid(paces.easy);
  switch (type) {
    case "Easy":
      pace = paces.easy;
      durationMin = (distanceKm * easyMid) / 60;
      structure = `${distanceKm} km easy`;
      break;
    case "Recovery":
      pace = paces.recovery;
      durationMin = (distanceKm * mid(paces.recovery)) / 60;
      structure = `${distanceKm} km very easy`;
      break;
    case "Long": {
      pace = paces.long;
      const rp = extra.workout?.racePaceKm ?? 0;
      durationMin = ((distanceKm - rp) * mid(paces.long) + rp * paces.race) / 60;
      structure = rp > 0 ? `${distanceKm - rp} km at long-run pace, then the last ${rp} km at goal race pace` : `${distanceKm} km at long-run pace`;
      break;
    }
    case "Tempo": {
      pace = paces.tempo;
      const w = extra.workout;
      const t = w?.tempoKm ?? distanceKm - 3;
      durationMin = (3 * easyMid + t * mid(paces.tempo) + (w?.cruiseReps ? (w.cruiseReps - 1) * 2 * 60 : 0)) / 60;
      structure =
        w?.cruiseReps && w.cruiseRepKm
          ? `2 km easy, ${w.cruiseReps} × ${w.cruiseRepKm} km at tempo pace with 2 min easy jog between, 1 km easy`
          : `2 km easy, ${t} km at tempo pace, 1 km easy`;
      break;
    }
    case "Intervals": {
      pace = paces.intervals;
      const w = extra.workout;
      const work = w?.reps && w.repM ? (w.reps * w.repM) / 1000 : distanceKm - 3;
      durationMin = (work * mid(paces.intervals) + (distanceKm - work) * mid(paces.recovery)) / 60;
      structure = w?.reps ? `2 km easy, ${w.reps} × ${w.repM} m at interval pace with ${w.jogM} m easy jog between, 1 km easy` : extra.structure;
      break;
    }
    case "Race":
      pace = { fast: paces.race - 3, slow: paces.race + 3 };
      durationMin = (ctx.goalKm * paces.race) / 60;
      structure = `${ctx.goalKm} km race – ${GOAL_LABEL[ctx.inputs.goal]}`;
      break;
    case "Strength":
      durationMin = STRENGTH_DURATION_MIN[ctx.inputs.level];
      structure = "Strength and mobility routine";
      break;
    case "Rest":
      structure = "Rest day";
      break;
  }
  const date = toIso(addDays(ctx.start, (week - 1) * 7 + dayIndex));
  const dm = Math.round(durationMin);
  return {
    week,
    dayIndex,
    date,
    type,
    distanceKm,
    durationMin: dm,
    pace,
    structure,
    strengthAfterRun: false,
    warmup: warmupText(type),
    cooldown: cooldownText(type),
    note: sessionNote(type, dm),
    dayKind: dayKindOf(type),
    ...extra,
  };
}

export function weekFocus(phase: WeekPhase, week: number, buildWeeks: number): string {
  switch (phase) {
    case "lighter":
      return "Lighter week: less distance so your body can absorb the training. Keep the easy runs truly easy.";
    case "taper":
      return "Taper: less distance with a little speed kept in, so you arrive at race day fresh.";
    case "race":
      return "Race week: short easy runs, extra sleep, familiar food. The hard work is done.";
    default:
      if (week <= Math.max(1, Math.round(buildWeeks / 3))) return "Base building: settle into the routine with mostly easy running. Consistency matters more than speed.";
      if (week <= Math.round((buildWeeks * 2) / 3)) return "Building: quality sessions and the long run grow a little each week. Recover well between them.";
      return "Peak training: your biggest weeks. Prioritise sleep, food and easy days so the key sessions go well.";
  }
}

export function easyFloorKm(level: Level): number {
  return level === "beginner" ? 2.5 : 3;
}

/** Split `km` into `n` easy runs in 0.5 km steps, each at least `floor`. */
export function splitEasy(km: number, n: number, floor: number): number[] {
  if (n <= 0) return [];
  const units = Math.max(Math.round(km * 2), Math.round(floor * 2) * n);
  const baseUnits = Math.floor(units / n);
  const extra = units - baseUnits * n;
  return Array.from({ length: n }, (_, i) => (baseUnits + (i < extra ? 1 : 0)) / 2);
}

/**
 * The smallest weekly distance that fits the week's structure (long run,
 * quality sessions, easy-run minimums). Below this the session minimums,
 * not the weekly target, would decide the total.
 */
export function minimumWeeklyKm(level: Level, runDays: number, qualityCount: number): number {
  const q = Math.min(qualityCount, runDays - 1);
  return 3 + q * 5.5 + (runDays - 1 - q) * easyFloorKm(level);
}

function totalKm(days: DayPlan[]): number {
  return round05(days.reduce((s, d) => s + d.distanceKm, 0));
}

interface WeekBuildState {
  prevLong?: number;
  lastEasy: number;
}

function buildTrainingWeek(
  ctx: BuildContext,
  week: number,
  phase: WeekPhase,
  volume: number,
  state: WeekBuildState,
): WeekPlan {
  const { inputs } = ctx;
  const level = inputs.level;
  const longDay = (inputs.longRunDay ?? 6) as DayIndex;
  const runDayCount = clamp(Math.round(inputs.runDays), 3, 6);
  const qualityCount = phase === "build" ? qualityCountFor(level, runDayCount, week, ctx.conservative) : phase === "lighter" ? Math.min(1, qualityCountFor(level, runDayCount, week, ctx.conservative)) : ctx.conservative ? 0 : 1;
  const strengthCount = phase === "taper" ? 1 : 2;
  const layout = layoutWeek({ runDays: runDayCount, longDay, qualityCount, strengthCount, level });

  // Long run
  const cap = LONG_CAP_KM[inputs.goal][level];
  let long = round05(clamp(volume * LONG_FRACTION[runDayCount], 3, cap));
  if (phase === "build") {
    const limit = state.prevLong !== undefined ? state.prevLong + 2 : inputs.longestRunKm ? inputs.longestRunKm + 1 : Infinity;
    long = Math.max(3, Math.min(long, round05(limit)));
  } else if (phase === "lighter" && state.prevLong !== undefined) {
    long = Math.max(3, Math.min(long, round05(state.prevLong * LIGHTER_WEEK_FACTOR)));
  }

  // Quality sessions alternate tempo/intervals.
  const quality: { day: DayIndex; type: SessionType; km: number; workout: WorkoutDetail }[] = [];
  layout.qualityDays.forEach((day, i) => {
    const useTempo = layout.qualityDays.length === 2 ? i === 0 : week % 2 === 1;
    if (useTempo) {
      const t = tempoKm(inputs.goal, volume);
      // Every third week, longer tempos are split into cruise intervals.
      const cruise = t >= 5 && week % 3 === 0;
      const cruiseReps = cruise ? Math.max(2, Math.round(t / 2)) : undefined;
      const cruiseRepKm = cruiseReps ? round05(t / cruiseReps) : undefined;
      const tKm = cruiseReps && cruiseRepKm ? cruiseReps * cruiseRepKm : t;
      quality.push({ day, type: "Tempo", km: 3 + tKm, workout: { tempoKm: tKm, cruiseReps, cruiseRepKm, strides: true } });
    } else {
      const spec = intervalSpec(level, volume, inputs.goal, week);
      quality.push({ day, type: "Intervals", km: spec.total, workout: { reps: spec.reps, repM: spec.repM, jogM: spec.jogM, strides: true } });
    }
  });

  const easyDays = layout.runDays.filter((d) => d !== longDay && !layout.qualityDays.includes(d));
  const used = long + quality.reduce((s, q) => s + q.km, 0);
  const floor = easyFloorKm(level);
  // Split what is left over the easy days in 0.5 km steps so the week adds up to the target.
  // An easy run is never longer than 75% of the long run; any extra is simply dropped.
  const easyCap = Math.max(floor, round05(long * 0.75));
  const easyKms = splitEasy(Math.min(volume - used, easyCap * easyDays.length), easyDays.length, floor);

  const days: DayPlan[] = [];
  for (let d = 0; d < 7; d++) {
    const day = d as DayIndex;
    if (day === longDay) {
      const racePaceKm =
        phase === "build"
          ? racePaceFinishKm({ goal: inputs.goal, level, long, week, buildWeeks: ctx.buildWeeks, conservative: ctx.conservative, hasPaceBasis: ctx.hasPaceBasis })
          : 0;
      days.push(makeDay(ctx, week, day, "Long", long, racePaceKm ? { workout: { racePaceKm } } : {}));
    } else if (layout.qualityDays.includes(day)) {
      const q = quality.find((x) => x.day === day)!;
      days.push(makeDay(ctx, week, day, q.type, q.km, { workout: q.workout }));
    } else if (easyDays.includes(day)) {
      const type: SessionType = layout.recoveryDays.includes(day) ? "Recovery" : "Easy";
      const after = layout.strengthAfterRunDays.includes(day);
      const plan = makeDay(ctx, week, day, type, easyKms[easyDays.indexOf(day)]);
      if (after) {
        plan.strengthAfterRun = true;
        plan.durationMin += STRENGTH_DURATION_MIN[level];
        plan.note += " After the run, do the strength and mobility routine.";
      }
      days.push(plan);
    } else if (layout.strengthOnlyDays.includes(day)) {
      days.push(makeDay(ctx, week, day, "Strength", 0));
    } else {
      days.push(makeDay(ctx, week, day, "Rest", 0));
    }
  }

  if (phase === "build") state.prevLong = long;
  state.lastEasy = easyKms.length ? Math.max(...easyKms) : state.lastEasy;
  return { week, phase, startDate: toIso(addDays(ctx.start, (week - 1) * 7)), days, totalKm: totalKm(days), focus: weekFocus(phase, week, ctx.buildWeeks) };
}

function buildRaceWeek(ctx: BuildContext, week: number, state: WeekBuildState): WeekPlan {
  const { inputs } = ctx;
  const raceDay = dayIndexOf(ctx.raceDate);
  const longDay = (inputs.longRunDay ?? 6) as DayIndex;
  const runDayCount = clamp(Math.round(inputs.runDays), 3, 6);
  // Keep the usual run days before the race, all easy, with a rest day before race day.
  const layout = layoutWeek({ runDays: runDayCount, longDay, qualityCount: 0, strengthCount: 0, level: inputs.level });
  const easyKm = clamp(round05(state.lastEasy * 0.6), 3, 8);
  const days: DayPlan[] = [];
  let stridesAdded = false;
  for (let d = 0; d < 7; d++) {
    const day = d as DayIndex;
    if (day === raceDay) {
      days.push(makeDay(ctx, week, day, "Race", ctx.goalKm));
    } else if (day < raceDay - 1 && layout.runDays.includes(day)) {
      const plan = makeDay(ctx, week, day, "Easy", easyKm);
      if (!stridesAdded) {
        plan.structure = `${easyKm} km easy, then 4 × 80 m relaxed strides`;
        plan.workout = { strides: true };
        stridesAdded = true;
      }
      plan.note = "Race week: keep it short and easy. Focus on sleep, food and staying relaxed.";
      days.push(plan);
    } else {
      const plan = makeDay(ctx, week, day, "Rest", 0);
      if (day === raceDay - 1) plan.note = "Rest before race day. Lay out your kit, eat a familiar dinner and sleep early.";
      if (day > raceDay) plan.note = "Recovery after the race. Walk, eat well and rest. Ease back into running next week.";
      days.push(plan);
    }
  }
  return { week, phase: "race", startDate: toIso(addDays(ctx.start, (week - 1) * 7)), days, totalKm: totalKm(days), focus: weekFocus("race", week, ctx.buildWeeks) };
}

/** Target weekly volumes for build/lighter weeks, never more than +10% (or +5% when conservative) over the last full week. */
export function buildVolumes(params: {
  buildWeeks: number;
  startKm: number;
  peakKm: number;
  conservative: boolean;
}): { volume: number; phase: "build" | "lighter" }[] {
  const rate = 1 + (params.conservative ? CONSERVATIVE_INCREASE : MAX_WEEKLY_INCREASE);
  const out: { volume: number; phase: "build" | "lighter" }[] = [];
  let last = Math.min(params.startKm, params.peakKm);
  for (let w = 1; w <= params.buildWeeks; w++) {
    if (w === 1) {
      out.push({ volume: last, phase: "build" });
    } else if (w % 4 === 0) {
      out.push({ volume: last * LIGHTER_WEEK_FACTOR, phase: "lighter" });
    } else {
      last = Math.min(last * rate, Math.max(params.peakKm, last));
      out.push({ volume: last, phase: "build" });
    }
  }
  return out;
}

function resolveDates(inputs: RunnerInputs, today: Date, messages: PlanMessage[]): { start: Date; raceDate: Date; weeks: number } | undefined {
  const longDay = (inputs.longRunDay ?? 6) as DayIndex;
  if (inputs.raceDate) {
    const race = parseDate(inputs.raceDate);
    if (!race) {
      messages.push({ level: "blocker", title: "Race date not valid", text: "Enter the race date as a date, or choose a plan length instead." });
      return undefined;
    }
    let start = nextMonday(today);
    if (daysBetween(today, race) < 0) {
      messages.push({ level: "blocker", title: "Race date is in the past", text: "Choose a future race date, or choose a plan length instead." });
      return undefined;
    }
    // If the race is this week, start from this week's Monday.
    if (race < start) start = mondayOf(today);
    let weeks = Math.floor(daysBetween(start, mondayOf(race)) / 7) + 1;
    if (weeks > MAX_WEEKS) {
      start = addDays(mondayOf(race), -(MAX_WEEKS - 1) * 7);
      weeks = MAX_WEEKS;
      messages.push({
        level: "info",
        title: "Plan starts later",
        text: `Your race is more than ${MAX_WEEKS} weeks away. The plan starts on ${formatDisplayDate(toIso(start))}. Until then, keep running easily 3 to 4 times a week.`,
      });
    }
    return { start, raceDate: race, weeks };
  }
  const weeks = inputs.planWeeks ?? 12;
  const start = nextMonday(today);
  const raceDate = addDays(start, (weeks - 1) * 7 + longDay);
  return { start, raceDate, weeks };
}

function suggestShorterGoal(level: Level, weeks: number, goal: GoalDistance): GoalDistance | undefined {
  const order: GoalDistance[] = ["full", "half", "10k", "5k"];
  const idx = order.indexOf(goal);
  for (const g of order.slice(idx + 1)) {
    if (MIN_WEEKS_FOR_GOAL[g][level] <= weeks) return g;
  }
  return undefined;
}

/** Validate inputs and produce messages that do not depend on the plan. */
export function validateInputs(inputs: RunnerInputs): PlanMessage[] {
  const out: PlanMessage[] = [];
  if (!inputs.name?.trim()) out.push({ level: "blocker", title: "Name missing", text: "Enter your name." });
  if (!(inputs.age > 0 && inputs.age < 100)) out.push({ level: "blocker", title: "Age not valid", text: "Enter your age in years." });
  if (!(inputs.heightCm >= 100 && inputs.heightCm <= 250)) out.push({ level: "blocker", title: "Height not valid", text: "Enter your height in cm (100 to 250)." });
  if (!(inputs.weightKg >= 25 && inputs.weightKg <= 250)) out.push({ level: "blocker", title: "Weight not valid", text: "Enter your weight in kg (25 to 250)." });
  if (!(inputs.runDays >= 3 && inputs.runDays <= 6)) out.push({ level: "blocker", title: "Run days not valid", text: "Choose between 3 and 6 run days per week." });
  return out;
}

/**
 * Build a full plan from runner inputs. `today` is injectable for tests.
 */
export function generatePlan(inputs: RunnerInputs, today: Date = new Date()): PlanResult {
  const messages: PlanMessage[] = validateInputs(inputs);
  if (messages.some((m) => m.level === "blocker")) return { messages };

  const goalKm = GOAL_KM[inputs.goal];
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

  // Age
  if (inputs.age < 18) {
    if (inputs.goal === "full") {
      messages.push({
        level: "blocker",
        title: "No marathon plan under 18",
        text: "A full marathon plan is not made for runners under 18. Choose a 5K, 10K or half marathon, and train with a coach or with a parent's guidance.",
      });
      return { messages };
    }
    messages.push({
      level: "warning",
      title: "Under 18",
      text: "Please train with a coach or with a parent's guidance, and keep the effort easy on most days.",
    });
  }

  // Injury or health condition
  const conservative = Boolean(inputs.injuries && inputs.injuries.trim());
  if (conservative) {
    messages.push({
      level: "warning",
      title: "Get medical clearance first",
      text: "You listed an injury or health condition. Please get clearance from a doctor or physiotherapist before starting. This plan is kept conservative: no speed work, smaller weekly increases and lower peak distance until you are cleared.",
    });
  }

  const dates = resolveDates(inputs, todayUtc, messages);
  if (!dates) return { messages };
  const { raceDate } = dates;
  let { start, weeks } = dates;
  const daysToRace = daysBetween(todayUtc, raceDate);
  // Race in under two weeks: a short race-ready plan from today, not a training block.
  const shortNotice = Boolean(inputs.raceDate) && daysToRace >= 0 && daysToRace <= 13;
  const underprepared =
    inputs.longestRunKm !== undefined && inputs.longestRunKm > 0
      ? inputs.longestRunKm < goalKm * (inputs.goal === "full" ? 0.6 : 0.7)
      : inputs.level === "beginner" && (inputs.goal === "half" || inputs.goal === "full");
  if (shortNotice) {
    start = mondayOf(todayUtc);
    weeks = Math.floor(daysBetween(start, mondayOf(raceDate)) / 7) + 1;
    const dayWord = daysToRace === 0 ? "today" : daysToRace === 1 ? "tomorrow" : `in ${daysToRace} days`;
    messages.push({
      level: "warning",
      title: `Race day is ${dayWord}`,
      text: `There isn't time to get fitter before race day, but there is time to arrive rested and race well. This short plan keeps your legs fresh with easy runs and rest, and the race-day guide covers pacing, food and how to finish.${
        underprepared
          ? ` Your recent running is well short of ${goalKm} km, so start with planned walk breaks, or think about a shorter distance if the race offers one.`
          : ""
      }`,
    });
  } else if (weeks < MIN_WEEKS) {
    messages.push({
      level: "blocker",
      title: "Race is too close",
      text: `There is less than ${MIN_WEEKS} weeks until race day, which is too short for a training plan. Rest well, run easily, and consider a later race.`,
    });
    return { messages };
  }

  // Too soon for the goal distance
  const minWeeks = MIN_WEEKS_FOR_GOAL[inputs.goal][inputs.level];
  if (!shortNotice && weeks < minWeeks) {
    const shorter = suggestShorterGoal(inputs.level, weeks, inputs.goal);
    const laterDate = toIso(addDays(start, (minWeeks - 1) * 7 + 6));
    messages.push({
      level: "warning",
      title: "Race date is soon for this distance",
      text: `For a ${inputs.level} runner, about ${minWeeks} weeks is a safer build-up for the ${GOAL_LABEL[inputs.goal]}. You have ${weeks}. ${
        shorter ? `Consider the ${GOAL_LABEL[shorter]} instead, or a race on or after ${formatDisplayDate(laterDate)}.` : `Consider a race on or after ${formatDisplayDate(laterDate)}.`
      } The plan below is still made so you can choose.`,
    });
  }

  // Target
  let targetTimeSec = parseTime(inputs.targetTime);
  if (inputs.targetTime && targetTimeSec === undefined) {
    messages.push({ level: "warning", title: "Target time not understood", text: "Enter the target time as hh:mm:ss. It was ignored." });
  }
  if (targetTimeSec === undefined && inputs.targetPace) {
    const p = parsePace(inputs.targetPace);
    if (p === undefined) {
      messages.push({ level: "warning", title: "Target pace not understood", text: "Enter the target pace as m:ss per km. It was ignored." });
    } else {
      targetTimeSec = p * goalKm;
    }
  }

  // Current estimate from a recent race (Riegel)
  let estimateSec: number | undefined;
  if (inputs.recentRace) {
    const t = parseTime(inputs.recentRace.time);
    const d = inputs.recentRace.distanceKm;
    if (t !== undefined && d > 0) {
      estimateSec = riegel(t, d, goalKm);
    } else {
      messages.push({ level: "warning", title: "Recent race not understood", text: "Enter the recent race distance in km and the time as hh:mm:ss. It was ignored." });
    }
  }

  const realism = realismCheck({ targetTimeSec, estimateSec, weeks: shortNotice ? 1 : weeks });

  let paceSource: PaceSource;
  let racePace: number;
  if (targetTimeSec !== undefined) {
    if (realism.status === "ambitious" && inputs.useSuggestedTarget && realism.suggestedTargetSec) {
      paceSource = "suggested-target";
      racePace = paceFromTime(realism.suggestedTargetSec, goalKm);
    } else {
      paceSource = "target";
      racePace = paceFromTime(targetTimeSec, goalKm);
    }
  } else if (estimateSec !== undefined) {
    paceSource = "recent-race";
    racePace = paceFromTime(estimateSec, goalKm);
  } else {
    paceSource = "level-default";
    racePace = defaultRacePace(inputs.level, inputs.goal);
    messages.push({
      level: "info",
      title: "Paces are a starting point",
      text: "No target or recent race was given, so the plan aims to finish the distance safely. Paces are typical for your level. Go by effort first: easy runs should feel conversational. Adjust the paces if they feel too fast or too slow.",
    });
  }

  const paces = trainingPaces(racePace, inputs.goal);
  // Weekly volumes
  const taper = Math.min(TAPER_WEEKS[inputs.goal], Math.max(1, Math.floor(weeks / 4)));
  const buildWeeks = weeks - taper;
  const ctx: BuildContext = { inputs, paces, goalKm, conservative, start, raceDate, weeks, buildWeeks, hasPaceBasis: paceSource !== "level-default" };
  const runDayCount = clamp(Math.round(inputs.runDays), 3, 6);
  const weekPlans: WeekPlan[] = [];
  if (shortNotice) {
    weekPlans.push(...buildShortNoticeWeeks(ctx, todayUtc, underprepared));
  } else {
    const maxQuality = qualityCountFor(inputs.level, runDayCount, weeks, conservative);
    const requestedStart = inputs.currentWeeklyKm && inputs.currentWeeklyKm > 0 ? inputs.currentWeeklyKm : DEFAULT_START_KM[inputs.level];
    const startKm = Math.max(requestedStart, minimumWeeklyKm(inputs.level, runDayCount, maxQuality));
    if (inputs.currentWeeklyKm && inputs.currentWeeklyKm > 0 && startKm > inputs.currentWeeklyKm * 1.1) {
      messages.push({
        level: "warning",
        title: "Week 1 is more than you run now",
        text: `With ${runDayCount} run days, week 1 is about ${Math.round(startKm)} km, more than your current ${inputs.currentWeeklyKm} km. Consider choosing fewer run days so the start is gentler.`,
      });
    }
    let peakKm = PEAK_KM[inputs.goal][inputs.level];
    if (conservative) peakKm = Math.round(peakKm * 0.8);
    const volumes = buildVolumes({ buildWeeks, startKm, peakKm, conservative });

    const state: WeekBuildState = { lastEasy: 5 };
    // Guard the 10% rule on the actual week totals too (session minimums and caps can shift them).
    const rate = 1 + (conservative ? CONSERVATIVE_INCREASE : MAX_WEEKLY_INCREASE);
    let lastFullTotal: number | undefined;
    volumes.forEach((v, i) => {
      const volume = v.phase === "build" && lastFullTotal !== undefined ? Math.min(v.volume, lastFullTotal * rate) : v.volume;
      const wp = buildTrainingWeek(ctx, i + 1, v.phase, volume, state);
      if (v.phase === "build") lastFullTotal = wp.totalKm;
      weekPlans.push(wp);
    });
    const peakReached = Math.max(...volumes.map((v) => v.volume), Math.min(startKm, peakKm));
    // Taper: volume cut by about 40 to 60% over the final 2 weeks, intensity kept (Bosquet et al. 2007).
    const taperFractions: Record<number, number[]> = { 1: [], 2: [0.6], 3: [0.75, 0.55] };
    (taperFractions[taper] ?? []).forEach((f, i) => {
      weekPlans.push(buildTrainingWeek(ctx, buildWeeks + i + 1, "taper", peakReached * f, state));
    });
    weekPlans.push(buildRaceWeek(ctx, weeks, state));
  }

  const hr = hrProfile({ age: inputs.age, maxHr: inputs.maxHr, restingHr: inputs.restingHr });
  for (const w of weekPlans) for (const d of w.days) enrichDay(d, { paces, hr, goal: inputs.goal, goalKm, level: inputs.level });

  const equivalents =
    estimateSec !== undefined
      ? (["5k", "10k", "half", "full"] as GoalDistance[]).map((g) => ({ goal: g, timeSec: riegel(estimateSec!, goalKm, GOAL_KM[g]) }))
      : undefined;
  const splits = paceSource !== "level-default" ? raceSplits(paces.race, goalKm) : undefined;

  const plan: Plan = {
    hr,
    equivalents,
    splits,
    summary: {
      name: inputs.name.trim(),
      goal: inputs.goal,
      goalKm,
      raceDate: toIso(raceDate),
      // Short-notice plans run from today; the weekly grid still starts on Monday.
      startDate: shortNotice ? toIso(todayUtc) : toIso(start),
      weeks,
      targetTimeSec,
      targetPaceSec: targetTimeSec !== undefined ? paceFromTime(targetTimeSec, goalKm) : undefined,
      currentEstimateSec: estimateSec,
      currentEstimatePaceSec: estimateSec !== undefined ? paceFromTime(estimateSec, goalKm) : undefined,
      realism,
      paceSource,
      conservative,
      shortNotice,
      underprepared,
    },
    paces,
    weeks: weekPlans,
    messages,
  };
  return { plan, messages };
}

const SHORT_EASY_KM: Record<Level, number> = { beginner: 3, intermediate: 5, advanced: 6 };

/**
 * Race in 0–13 days. Counting back from race day (d = days before the race):
 * rest the day before, a short shakeout 2 days out, a short tempo touch
 * 4 days out (not for beginners or injured runners), and with a second week,
 * one reduced long run about 9 days out. Hard days are never back to back.
 */
export function shortNoticeSession(d: number, params: { goal: GoalDistance; goalKm: number; level: Level; runDays: number; conservative: boolean; underprepared: boolean }): { type: SessionType; km: number; workout?: WorkoutDetail } {
  const { goal, goalKm, level, runDays, conservative, underprepared } = params;
  const easy = SHORT_EASY_KM[level];
  const quality = !conservative && level !== "beginner";
  switch (d) {
    case 0:
      return { type: "Race", km: goalKm };
    case 1:
    case 3:
    case 8:
    case 10:
    case 13:
      return { type: "Rest", km: 0 };
    case 2:
      return { type: "Easy", km: Math.min(easy, 4), workout: { strides: true } };
    case 4:
      return quality ? { type: "Tempo", km: 3 + (goal === "5k" || goal === "10k" ? 2 : 3), workout: { tempoKm: goal === "5k" || goal === "10k" ? 2 : 3, strides: true } } : { type: "Easy", km: easy };
    case 5:
      return runDays >= 4 ? { type: "Easy", km: easy } : { type: "Rest", km: 0 };
    case 6:
      return runDays >= 5 ? { type: "Easy", km: easy } : { type: "Rest", km: 0 };
    case 7:
      return { type: "Easy", km: easy };
    case 9: {
      const cap = LONG_CAP_KM[goal][level];
      const share = goal === "full" ? 0.4 : goal === "half" ? 0.5 : 0.8;
      const km = Math.max(easy, Math.min(cap, round05(goalKm * share * (underprepared ? 0.8 : 1))));
      return { type: "Long", km };
    }
    case 11:
      return quality ? { type: "Tempo", km: 3 + tempoKm(goal, easy * 6), workout: { tempoKm: tempoKm(goal, easy * 6), strides: true } } : { type: "Easy", km: easy };
    case 12:
      return runDays >= 4 ? { type: "Easy", km: easy } : { type: "Rest", km: 0 };
    default:
      return { type: "Rest", km: 0 };
  }
}

function buildShortNoticeWeeks(ctx: BuildContext, today: Date, underprepared: boolean): WeekPlan[] {
  const { inputs } = ctx;
  const params = {
    goal: inputs.goal,
    goalKm: ctx.goalKm,
    level: inputs.level,
    runDays: clamp(Math.round(inputs.runDays), 3, 6),
    conservative: ctx.conservative,
    underprepared,
  };
  const out: WeekPlan[] = [];
  for (let w = 1; w <= ctx.weeks; w++) {
    const days: DayPlan[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(ctx.start, (w - 1) * 7 + i);
      const d = daysBetween(date, ctx.raceDate);
      const dayIndex = i as DayIndex;
      if (date < today) {
        const plan = makeDay(ctx, w, dayIndex, "Rest", 0, { beforeStart: true });
        plan.note = "Before your plan started.";
        days.push(plan);
      } else if (d < 0) {
        const plan = makeDay(ctx, w, dayIndex, "Rest", 0);
        plan.note = "Recovery after the race. Walk, eat well and rest. Ease back into running gently.";
        days.push(plan);
      } else {
        const s = shortNoticeSession(d, params);
        const plan = makeDay(ctx, w, dayIndex, s.type, s.km, s.workout ? { workout: s.workout } : {});
        if (d === 1) plan.note = "Rest, or a 10 to 15 minute very easy jog with 3 relaxed strides if that is your habit. Lay out your kit and pin your bib tonight.";
        if (d === 2 && s.workout?.strides) plan.structure = `${s.km} km easy, then 4 × 80 m relaxed strides`;
        if (d === 4 && s.type === "Tempo") plan.note = "A short, controlled tempo to keep your legs sharp. Comfortably hard, not a race.";
        days.push(plan);
      }
    }
    const isLast = w === ctx.weeks;
    out.push({
      week: w,
      phase: isLast ? "race" : "taper",
      startDate: toIso(addDays(ctx.start, (w - 1) * 7)),
      days,
      totalKm: totalKm(days),
      focus: isLast
        ? "Race week: rest, short easy runs, familiar food and early nights. Nothing new."
        : "Final full week: one reduced long run and a short tempo, the rest easy. Freshness matters more than fitness now.",
    });
  }
  return out;
}

/** Even-pace splits every 5 km (and at the finish). */
export function raceSplits(racePaceSec: number, goalKm: number): RaceSplit[] {
  const out: RaceSplit[] = [];
  for (let km = 5; km < goalKm; km += 5) out.push({ km, timeSec: km * racePaceSec });
  if (goalKm > 21.1) out.splice(4, 0, { km: 21.1, timeSec: 21.1 * racePaceSec });
  out.push({ km: goalKm, timeSec: goalKm * racePaceSec });
  return out;
}

export { formatTime };
