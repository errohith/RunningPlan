import { isExcluded, parseAvoidList, type MealOption } from "./diet";
import { formatPace, formatTime } from "./pace";
import type { DietType, GoalDistance, Level } from "./types";

export interface GuideSection {
  title: string;
  points: string[];
}

const o = (text: string, ...tags: string[]): MealOption => ({ text, tags });

type FoodSlot = "dayBeforeLunch" | "dayBeforeDinner" | "raceMorning" | "beforeStart" | "after";

/** Ordered options per diet. Eggetarian and non-veg options come first for those diets, veg options always follow. */
const FOOD: Record<FoodSlot, { veg: MealOption[]; egg?: MealOption[]; nonveg?: MealOption[] }> = {
  dayBeforeLunch: {
    veg: [
      o("Your main meal: 2 cups rice + 1 bowl dal + 1 bowl potato or other cooked vegetable + 1 cup curd", "rice", "dal", "potato", "curd", "dairy"),
      o("Your main meal: 2 cups vegetable pulao + 1 bowl dal + 1 cup raita", "rice", "dal", "curd", "dairy"),
      o("Your main meal: 3 chapatis + 1 cup rice + 1 bowl dal + cooked vegetables", "wheat", "gluten", "rice", "dal"),
    ],
    nonveg: [o("Your main meal: 2 cups rice + 1 bowl mild chicken curry (not oily) + 1 bowl dal", "rice", "chicken", "meat", "dal")],
  },
  dayBeforeDinner: {
    veg: [
      o("Light and early (by 7 to 8 PM): 3 to 4 idli + 1 bowl sambar", "rice", "urad", "dal"),
      o("Light and early (by 7 to 8 PM): 1.5 cups curd rice + 1 banana", "rice", "curd", "dairy", "banana"),
      o("Light and early (by 7 to 8 PM): 2 chapatis + 1 bowl potato sabzi", "wheat", "gluten", "potato"),
      o("Light and early (by 7 to 8 PM): 1 bowl moong dal khichdi", "rice", "moong", "dal"),
    ],
    egg: [o("Light and early (by 7 to 8 PM): 1.5 cups rice + 1 bowl mild egg curry (1 to 2 eggs)", "rice", "egg")],
    nonveg: [o("Light and early (by 7 to 8 PM): 1.5 cups rice + a small piece of steamed or grilled fish + 1 bowl dal", "rice", "fish", "seafood", "dal")],
  },
  raceMorning: {
    veg: [
      o("2 to 3 idli + 1 banana + 300 to 500 ml water", "rice", "urad", "banana"),
      o("2 slices toast with honey or jam + 1 banana + 300 to 500 ml water", "wheat", "gluten", "honey", "banana"),
      o("1 cup poha (light on oil and peanuts) + 300 to 500 ml water", "rice", "peanut"),
      o("1 cup vegetable upma + 300 to 500 ml water", "rava", "wheat", "gluten"),
    ],
    egg: [o("2 slices toast + 1 boiled egg + 1 banana + 300 to 500 ml water", "wheat", "gluten", "egg", "banana")],
  },
  beforeStart: {
    veg: [
      o("Half a banana and a few sips of water", "banana"),
      o("2 to 3 dates and a few sips of water", "dates"),
      o("A small handful of raisins and a few sips of water", "raisins"),
    ],
  },
  after: {
    veg: [
      o("Within 30 minutes: 1 glass buttermilk or sweet lassi + 1 banana", "buttermilk", "curd", "dairy", "banana"),
      o("Within 30 minutes: 1 glass milk + 2 to 3 dates", "milk", "dairy", "dates"),
      o("Within 30 minutes: tender coconut water + 1 banana", "coconut", "banana"),
      o("Within 30 minutes: ORS or nimbu paani + a small handful of raisins", "raisins"),
    ],
  },
};

const AFTER_MEAL: Record<DietType, MealOption[]> = {
  veg: [
    o("Within 2 hours: 2 cups rice + 1 bowl dal + paneer or rajma + 1 cup curd", "rice", "dal", "paneer", "rajma", "curd", "dairy"),
    o("Within 2 hours: 2 cups rice + 1 bowl dal + rajma or chole", "rice", "dal", "rajma", "chole"),
  ],
  egg: [o("Within 2 hours: 2 cups rice + egg curry (2 eggs) + 1 bowl dal", "rice", "egg", "dal")],
  nonveg: [o("Within 2 hours: 2 cups rice + chicken or fish curry + 1 bowl dal", "rice", "chicken", "meat", "fish", "seafood", "dal")],
};

function pick(slot: FoodSlot, diet: DietType, avoid: string[], count = 2): string[] {
  const f = FOOD[slot];
  const layers = diet === "nonveg" ? [f.nonveg ?? [], f.egg ?? []] : diet === "egg" ? [f.egg ?? []] : [];
  const all = [...layers.flat(), ...f.veg];
  const ok = all.filter((x) => !isExcluded(x, avoid)).map((x) => x.text);
  return ok.length ? ok.slice(0, count) : ["Choose a familiar, easy-to-digest carbohydrate food you tolerate."];
}

const CARB_FOODS: MealOption[] = [o("rice", "rice"), o("idli", "rice", "urad"), o("chapati", "wheat", "gluten"), o("potatoes", "potato"), o("bananas", "banana")];

function carbFoods(avoid: string[]): string {
  const ok = CARB_FOODS.filter((x) => !isExcluded(x, avoid)).map((x) => x.text);
  return ok.length ? ok.join(", ") : "carbohydrate foods you tolerate";
}

const RACE_FUEL: MealOption[] = [o("2 to 3 dates", "dates"), o("half a banana", "banana"), o("a small piece of chikki", "jaggery", "peanut", "nuts"), o("a small handful of raisins", "raisins")];

function raceFuel(avoid: string[], count = 3): string {
  const ok = RACE_FUEL.filter((x) => !isExcluded(x, avoid)).map((x) => x.text).slice(0, count);
  if (ok.length === 0) return "an easy-to-digest carbohydrate snack you have tested in training";
  return ok.length === 1 ? ok[0] : `${ok.slice(0, -1).join(", ")} or ${ok[ok.length - 1]}`;
}

function afterMeal(diet: DietType, avoid: string[]): string {
  const opts = [...(diet === "nonveg" ? [...AFTER_MEAL.nonveg, ...AFTER_MEAL.egg] : diet === "egg" ? AFTER_MEAL.egg : []), ...AFTER_MEAL.veg];
  return opts.find((x) => !isExcluded(x, avoid))?.text ?? "Within 2 hours: a normal balanced meal with carbohydrates and protein that you tolerate.";
}

export function walkRunAdvice(goal: GoalDistance): string {
  return goal === "full"
    ? "Run-walk from the start: run 8 minutes, walk 1 minute. It feels slow early, but most people finish faster and in better shape this way."
    : goal === "half"
      ? "Run-walk if you need it: run 9 minutes, walk 1 minute, from the start rather than only when you are tired."
      : "If you need to, walk for 30 to 60 seconds at each water station and then run again.";
}

export function raceDayGuide(params: {
  goal: GoalDistance;
  goalKm: number;
  level: Level;
  diet: DietType;
  avoidFoods?: string;
  racePaceSec: number;
  hasPaceBasis: boolean;
  underprepared: boolean;
  weightKg?: number;
}): GuideSection[] {
  const { goal, goalKm, diet, racePaceSec, hasPaceBasis, underprepared } = params;
  const avoid = parseAvoidList(params.avoidFoods);
  const longRace = goal === "half" || goal === "full";
  const finish = formatTime(racePaceSec * goalKm);

  const pacing: string[] = hasPaceBasis
    ? [
        `Goal pace ${formatPace(racePaceSec)} min/km, about ${finish} at the finish.`,
        "Run the first 1 to 2 km 5 to 10 sec/km slower than goal pace. Everyone starts too fast, so let them go.",
        longRace ? "Settle into goal pace until about 5 km from the end. Speed up only if you feel strong." : "Hold an even effort through the middle and push in the last kilometre.",
      ]
    : [
        "Go by effort, not pace. Start at your easy, conversational effort.",
        longRace ? "If you still feel good after halfway, pick up the pace a little. Finishing strong beats fading." : "If you feel good after halfway, pick up the pace gradually.",
      ];
  if (underprepared || params.level === "beginner") pacing.push(walkRunAdvice(goal));
  pacing.push("Running up hills, keep the effort the same and let the pace drop. Use the downhills to relax.");

  const during: string[] =
    goal === "5k"
      ? ["You don't need food during a 5K. A few sips of water is enough if it is hot."]
      : goal === "10k"
        ? ["You don't need food during a 10K. Drink a few sips at water stations, more if it is hot.", `If you expect to take over 70 minutes, take ${raceFuel(avoid, 1)} at about 5 km.`]
        : [
            `From about 40 to 45 minutes in, eat 30 to 60 g of carbs per hour: ${raceFuel(avoid)} every 30 to 40 minutes. Carry them in a small pouch or pocket.`,
            ...(goal === "full"
              ? ["If you will be out for more than 2.5 hours and have practised it in training, you can go up to about 90 g per hour (for example, add a sports drink at aid stations). Don't try this for the first time on race day."]
              : []),
            "Drink to thirst, about 400 to 800 ml per hour in total: 150 to 250 ml at each water station. Alternate water with electrolytes (ORS or the drink given at the station). Don't gulp a lot at once, and don't over-drink.",
            "Only eat and drink things you have tried on your long runs. Race day is not the time to try new food.",
          ];

  return [
    {
      title: "The day before",
      points: [
        "Rest, or a 10 to 15 minute very easy jog with 3 relaxed strides. Stay off your feet in the afternoon.",
        "Collect your bib and lay out everything: shoes and clothes you have already run in (nothing new), bib with pins, watch charged, energy food, cap and sunscreen.",
        "Drink water through the day so your urine is pale yellow. You don't need to over-drink.",
        "Sleep early. A poor night before the race is normal. The sleep from 2 nights before matters more.",
      ],
    },
    {
      title: "Food the day before",
      points: [
        ...pick("dayBeforeLunch", diet, avoid, 1),
        ...pick("dayBeforeDinner", diet, avoid, 2),
        longRace
          ? `For the 2 days before, make carbohydrates the main part of each meal (${carbFoods(avoid)}), about 8 to 12 g per kg of body weight per day (10 to 12 g is the full sports-nutrition guideline)${params.weightKg ? `, which is about ${Math.round(params.weightKg * 0.8) * 10} to ${Math.round(params.weightKg * 1.2) * 10} g for you` : ""}. Keep protein normal.`
          : "Normal balanced meals are enough for a 5K or 10K. No special carb loading is needed.",
        "Avoid: very spicy, oily or fried food, large salads, rajma, chole and sprouts (too much fibre), alcohol, and anything new.",
      ],
    },
    {
      title: "Race morning",
      points: [
        "Wake up about 3 hours before the start.",
        `Breakfast 2.5 to 3 hours before, about 1 to 2 g of carbohydrate per kg${params.weightKg ? ` (${Math.round(params.weightKg)} to ${Math.round(params.weightKg * 2)} g for you)` : ""}: ${pick("raceMorning", diet, avoid, 1)[0]}`,
        `Other options: ${pick("raceMorning", diet, avoid, 3).slice(1).join("; or ") || "keep to what you usually eat before long runs"}.`,
        "Have tea or coffee only if you usually do before running.",
        "Use the toilet at home, and once more at the venue. Queues get long.",
        "Arrive 45 to 60 minutes early.",
        longRace
          ? "Warm up with 5 to 10 minutes of walking and very easy jogging plus a few leg swings. Save your energy."
          : "Warm up with 10 minutes of easy jogging, drills and 4 strides, finishing about 10 minutes before the start.",
        `15 to 30 minutes before the start: ${pick("beforeStart", diet, avoid, 1)[0]}.`,
      ],
    },
    { title: "Pacing and finishing", points: pacing },
    {
      title: "Food and drink during the race",
      points: during,
    },
    {
      title: "When to slow down or stop",
      points: [
        "Slow down or walk if you can't speak a short sentence, feel a side stitch, or start to cramp. Walking is not failing.",
        "Stop and ask the medical team for help if you have chest pain or tightness, feel dizzy, faint or confused, have trouble breathing, or feel cold and have goosebumps in the heat.",
        "Sharp pain that changes how you run (not just tired legs) means stop. Finishing another day is better than a long injury.",
      ],
    },
    {
      title: "After the finish",
      points: [
        "Keep walking for 10 minutes. Don't sit down straight away.",
        ...pick("after", diet, avoid, 2),
        afterMeal(diet, avoid),
        "Rehydrate over the day with water, ORS, coconut water or buttermilk.",
        longRace
          ? "Take 2 to 3 days completely off running, then a week of short easy runs. A common guide: about 1 easy day for every mile (1.6 km) you raced before any hard session."
          : "Take 1 to 2 easy days or rest days before training again.",
      ],
    },
  ];
}
