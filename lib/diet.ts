import type { DayKind, DietType, Gender, GoalDistance } from "./types";

export type MealSlot = "earlyMorning" | "breakfast" | "midMorning" | "lunch" | "eveningSnack" | "dinner";

export const MEAL_SLOTS: MealSlot[] = ["earlyMorning", "breakfast", "midMorning", "lunch", "eveningSnack", "dinner"];

export const SLOT_LABEL: Record<DayKind, Record<MealSlot, string>> = {
  easy: {
    earlyMorning: "Early morning (pre-run)",
    breakfast: "Breakfast (post-run)",
    midMorning: "Mid-morning",
    lunch: "Lunch",
    eveningSnack: "Evening snack",
    dinner: "Dinner",
  },
  hard: {
    earlyMorning: "Early morning (pre-run)",
    breakfast: "Breakfast (post-run)",
    midMorning: "Mid-morning",
    lunch: "Lunch",
    eveningSnack: "Evening snack",
    dinner: "Dinner",
  },
  rest: {
    earlyMorning: "Early morning",
    breakfast: "Breakfast",
    midMorning: "Mid-morning",
    lunch: "Lunch",
    eveningSnack: "Evening snack",
    dinner: "Dinner",
  },
};

export const DIET_LABEL: Record<DietType, string> = {
  veg: "Vegetarian",
  egg: "Eggetarian",
  nonveg: "Non-vegetarian",
};

export const DAY_KIND_LABEL: Record<DayKind, string> = {
  easy: "Easy day",
  hard: "Hard or long-run day",
  rest: "Rest day",
};

export interface MealOption {
  text: string;
  /** Ingredients used to match foods to avoid. */
  tags: string[];
}

type SlotMenu = Record<MealSlot, MealOption[]>;

const o = (text: string, ...tags: string[]): MealOption => ({ text, tags });

const VEG: Record<DayKind, SlotMenu> = {
  easy: {
    earlyMorning: [o("1 banana", "banana"), o("3 dates and a few soaked raisins", "dates", "raisins")],
    breakfast: [
      o("3 idli + 1 bowl sambar + 1 cup curd", "rice", "urad", "dal", "curd", "dairy"),
      o("2 cups vegetable poha with peanuts + 1 cup curd", "rice", "peanut", "curd", "dairy"),
      o("2 cups vegetable upma + 1 glass buttermilk", "rava", "wheat", "gluten", "buttermilk", "dairy"),
    ],
    midMorning: [
      o("1 fruit (guava, apple or orange) + a handful of roasted chana", "chana"),
      o("1 cup sprouts salad with lemon", "sprouts", "moong"),
    ],
    lunch: [
      o("2 chapatis + 1 cup rice + 1 bowl dal + 1 bowl vegetable sabzi + salad", "wheat", "gluten", "rice", "dal"),
      o("1.5 cups rice + 1 bowl rajma or chole + 1 bowl curd + salad", "rice", "rajma", "chole", "curd", "dairy"),
    ],
    eveningSnack: [
      o("1 glass buttermilk + 1 cup roasted makhana", "buttermilk", "dairy", "makhana"),
      o("1 fruit + a small handful of almonds and walnuts", "nuts", "almond", "walnut"),
      o("1 cup sprouts chaat", "sprouts", "moong"),
    ],
    dinner: [
      o("2 chapatis + 1 bowl palak paneer + salad", "wheat", "gluten", "paneer", "dairy"),
      o("2 chapatis + 1 bowl dal + 1 bowl vegetables", "wheat", "gluten", "dal"),
      o("1 cup rice + 1 bowl dal + 1 bowl vegetables", "rice", "dal"),
    ],
  },
  hard: {
    earlyMorning: [
      o("1 banana + 1 slice bread with honey (for runs over 60 min)", "banana", "wheat", "gluten", "honey"),
      o("1 banana + 2 dates", "banana", "dates"),
      o("3 dates and a small handful of raisins", "dates", "raisins"),
    ],
    breakfast: [
      o("4 idli + 1 bowl sambar + 1 cup curd", "rice", "urad", "dal", "curd", "dairy"),
      o("2 dosa + 1 bowl sambar + 1 glass milk", "rice", "urad", "dal", "milk", "dairy"),
      o("2 cups vegetable poha + 1 banana", "rice", "banana"),
    ],
    midMorning: [
      o("1 glass banana smoothie made with curd", "banana", "curd", "dairy"),
      o("1 fruit + 1 cup sprouts", "sprouts", "moong"),
    ],
    lunch: [
      o("1.5 cups rice + 2 chapatis + 1 bowl dal + 1 bowl sabzi + 1 cup curd", "rice", "wheat", "gluten", "dal", "curd", "dairy"),
      o("1 plate vegetable pulao + 1 bowl rajma + 1 bowl raita", "rice", "rajma", "curd", "dairy"),
      o("2 cups rice + 1 bowl sambar + 1 bowl vegetables", "rice", "dal"),
    ],
    eveningSnack: [
      o("1 cup boiled sweet potato chaat", "sweet potato", "potato"),
      o("1 glass milk + 2 dates", "milk", "dairy", "dates"),
      o("1 banana + 1 cup roasted makhana", "banana", "makhana"),
    ],
    dinner: [
      o("3 chapatis + 1 bowl paneer curry + 1 bowl vegetables", "wheat", "gluten", "paneer", "dairy"),
      o("1.5 cups rice + 1 bowl dal + 1 bowl vegetables + 1 cup curd", "rice", "dal", "curd", "dairy"),
    ],
  },
  rest: {
    earlyMorning: [o("1 glass warm water + 5 soaked almonds", "nuts", "almond"), o("1 glass warm water + 1 fruit")],
    breakfast: [
      o("2 moong dal chillas + mint chutney + 1 cup curd", "moong", "dal", "curd", "dairy"),
      o("1 bowl vegetable oats upma", "oats", "gluten"),
      o("2 cups vegetable poha", "rice"),
    ],
    midMorning: [o("1 fruit"), o("1 cup sprouts salad", "sprouts", "moong")],
    lunch: [
      o("2 chapatis + 1 bowl dal + 1 bowl vegetables + salad + 1 cup curd", "wheat", "gluten", "dal", "curd", "dairy"),
      o("1 cup rice + 1 bowl sambar + 1 bowl vegetables", "rice", "dal"),
    ],
    eveningSnack: [o("1 cup roasted chana or makhana + green tea", "chana", "makhana"), o("1 glass buttermilk", "buttermilk", "dairy")],
    dinner: [
      o("2 chapatis + 1 bowl paneer with vegetables", "wheat", "gluten", "paneer", "dairy"),
      o("1 bowl moong dal khichdi + 1 bowl vegetables + 1 cup curd", "rice", "moong", "dal", "curd", "dairy"),
      o("1 cup rice + 1 bowl dal + 1 bowl vegetables", "rice", "dal"),
    ],
  },
};

type Overrides = Partial<Record<MealSlot, MealOption[]>>;

const EGG: Record<DayKind, Overrides> = {
  easy: {
    breakfast: [o("2 egg vegetable omelette + 2 chapatis", "egg", "wheat", "gluten")],
    eveningSnack: [o("2 boiled eggs + 1 fruit", "egg")],
    dinner: [o("2 chapatis + 1 bowl egg curry (2 eggs) + 1 bowl vegetables", "egg", "wheat", "gluten")],
  },
  hard: {
    breakfast: [o("2 boiled eggs + 3 idli + 1 bowl sambar", "egg", "rice", "urad", "dal")],
    dinner: [o("1.5 cups rice + 1 bowl egg curry (2 eggs) + 1 bowl dal", "egg", "rice", "dal")],
  },
  rest: {
    breakfast: [o("2 egg bhurji + 1 slice toast + 1 fruit", "egg", "wheat", "gluten")],
    dinner: [o("1 chapati + 2 boiled eggs + 1 bowl vegetable soup", "egg", "wheat", "gluten")],
  },
};

const NONVEG: Record<DayKind, Overrides> = {
  easy: {
    lunch: [o("1.5 cups rice + 1 bowl chicken curry + salad", "rice", "chicken", "meat")],
    dinner: [o("2 chapatis + 1 bowl chicken curry + 1 bowl vegetables", "chicken", "meat", "wheat", "gluten")],
  },
  hard: {
    lunch: [o("1.5 cups rice + 2 chapatis + 1 bowl fish curry + 1 bowl vegetables", "rice", "wheat", "gluten", "fish", "seafood")],
    dinner: [o("2 chapatis + 1 cup rice + 1 palm-size piece grilled chicken + 1 bowl dal", "wheat", "gluten", "rice", "chicken", "meat", "dal")],
  },
  rest: {
    lunch: [o("1 cup rice + 1 palm-size piece grilled fish + 1 bowl vegetables", "rice", "fish", "seafood")],
    dinner: [o("2 chapatis + 1 bowl chicken curry + salad", "wheat", "gluten", "chicken", "meat")],
  },
};

/** Words a runner may type, expanded to the tags they cover. */
const SYNONYMS: Record<string, string[]> = {
  dairy: ["dairy", "milk", "curd", "paneer", "buttermilk", "ghee"],
  lactose: ["dairy", "milk", "curd", "paneer", "buttermilk"],
  milk: ["milk", "dairy"],
  curd: ["curd"],
  yogurt: ["curd"],
  yoghurt: ["curd"],
  gluten: ["gluten", "wheat", "rava", "oats"],
  wheat: ["wheat", "rava"],
  nut: ["nuts", "almond", "walnut", "cashew", "peanut"],
  peanut: ["peanut"],
  groundnut: ["peanut"],
  egg: ["egg"],
  meat: ["meat", "chicken"],
  seafood: ["seafood", "fish"],
  fish: ["fish"],
  chicken: ["chicken"],
  lentil: ["dal", "moong", "urad"],
  pulse: ["dal", "moong", "urad", "rajma", "chole", "chana", "sprouts"],
  legume: ["dal", "moong", "urad", "rajma", "chole", "chana", "sprouts", "peanut"],
  soy: ["soy"],
};

function normaliseTerm(raw: string): string {
  let t = raw.trim().toLowerCase();
  if (t.endsWith("oes")) t = t.slice(0, -2);
  else if (t.endsWith("s") && !t.endsWith("ss") && t.length > 3) t = t.slice(0, -1);
  return t;
}

export function parseAvoidList(input: string | undefined): string[] {
  if (!input) return [];
  return input
    .split(/[,;\n]|\band\b/)
    .map(normaliseTerm)
    .filter((t) => t.length > 1);
}

export function isExcluded(option: MealOption, avoid: string[]): boolean {
  if (avoid.length === 0) return false;
  const text = option.text.toLowerCase();
  return avoid.some((term) => {
    const expanded = SYNONYMS[term] ?? [term];
    return expanded.some((t) => option.tags.some((tag) => tag === t || tag.includes(t)) || text.includes(t));
  });
}

export function menuFor(diet: DietType, kind: DayKind): SlotMenu {
  const base = VEG[kind];
  const layers: Overrides[] = diet === "veg" ? [] : diet === "egg" ? [EGG[kind]] : [NONVEG[kind], EGG[kind]];
  const out = {} as SlotMenu;
  for (const slot of MEAL_SLOTS) {
    const extra = layers.flatMap((l) => l[slot] ?? []);
    out[slot] = [...extra, ...base[slot]];
  }
  return out;
}

export interface MealChoice {
  slot: MealSlot;
  label: string;
  main?: string;
  alternatives: string[];
  /** True when every option in this slot contained a food to avoid. */
  needsSubstitute: boolean;
}

export function mealsFor(diet: DietType, kind: DayKind, avoidFoods?: string): MealChoice[] {
  const avoid = parseAvoidList(avoidFoods);
  const menu = menuFor(diet, kind);
  return MEAL_SLOTS.map((slot) => {
    const allowed = menu[slot].filter((opt) => !isExcluded(opt, avoid)).map((opt) => opt.text);
    return {
      slot,
      label: SLOT_LABEL[kind][slot],
      main: allowed[0],
      alternatives: allowed.slice(1),
      needsSubstitute: allowed.length === 0,
    };
  });
}

/** Mifflin-St Jeor BMR (kcal/day). For "other", the midpoint of the two constants is used. */
export function mifflinStJeor(params: { weightKg: number; heightCm: number; age: number; gender: Gender }): number {
  const { weightKg, heightCm, age, gender } = params;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const s = gender === "male" ? 5 : gender === "female" ? -161 : -78;
  return base + s;
}

export const ACTIVITY_FACTOR: Record<DayKind, number> = { rest: 1.4, easy: 1.6, hard: 1.8 };

export function estimatedCalories(params: { weightKg: number; heightCm: number; age: number; gender: Gender }, kind: DayKind): number {
  return Math.round((mifflinStJeor(params) * ACTIVITY_FACTOR[kind]) / 50) * 50;
}

export function hydrationGuidance(weightKg: number): string[] {
  const litres = Math.round(weightKg * 0.035 * 10) / 10;
  return [
    `Through the day: about ${litres} litres of water (around 35 ml per kg), more on hot days. Pale yellow urine is a good sign.`,
    "Before a run: 300 to 500 ml of water about 1.5 to 2 hours before.",
    "Runs over 60 to 75 minutes: sip 400 to 800 ml per hour and add electrolytes – ORS, nimbu paani with a pinch of salt and sugar, or coconut water.",
    "After a run: 500 ml of water or buttermilk, and more if you sweated a lot.",
  ];
}

export function raceWeekGuidance(goal: GoalDistance, weightKg?: number): { title: string; points: string[] } {
  if (goal === "half" || goal === "full") {
    const grams = weightKg ? ` For you that is about ${Math.round(weightKg * 0.8) * 10} to ${Math.round(weightKg * 1.2) * 10} g of carbohydrate a day.` : "";
    return {
      title: "Race-week carb loading",
      points: [
        `For the 36 to 48 hours before the race (the 2 days before), eat about 8 to 12 g of carbohydrate per kg of body weight per day (10 to 12 g is the full sports-nutrition guideline).${grams}${goal === "half" ? " If you expect to finish in under 90 minutes, normal meals are enough." : ""}`,
        "In practice: most of each plate is rice, idli, dosa, chapati or potatoes, plus carb snacks between meals (banana, dates, poha, sweet lassi, fruit juice). Roughly, 1 cup of cooked rice has about 45 g, a banana about 25 g and a chapati about 15 g.",
        "Keep portions of dal, paneer, eggs or chicken normal. You are adding carbs, not eating much more overall.",
        "The day before: cut down on high-fibre foods (raw salads, sprouts, rajma, chole) and fried or very spicy food.",
        "Eat only familiar foods. Race week is not the time to try anything new.",
        "Race morning, 2.5 to 3 hours before: about 1 to 2 g of carbohydrate per kg, for example 3 idli or 2 slices of toast with a banana and honey, and 1 glass of water.",
        "Skip any foods you listed to avoid and use your usual substitutes.",
      ],
    };
  }
  return {
    title: "Race-week eating",
    points: [
      "No carb loading is needed for a 5K or 10K. Eat your normal balanced meals.",
      "The evening before: a familiar, light dinner such as rice with dal or 2 chapatis with vegetables.",
      "Race morning, 2 to 3 hours before: a light breakfast such as 2 idli or 1 banana with toast, and a glass of water.",
      "Skip any foods you listed to avoid and use your usual substitutes.",
    ],
  };
}

export const DIET_SAFETY =
  "These are balanced, everyday meals. Do not skip meals or cut calories sharply while training. No supplements are needed beyond basic electrolytes on long runs.";
