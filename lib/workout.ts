import { SESSION_PURPOSE, effortFor, hrRange, type HrProfile } from "./effort";
import { formatPace, formatPaceRange } from "./pace";
import { STRENGTH, STRENGTH_DURATION_MIN } from "./routines";
import type { DayPlan, GoalDistance, Level, TrainingPaces, WorkoutStep } from "./types";

interface EnrichContext {
  paces: TrainingPaces;
  hr: HrProfile;
  goal: GoalDistance;
  goalKm: number;
  level: Level;
}

const DRILLS = "leg swings, high knees, butt kicks, walking lunges, ankle circles";
const STRETCH = "calf, hamstring, quad, hip flexor, glutes, IT band, lower back – 20 to 30 sec each";

function hrText(ctx: EnrichContext, zones: [1 | 2 | 3 | 4 | 5, 1 | 2 | 3 | 4 | 5]): string {
  const r = hrRange(ctx.hr, zones);
  const z = zones[0] === zones[1] ? `zone ${zones[0]}` : `zones ${zones[0]}–${zones[1]}`;
  return `${r.low}–${r.high} bpm (${z})`;
}

/** Fill in purpose, step-by-step instructions, effort, heart rate and fueling for one day. */
export function enrichDay(day: DayPlan, ctx: EnrichContext): DayPlan {
  const { paces } = ctx;
  const effort = effortFor(day.type, ctx.goal);
  day.purpose = SESSION_PURPOSE[day.type];
  if (effort) {
    day.rpe = effort.rpe;
    day.hr = hrRange(ctx.hr, effort.zones);
    day.talk = effort.talk;
  }
  const w = day.workout ?? {};
  const steps: WorkoutStep[] = [];
  const easy = `${formatPaceRange(paces.easy)} min/km, ${hrText(ctx, [2, 2])}`;

  switch (day.type) {
    case "Easy":
    case "Recovery": {
      const p = day.type === "Easy" ? easy : `${formatPaceRange(paces.recovery)} min/km, ${hrText(ctx, [1, 1])}`;
      steps.push({ label: "Warm-up", text: `5 min brisk walk or very easy jog, then dynamic drills (${DRILLS})` });
      steps.push({ label: "Run", text: `${day.distanceKm} km ${day.type === "Easy" ? "easy" : "very easy"} at ${p}. If your heart rate drifts up, slow down or walk briefly.` });
      if (w.strides) steps.push({ label: "Strides", text: "4 × 80 m relaxed strides, walk back between each" });
      steps.push({ label: "Cool-down", text: `3 min walk, then 8 min stretching (${STRETCH})` });
      break;
    }
    case "Tempo": {
      steps.push({ label: "Warm-up", text: `Dynamic drills (${DRILLS}), 2 km easy at ${easy}, then 4 × 80 m strides` });
      const tp = `${formatPaceRange(paces.tempo)} min/km, ${hrText(ctx, [4, 4])}`;
      if (w.cruiseReps && w.cruiseRepKm) {
        steps.push({ label: "Main set", text: `${w.cruiseReps} × ${w.cruiseRepKm} km at tempo pace (${tp}), 2 min easy jog between` });
      } else {
        steps.push({ label: "Main set", text: `${w.tempoKm ?? day.distanceKm - 3} km continuous at tempo pace (${tp})` });
      }
      steps.push({ label: "Cool-down", text: `1 km easy jog, then 8 min stretching (${STRETCH})` });
      break;
    }
    case "Intervals": {
      steps.push({ label: "Warm-up", text: `Dynamic drills (${DRILLS}), 2 km easy at ${easy}, then 4 × 80 m strides` });
      const ip = `${formatPaceRange(paces.intervals)} min/km, heart rate rising to ${hrText(ctx, [5, 5])} by the end of each rep`;
      if (w.reps && w.repM) {
        const repSec = Math.round((paces.intervals.fast + paces.intervals.slow) / 2 * (w.repM / 1000));
        const m = Math.floor(repSec / 60);
        const sec = String(repSec % 60).padStart(2, "0");
        steps.push({ label: "Main set", text: `${w.reps} × ${w.repM} m at interval pace (${ip}) – about ${m}:${sec} per rep. ${w.jogM} m slow jog between reps.` });
      } else {
        steps.push({ label: "Main set", text: `Repeats at interval pace (${ip})` });
      }
      steps.push({ label: "Cool-down", text: `1 km easy jog, then 8 min stretching (${STRETCH})` });
      break;
    }
    case "Long": {
      const lp = `${formatPaceRange(paces.long)} min/km, ${hrText(ctx, [2, 2])}`;
      steps.push({ label: "Warm-up", text: `5 min walk, dynamic drills (${DRILLS}), start the first 2 km slower than long-run pace` });
      const rp = w.racePaceKm ?? 0;
      if (rp > 0) {
        steps.push({ label: "Main", text: `${day.distanceKm - rp} km at long-run pace (${lp})` });
        steps.push({ label: "Finish", text: `Last ${rp} km at goal race pace (${formatPace(paces.race)} min/km). Stop the fast part early if your form falls apart.` });
      } else {
        steps.push({ label: "Main", text: `${day.distanceKm} km at long-run pace (${lp})` });
      }
      steps.push({ label: "Cool-down", text: `5 min walk, then 10 min stretching (${STRETCH})` });
      break;
    }
    case "Race": {
      const short = ctx.goal === "5k" || ctx.goal === "10k";
      steps.push({
        label: "Warm-up",
        text: short ? `10 min easy jog, drills (${DRILLS}) and 4 × 80 m strides, finishing 10 min before the start` : "5 to 10 min walking and very easy jogging, a few leg swings. Save your energy.",
      });
      steps.push({
        label: "Race",
        text: `${ctx.goalKm} km. Aim for even pace around ${formatPace(paces.race)} min/km. Run the first km 5 to 10 sec slower, settle in, and push only in the last ${short ? "1 km" : "3 to 5 km"}.`,
      });
      steps.push({ label: "After", text: `Walk 10 min, drink, eat within an hour, then gentle stretching (${STRETCH})` });
      break;
    }
    case "Strength": {
      steps.push({ label: "Warm-up", text: "5 min brisk walk or skipping, then hip circles and leg swings" });
      steps.push({ label: "Circuit", text: STRENGTH.map((s) => `${s.name} ${s.dose[ctx.level]}`).join(", ") + ". Rest 45 to 60 sec between sets." });
      steps.push({ label: "Mobility", text: "Hip circles, cat-cow and world's greatest stretch" });
      break;
    }
    case "Rest":
      steps.push({ label: "Today", text: "No running. Gentle walking and light mobility are fine. Sleep 7 to 9 hours." });
      break;
  }
  if (day.strengthAfterRun) {
    steps.splice(steps.length - 1, 0, {
      label: "Strength",
      text: STRENGTH.map((s) => `${s.name} ${s.dose[ctx.level]}`).join(", ") + ". Then hip circles, cat-cow and world's greatest stretch.",
    });
  }
  day.steps = steps;

  const runMin = day.durationMin - (day.strengthAfterRun ? STRENGTH_DURATION_MIN[ctx.level] : 0);
  if (runMin > 75 && day.type !== "Strength") {
    day.fueling =
      "This run is over 75 minutes. Eat 30 to 60 g of carbs per hour from about 45 minutes in: 1 banana, or 3 to 4 dates, or a small piece of chikki every 30 to 40 minutes. Sip 400 to 800 ml of water per hour with electrolytes (ORS, or nimbu paani with a pinch of salt and sugar).";
  } else if (runMin > 60 && day.type !== "Strength") {
    day.fueling = "Carry water and sip every 15 to 20 minutes. Add electrolytes if it is hot or you sweat a lot.";
  }
  return day;
}
