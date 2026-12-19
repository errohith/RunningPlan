import type { GoalDistance, Level, PaceRange, RealismCheck, TrainingPaces } from "./types";

export const GOAL_KM: Record<GoalDistance, number> = {
  "5k": 5,
  "10k": 10,
  half: 21.1,
  full: 42.2,
};

export const GOAL_LABEL: Record<GoalDistance, string> = {
  "5k": "5K",
  "10k": "10K",
  half: "Half marathon (21.1K)",
  full: "Full marathon (42.2K)",
};

/**
 * Parse "hh:mm:ss", "mm:ss" or "h:mm:ss" into seconds.
 * Returns undefined for anything that is not a valid positive time.
 */
export function parseTime(input: string | undefined): number | undefined {
  if (!input) return undefined;
  const parts = input.trim().split(":");
  if (parts.length < 2 || parts.length > 3) return undefined;
  if (!parts.every((p) => /^\d+$/.test(p))) return undefined;
  const nums = parts.map(Number);
  const [h, m, s] = nums.length === 3 ? nums : [0, nums[0], nums[1]];
  if (s >= 60 || (nums.length === 3 && m >= 60)) return undefined;
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : undefined;
}

/** Parse a pace "m:ss" (per km) into seconds per km. */
export function parsePace(input: string | undefined): number | undefined {
  if (!input) return undefined;
  const m = input.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return undefined;
  const sec = Number(m[2]);
  if (sec >= 60) return undefined;
  const total = Number(m[1]) * 60 + sec;
  return total > 0 ? total : undefined;
}

/** Seconds per km -> "m:ss". */
export function formatPace(secPerKm: number): string {
  const rounded = Math.round(secPerKm);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatPaceRange(range: PaceRange): string {
  return `${formatPace(range.fast)} – ${formatPace(range.slow)}`;
}

/** Seconds -> "h:mm:ss" (or "mm:ss" under one hour). */
export function formatTime(totalSec: number): string {
  const rounded = Math.round(totalSec);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

/** Target pace = target finish time ÷ goal distance (seconds per km). */
export function paceFromTime(timeSec: number, distanceKm: number): number {
  return timeSec / distanceKm;
}

/** Riegel formula: T2 = T1 × (D2 / D1)^1.06 */
export function riegel(t1Sec: number, d1Km: number, d2Km: number, exponent = 1.06): number {
  return t1Sec * Math.pow(d2Km / d1Km, exponent);
}

/**
 * Default 5K race pace by level, used only when the runner gives no target
 * and no recent race. These are deliberately middle-of-the-road and the app
 * tells the runner to go by effort.
 */
export const DEFAULT_5K_PACE: Record<Level, number> = {
  beginner: 7 * 60 + 30,
  intermediate: 6 * 60,
  advanced: 4 * 60 + 50,
};

export function defaultRacePace(level: Level, goal: GoalDistance): number {
  const fiveKTime = DEFAULT_5K_PACE[level] * 5;
  const goalKm = GOAL_KM[goal];
  return riegel(fiveKTime, 5, goalKm) / goalKm;
}

/**
 * Jack Daniels' VDOT model (Daniels & Gilbert, "Oxygen Power", 1979; Daniels'
 * Running Formula). VDOT is the VO2 a race performance implies; training
 * paces are speeds at fixed fractions of it. These formulas reproduce the
 * published VDOT tables (e.g. VDOT 50 = 5K 19:57, marathon 3:10:49).
 */
export function vo2Cost(metersPerMin: number): number {
  return -4.6 + 0.182258 * metersPerMin + 0.000104 * metersPerMin ** 2;
}

export function fractionSustainable(minutes: number): number {
  return 0.8 + 0.1894393 * Math.exp(-0.012778 * minutes) + 0.2989558 * Math.exp(-0.1932605 * minutes);
}

export function vdotFromRace(distanceKm: number, timeSec: number): number {
  const minutes = timeSec / 60;
  return vo2Cost((distanceKm * 1000) / minutes) / fractionSustainable(minutes);
}

/** Pace (s/km) at which the oxygen cost equals `vo2` ml/kg/min. */
export function paceForVo2(vo2: number): number {
  const a = 0.000104;
  const b = 0.182258;
  const c = -4.6 - vo2;
  const v = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); // m/min
  return 60000 / v;
}

/** Race time predicted by VDOT for a distance (seconds). */
export function vdotRaceTime(vdot: number, distanceKm: number): number {
  let lo = 60;
  let hi = 60 * 60 * 12;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (vdotFromRace(distanceKm, mid) > vdot) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Fractions of VDOT for each training intensity, fitted to Daniels' published pace tables. */
export const VDOT_FRACTION = {
  easyFast: 0.67,
  easySlow: 0.61,
  threshold: 0.88,
  interval: 0.975,
} as const;

/**
 * Training paces from the goal race pace, using Daniels' VDOT model:
 * - Easy and long runs: Daniels E pace
 * - Tempo: Daniels T (threshold) pace, about the pace you could race for an hour
 * - Intervals: Daniels I pace, about 3K to 5K race pace
 * - Recovery: slower than easy
 * Race pace is the goal pace itself.
 */
export function trainingPaces(racePaceSec: number, goal: GoalDistance): TrainingPaces {
  const goalKm = GOAL_KM[goal];
  const vdot = vdotFromRace(goalKm, racePaceSec * goalKm);
  const easyFast = paceForVo2(vdot * VDOT_FRACTION.easyFast);
  const easySlow = paceForVo2(vdot * VDOT_FRACTION.easySlow);
  const t = paceForVo2(vdot * VDOT_FRACTION.threshold);
  const i = paceForVo2(vdot * VDOT_FRACTION.interval);
  return {
    race: racePaceSec,
    vdot,
    easy: { fast: easyFast, slow: easySlow },
    long: { fast: easyFast, slow: easySlow },
    tempo: { fast: t - 4, slow: t + 4 },
    intervals: { fast: i - 4, slow: i + 4 },
    recovery: { fast: easySlow, slow: easySlow + 30 },
  };
}

/**
 * How much faster than the current estimate (on finish time) is a fair
 * target for this plan length. About 10% for a 12-week block or longer,
 * scaled down for shorter plans.
 */
export function allowedImprovement(weeks: number): number {
  return Math.min(0.1, Math.max(0.02, (0.1 * weeks) / 12));
}

export function realismCheck(params: {
  targetTimeSec?: number;
  estimateSec?: number;
  weeks: number;
}): RealismCheck {
  const { targetTimeSec, estimateSec, weeks } = params;
  if (estimateSec === undefined) {
    return {
      status: "skipped-no-race",
      text:
        "Realism check skipped: no recent race or time-trial result was given, so there is no current estimate to compare with. Add one to see how your target compares.",
    };
  }
  if (targetTimeSec === undefined) {
    return {
      status: "no-target",
      text: `No target given. Your training paces are based on your current estimate of ${formatTime(estimateSec)}.`,
    };
  }
  const improvement = (estimateSec - targetTimeSec) / estimateSec;
  const allowed = allowedImprovement(weeks);
  if (improvement > allowed) {
    const suggested = Math.round(estimateSec * (1 - allowed));
    return {
      status: "ambitious",
      improvement,
      suggestedTargetSec: suggested,
      text: `Your target is ${(improvement * 100).toFixed(1)}% faster than your current estimate. For a ${weeks}-week plan, about ${(allowed * 100).toFixed(0)}% is a fair stretch. A more realistic target is ${formatTime(suggested)}. You can keep your own target or train for the suggested one.`,
    };
  }
  return {
    status: "realistic",
    improvement,
    text:
      improvement > 0
        ? `Your target is ${(improvement * 100).toFixed(1)}% faster than your current estimate. That is a fair goal for ${weeks} weeks.`
        : "Your target is at or slower than your current estimate, so it should feel within reach.",
  };
}

export const EFFORT_DESCRIPTIONS: Record<keyof Omit<TrainingPaces, "race" | "vdot">, string> = {
  easy: "Relaxed and conversational. You can speak in full sentences.",
  long: "Steady and easy. Comfortable enough to keep going for a long time.",
  tempo: 'Comfortably hard. You can speak a few words, not full sentences.',
  intervals: "Hard but controlled. Short repeats with easy jogging between.",
  recovery: "Very easy. Slower than easy pace, just loosening up.",
};
