import type { Level, SessionType } from "./types";

export interface RoutineItem {
  name: string;
  amount: string;
  description: string;
}

export const WARMUP: RoutineItem[] = [
  { name: "Leg swings", amount: "10 each leg, front-back and side-side", description: "Hold a wall, swing one leg loosely. Keep the hips square." },
  { name: "High knees", amount: "2 × 20 m", description: "Quick light steps, lift knees to hip height, arms relaxed." },
  { name: "Butt kicks", amount: "2 × 20 m", description: "Jog lightly and bring heels up toward the glutes." },
  { name: "Walking lunges", amount: "10 each leg", description: "Long step forward, back knee towards the floor, stand tall." },
  { name: "Ankle circles", amount: "10 each direction, each foot", description: "Lift one foot and draw slow circles with the toes." },
];

export const STRIDES: RoutineItem = {
  name: "Strides",
  amount: "4 × 80 m",
  description: "Build up smoothly to a fast but relaxed pace, then ease off. Walk back to recover.",
};

export const STRETCHES: RoutineItem[] = [
  { name: "Calf stretch", amount: "30 sec each leg", description: "Hands on a wall, back leg straight, heel down." },
  { name: "Hamstring stretch", amount: "30 sec each leg", description: "Heel on a low step, leg straight, hinge forward from the hips." },
  { name: "Quad stretch", amount: "30 sec each leg", description: "Stand tall, hold your ankle behind you, knees together." },
  { name: "Hip flexor stretch", amount: "30 sec each side", description: "Half-kneeling, tuck the pelvis and shift forward gently." },
  { name: "Glute stretch", amount: "30 sec each side", description: "Lying on your back, cross one ankle over the other knee and pull the leg in." },
  { name: "IT band stretch", amount: "30 sec each side", description: "Cross one leg behind the other and lean the hips away from it." },
  { name: "Lower back stretch", amount: "30 sec", description: "Lie on your back and hug both knees to the chest. Breathe slowly." },
];

export interface StrengthExercise {
  name: string;
  description: string;
  dose: Record<Level, string>;
}

export const STRENGTH: StrengthExercise[] = [
  { name: "Squats", description: "Feet hip-width, sit back and down, chest up, knees track over toes.", dose: { beginner: "2 × 10", intermediate: "3 × 12", advanced: "3 × 15 (hold a weight if easy)" } },
  { name: "Lunges", description: "Step forward, both knees to about 90°, push back up.", dose: { beginner: "2 × 8 each leg", intermediate: "3 × 10 each leg", advanced: "3 × 12 each leg" } },
  { name: "Glute bridges", description: "Lie on your back, knees bent, lift hips until the body is in a line.", dose: { beginner: "2 × 12", intermediate: "3 × 15", advanced: "3 × 12 single-leg, each side" } },
  { name: "Calf raises", description: "Rise up onto the toes slowly, lower slowly. Use a step for more range.", dose: { beginner: "2 × 12", intermediate: "3 × 15", advanced: "3 × 15 single-leg, each side" } },
  { name: "Plank", description: "Forearms and toes, body in a straight line, belly tight.", dose: { beginner: "2 × 20 sec", intermediate: "3 × 30 sec", advanced: "3 × 45 sec" } },
  { name: "Side plank", description: "On one forearm, hips lifted, body in a line.", dose: { beginner: "2 × 15 sec each side", intermediate: "3 × 25 sec each side", advanced: "3 × 40 sec each side" } },
  { name: "Single-leg deadlift", description: "Stand on one leg, hinge forward with a flat back, other leg reaches back.", dose: { beginner: "2 × 8 each leg", intermediate: "3 × 10 each leg", advanced: "3 × 12 each leg (hold a weight if easy)" } },
];

export const MOBILITY: RoutineItem[] = [
  { name: "Hip circles", amount: "10 each direction", description: "Hands on hips, draw big slow circles." },
  { name: "Cat-cow", amount: "10 slow reps", description: "On hands and knees, round then arch the back with your breath." },
  { name: "World's greatest stretch", amount: "5 each side", description: "Lunge, hand down inside the front foot, rotate the other arm up to the sky." },
];

export const STRENGTH_DURATION_MIN: Record<Level, number> = {
  beginner: 20,
  intermediate: 30,
  advanced: 35,
};

const HARD_TYPES: SessionType[] = ["Tempo", "Intervals", "Long", "Race"];

export function isHard(type: SessionType): boolean {
  return HARD_TYPES.includes(type);
}

export function isRun(type: SessionType): boolean {
  return !["Strength", "Rest"].includes(type);
}

export function warmupText(type: SessionType): string | undefined {
  if (!isRun(type)) return undefined;
  const base = "leg swings, high knees, butt kicks, walking lunges, ankle circles";
  if (type === "Tempo" || type === "Intervals" || type === "Race") {
    return `10 min dynamic warm-up (${base}, 4 × 80 m strides)`;
  }
  if (type === "Long") return `8 min dynamic warm-up (${base})`;
  return `5 min dynamic warm-up (${base})`;
}

export function cooldownText(type: SessionType): string | undefined {
  if (!isRun(type)) return undefined;
  const list = "calf, hamstring, quad, hip flexor, glutes, IT band, lower back";
  const min = type === "Long" || type === "Race" ? 10 : 8;
  return `${min} min stretching (${list} – 20 to 30 sec each)`;
}
