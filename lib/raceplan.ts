import type { HrProfile } from "./effort";
import { GOAL_KM, formatPace, formatTime, vdotFromRace, vdotRaceTime } from "./pace";
import type { GoalDistance } from "./types";

/**
 * Race-day coaching: target times, km-by-km pacing, heart-rate limits per
 * segment and mental cues, computed from the runner's own numbers.
 */

export interface TargetOption {
  key: "stretch" | "realistic" | "tough";
  label: string;
  timeSec: number;
  note: string;
}

export interface Confidence {
  level: "high" | "medium" | "low";
  reason: string;
}

export interface Split {
  /** km mark (the last split may be a part km, e.g. 21.1) */
  km: number;
  /** length of this split in km (1, or less for the final part) */
  lengthKm: number;
  paceSec: number;
  cumulativeSec: number;
  phase: "start" | "settle" | "middle" | "finish" | "kick";
}

export interface HrSegment {
  label: string;
  fromKm: number;
  toKm: number;
  /** heart-rate cap or range text */
  hr: string;
  breathing: string;
}

const HEAT_HILL_FACTOR = 1.04;

/** Recommended targets from a recent race (Daniels VDOT), with a readiness adjustment. */
export function recommendTargets(params: {
  goal: GoalDistance;
  recentRace?: { distanceKm: number; timeSec: number };
  userTargetSec?: number;
  underprepared: boolean;
}): { options: TargetOption[]; confidence: Confidence; summary: string } | undefined {
  const { goal, recentRace, userTargetSec, underprepared } = params;
  const goalKm = GOAL_KM[goal];
  if (!recentRace) {
    if (!userTargetSec) return undefined;
    return {
      options: [
        { key: "realistic", label: "Your target", timeSec: userTargetSec, note: "From your own target. Add a recent race result to check it." },
        { key: "tough", label: "Hot, humid or hilly day", timeSec: userTargetSec * HEAT_HILL_FACTOR, note: "About 4% slower. Heat costs everyone time." },
      ],
      confidence: { level: "low", reason: "There is no recent race result to check this target against." },
      summary: `Without a recent race, your target of ${formatTime(userTargetSec)} can't be checked. Run the first half by effort and heart rate, and only speed up if you feel good.`,
    };
  }
  const vdot = vdotFromRace(recentRace.distanceKm, recentRace.timeSec);
  let predicted = vdotRaceTime(vdot, goalKm);
  const ratio = Math.max(goalKm, recentRace.distanceKm) / Math.min(goalKm, recentRace.distanceKm);
  // Equivalence tables assume full training for the longer race; most runners slow more in a marathon.
  if (goal === "full" && recentRace.distanceKm < 21) predicted *= 1.03;
  if (underprepared) predicted *= 1.04;

  const confidence: Confidence =
    ratio <= 2.5 && !underprepared
      ? { level: "high", reason: `Your recent ${recentRace.distanceKm} km race is close to this distance, and your training supports it.` }
      : ratio <= 5 && !underprepared
        ? { level: "medium", reason: `The prediction stretches from a ${recentRace.distanceKm} km race to ${goalKm} km, so treat it as a guide.` }
        : { level: underprepared ? "medium" : "low", reason: underprepared ? "Your longest recent run is short for this distance, so the target is set more carefully." : `A ${recentRace.distanceKm} km race says little about ${goalKm} km. Start conservatively.` };

  const options: TargetOption[] = [
    { key: "stretch", label: "Great day", timeSec: predicted * 0.98, note: "Cool weather, good sleep, legs feel fresh at halfway." },
    { key: "realistic", label: "Recommended target", timeSec: predicted, note: "What your recent race says you can run now." },
    { key: "tough", label: "Hot, humid or hilly day", timeSec: predicted * HEAT_HILL_FACTOR, note: "About 4% slower. In heat, run by heart rate and effort." },
  ];
  let summary = `Based on your ${recentRace.distanceKm} km in ${formatTime(recentRace.timeSec)}, aim for about ${formatTime(predicted)} (${formatPace(predicted / goalKm)} min/km).`;
  if (userTargetSec) {
    const diff = (predicted - userTargetSec) / predicted;
    summary +=
      diff > 0.02
        ? ` Your own target of ${formatTime(userTargetSec)} is ${(diff * 100).toFixed(0)}% faster than this, so it is ambitious. Start at the recommended pace and only speed up after halfway if you feel strong.`
        : diff < -0.02
          ? ` Your own target of ${formatTime(userTargetSec)} is comfortably within reach.`
          : ` That matches your own target of ${formatTime(userTargetSec)}.`;
  }
  summary += " This assumes your recent race was in the last 6 to 8 weeks.";
  return { options, confidence, summary };
}

function phaseFor(fraction: number, isLast: boolean, goalKm: number): Split["phase"] {
  if (isLast && goalKm <= 10) return "kick";
  if (fraction <= 0.1 || (goalKm <= 5 && fraction <= 0.2)) return "start";
  if (fraction <= 0.3) return "settle";
  if (fraction <= 0.8) return "middle";
  return "finish";
}

const PHASE_FACTOR: Record<Split["phase"], number> = {
  start: 1.03, // about 3% slower: the first km always feels too easy
  settle: 1.01,
  middle: 1.0,
  finish: 0.99,
  kick: 0.97,
};

/**
 * Km-by-km pacing for a target time: a conservative first km, settle in,
 * even middle, and a slightly faster finish (a small negative split).
 * The splits add up exactly to the target.
 */
export function pacingPlan(goalKm: number, targetSec: number): Split[] {
  const marks: number[] = [];
  for (let k = 1; k < goalKm - 1e-9; k++) marks.push(k);
  marks.push(goalKm);
  const parts = marks.map((m, i) => {
    const lengthKm = Math.round((m - (i === 0 ? 0 : marks[i - 1])) * 10) / 10;
    const phase = phaseFor(m / goalKm, i === marks.length - 1, goalKm);
    return { km: m, lengthKm, phase };
  });
  const weighted = parts.reduce((s, p) => s + p.lengthKm * PHASE_FACTOR[p.phase], 0);
  const base = targetSec / weighted;
  let cum = 0;
  return parts.map((p) => {
    const paceSec = base * PHASE_FACTOR[p.phase];
    cum += paceSec * p.lengthKm;
    return { ...p, paceSec, cumulativeSec: cum };
  });
}

/** Group km splits with the same pace into rows like "km 3–5". */
export function groupSplits(splits: Split[]): { label: string; paceSec: number; cumulativeSec: number; phase: Split["phase"] }[] {
  const rows: { from: number; to: number; paceSec: number; cumulativeSec: number; phase: Split["phase"] }[] = [];
  splits.forEach((s, i) => {
    const prev = rows[rows.length - 1];
    const fromKm = i === 0 ? 1 : Math.ceil(splits[i - 1].km + 0.001);
    if (prev && prev.phase === s.phase && s.lengthKm === 1) {
      prev.to = s.km;
      prev.cumulativeSec = s.cumulativeSec;
    } else {
      rows.push({ from: fromKm, to: s.km, paceSec: s.paceSec, cumulativeSec: s.cumulativeSec, phase: s.phase });
    }
  });
  return rows.map((r) => ({
    label: r.from === r.to || Math.ceil(r.to) === r.from ? `km ${r.to}` : `km ${r.from}–${r.to}`,
    paceSec: r.paceSec,
    cumulativeSec: r.cumulativeSec,
    phase: r.phase,
  }));
}

/** Heart-rate limits for each part of the race, from the runner's zones. */
export function hrSegments(goal: GoalDistance, hr: HrProfile): HrSegment[] {
  const z = hr.zones;
  const km = GOAL_KM[goal];
  const r = (x: number) => Math.round(x * 10) / 10;
  if (goal === "5k") {
    return [
      { label: "First km", fromKm: 0, toKm: 1, hr: `below ${z[3].high} bpm`, breathing: "Fast but controlled. You could say a short sentence." },
      { label: "Km 2–4", fromKm: 1, toKm: 4, hr: `${z[3].high}–${z[4].high} bpm`, breathing: "Hard. Only a word or two." },
      { label: "Last km", fromKm: 4, toKm: 5, hr: "anything goes", breathing: "Everything left. Push to the line." },
    ];
  }
  if (goal === "10k") {
    return [
      { label: "Km 1–3", fromKm: 0, toKm: 3, hr: `below ${z[3].low} bpm`, breathing: "Comfortably hard. You could still say a sentence." },
      { label: "Km 4–8", fromKm: 3, toKm: 8, hr: `${z[3].low}–${z[3].high} bpm`, breathing: "A few words at a time." },
      { label: "Km 9–10", fromKm: 8, toKm: 10, hr: `above ${z[3].high} bpm is fine`, breathing: "Hard breathing, no talking. Finish strong." },
    ];
  }
  if (goal === "half") {
    return [
      { label: "Km 1–5", fromKm: 0, toKm: 5, hr: `below ${z[2].high} bpm`, breathing: "Relaxed. You could talk in full sentences." },
      { label: "Km 6–16", fromKm: 5, toKm: 16, hr: `${z[2].high - 5}–${z[3].low + 3} bpm`, breathing: "Steady. Short sentences only." },
      { label: `Km 17–${km}`, fromKm: 16, toKm: km, hr: `up to ${z[3].high} bpm, more in the last km`, breathing: "A few words at a time, then all out at the end." },
    ];
  }
  return [
    { label: "Km 1–10", fromKm: 0, toKm: 10, hr: `below ${z[2].low + 5} bpm`, breathing: "Easy. Chatting should feel possible. Hold back." },
    { label: "Km 11–32", fromKm: 10, toKm: 32, hr: `${z[2].low}–${z[2].high} bpm`, breathing: "Steady and focused. Short sentences." },
    { label: `Km 33–${r(km)}`, fromKm: 32, toKm: km, hr: `up to ${z[3].low} bpm, more near the end`, breathing: "It gets hard here. Keep the effort, accept the pace may drop a little." },
  ];
}

export function hrOvershootRule(goal: GoalDistance, hr: HrProfile): string {
  const km = GOAL_KM[goal];
  const until = Math.round(km * 0.8);
  const cap = goal === "full" ? hr.zones[3].low : goal === "half" ? hr.zones[3].high : hr.zones[4].low + 3;
  return `If your heart rate goes above ${cap} bpm before km ${until}, slow down by 10 to 15 sec/km until it settles. In heat, heart rate rises faster, so trust it over pace.`;
}

export const WATCH_TIP =
  "Your watch will usually read a little long (about 100 to 300 m over a half or full marathon), because courses are measured on the shortest line and GPS wanders. Aim to be 2 to 3 sec/km faster on the watch than the plan, or check your time at the official km markers.";

export function mentalCues(goal: GoalDistance): string[] {
  const km = GOAL_KM[goal];
  const cues: Record<GoalDistance, string[]> = {
    "5k": [
      "Km 1: hold back. If it feels easy, that is correct.",
      "Km 3: this is where the race is decided. Focus on the runner ahead and stay with them.",
      "Last 500 m: arms drive, quick feet, push to the line.",
    ],
    "10k": [
      "Km 1–3: let others go. You will see many of them again at km 8.",
      "At km 7, tell yourself: it's only a 3 km run now. You do that in training all the time.",
      "Km 8–9: pick a runner ahead and reel them in. Then the next one.",
      "Last km: lift the knees, drive the arms, and empty the tank.",
    ],
    half: [
      "Km 1–5: this should feel too easy. Bank energy, not time.",
      "Km 10–15: break it into 5 km pieces. Just reach the next marker.",
      "At km 16: only 5 km left, a normal easy run. Start picking off runners.",
      "Last 2 km: shorten your stride, quicken your feet, and finish proud.",
    ],
    full: [
      "Km 1–10: you should feel you are holding back. That is the plan working.",
      "Km 10–30: eat and drink on schedule even if you don't feel like it. Run one aid station at a time.",
      "Km 30–35: this is where training pays off. Relax your shoulders and keep your form tall.",
      `At km 37: only 5 km to go, your Saturday easy run. Count down the kilometres to ${km}.`,
    ],
  };
  return [
    ...cues[goal],
    "When it hurts, check your form: tall posture, relaxed shoulders, loose hands, quick light steps.",
    "Pick a short phrase to repeat, like \"strong and steady\" or \"one km at a time\".",
  ];
}

export function countdown(goal: GoalDistance): { day: string; points: string[] }[] {
  const longRace = goal === "half" || goal === "full";
  return [
    {
      day: "3 days before",
      points: [
        "Short easy run of 20 to 30 minutes, or rest if your legs feel heavy.",
        longRace ? "Start eating a little more carbohydrate at each meal." : "Normal meals. Drink water through the day.",
      ],
    },
    {
      day: "2 days before",
      points: [
        "Easy 20 to 30 minutes with 4 relaxed strides, or rest. Nothing hard.",
        "Get a full night's sleep tonight, 8 hours if you can. This is the night that matters most.",
      ],
    },
    {
      day: "1 day before",
      points: [
        "Rest, or a 2 to 3 km very easy shakeout with 4 relaxed strides.",
        "Collect your bib, pin it on your shirt and lay out your kit. Charge your watch.",
        "Eat dinner by 8 PM, keep it familiar, and get to bed early.",
      ],
    },
    {
      day: "Race morning",
      points: [
        "Wake about 3 hours before the start, eat breakfast, drink 300 to 500 ml of water.",
        "Arrive 45 to 60 minutes early, use the toilet, warm up, and line up with runners of your pace.",
      ],
    },
  ];
}
