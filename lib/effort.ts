import type { GoalDistance, SessionType } from "./types";

/**
 * Heart-rate and effort targets.
 *
 * Max HR: the runner's own value if given, otherwise the Tanaka estimate
 * (208 − 0.7 × age), which is more accurate for adults than 220 − age.
 * Zones: Karvonen (% of heart-rate reserve) when resting HR is given,
 * otherwise % of max HR.
 */

export interface HrZone {
  zone: 1 | 2 | 3 | 4 | 5;
  name: string;
  low: number;
  high: number;
  feel: string;
}

export interface HrProfile {
  maxHr: number;
  maxHrEstimated: boolean;
  restingHr?: number;
  method: "karvonen" | "percent-max";
  zones: HrZone[];
}

/**
 * Zone boundaries follow Daniels' intensities (Daniels' Running Formula):
 * easy 65–78% of max HR (about 59–74% of heart-rate reserve), marathon
 * 79–87%, threshold 88–92%, interval 95–100%. The gaps between his ranges
 * are closed so the zones are contiguous.
 */
const ZONE_BANDS: { zone: HrZone["zone"]; name: string; max: [number, number]; hrr: [number, number]; feel: string }[] = [
  { zone: 1, name: "Recovery", max: [0.55, 0.65], hrr: [0.5, 0.59], feel: "Very easy. Breathing through the nose is possible." },
  { zone: 2, name: "Easy / aerobic", max: [0.65, 0.78], hrr: [0.59, 0.74], feel: "Conversational. Most of your running is here." },
  { zone: 3, name: "Marathon / steady", max: [0.78, 0.87], hrr: [0.74, 0.84], feel: "Comfortable but focused. Marathon effort." },
  { zone: 4, name: "Threshold", max: [0.87, 0.92], hrr: [0.84, 0.88], feel: "Comfortably hard. A few words at a time." },
  { zone: 5, name: "Interval / VO2 max", max: [0.92, 1.0], hrr: [0.88, 1.0], feel: "Hard. Reached towards the end of 3 to 5 minute repeats." },
];

export function tanakaMaxHr(age: number): number {
  return Math.round(208 - 0.7 * age);
}

export function hrProfile(params: { age: number; maxHr?: number; restingHr?: number }): HrProfile {
  const validMax = params.maxHr && params.maxHr >= 120 && params.maxHr <= 230 ? params.maxHr : undefined;
  const maxHr = validMax ?? tanakaMaxHr(params.age);
  const rest = params.restingHr && params.restingHr >= 30 && params.restingHr <= 110 && params.restingHr < maxHr - 40 ? params.restingHr : undefined;
  const at = (f: number) => Math.round(rest !== undefined ? rest + f * (maxHr - rest) : f * maxHr);
  return {
    maxHr,
    maxHrEstimated: validMax === undefined,
    restingHr: rest,
    method: rest !== undefined ? "karvonen" : "percent-max",
    zones: ZONE_BANDS.map((b) => {
      const [lo, hi] = rest !== undefined ? b.hrr : b.max;
      return { zone: b.zone, name: b.name, low: at(lo), high: at(hi), feel: b.feel };
    }),
  };
}

export interface EffortTarget {
  /** Rate of perceived effort, 1–10 */
  rpe: [number, number];
  /** Heart-rate zone(s) for the main part of the session */
  zones: [HrZone["zone"], HrZone["zone"]];
  /** Talk test */
  talk: string;
}

const RACE_EFFORT: Record<GoalDistance, EffortTarget> = {
  "5k": { rpe: [9, 10], zones: [5, 5], talk: "No talking. Hard all the way." },
  "10k": { rpe: [8, 9], zones: [4, 5], talk: "One or two words at most." },
  half: { rpe: [7, 8], zones: [4, 4], talk: "A few words at a time." },
  full: { rpe: [6, 7], zones: [3, 3], talk: "Short phrases early on, harder late in the race." },
};

export function effortFor(type: SessionType, goal: GoalDistance): EffortTarget | undefined {
  switch (type) {
    case "Recovery":
      return { rpe: [2, 3], zones: [1, 1], talk: "Full conversation, easily." };
    case "Easy":
      return { rpe: [3, 4], zones: [2, 2], talk: "Full sentences without gasping." };
    case "Long":
      return { rpe: [4, 5], zones: [2, 2], talk: "Full sentences. Heart rate may drift up late in the run; slow down to keep it in range." };
    case "Tempo":
      return { rpe: [6, 7], zones: [4, 4], talk: "A few words, not full sentences." };
    case "Intervals":
      return { rpe: [8, 9], zones: [5, 5], talk: "One or two words during each repeat." };
    case "Race":
      return RACE_EFFORT[goal];
    default:
      return undefined;
  }
}

export function hrRange(profile: HrProfile, zones: [HrZone["zone"], HrZone["zone"]]): { low: number; high: number } {
  return { low: profile.zones[zones[0] - 1].low, high: profile.zones[zones[1] - 1].high };
}

export const SESSION_PURPOSE: Record<SessionType, string> = {
  Easy: "Builds your aerobic base, the engine for every distance, with little stress on the body.",
  Recovery: "Helps the legs recover from harder days while keeping the habit going.",
  Long: "Builds endurance, teaches the body to use fat for fuel and gets your legs and mind used to time on your feet.",
  Tempo: "Raises your lactate threshold so you can hold a faster pace for longer.",
  Intervals: "Improves VO2 max and running economy, so race pace feels easier.",
  Strength: "Stronger hips, glutes, calves and core protect against injury and keep your form steady when tired.",
  Rest: "Your body adapts and gets fitter on rest days. Rest is part of the training.",
  Race: "Race day. Run the pace you trained for and enjoy it.",
};
