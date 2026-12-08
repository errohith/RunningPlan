import { describe, expect, it } from "vitest";
import { estimatedCalories, mealsFor, menuFor, mifflinStJeor, parseAvoidList, raceWeekGuidance } from "../lib/diet";

describe("menus", () => {
  it("has six meals a day for every diet and day type", () => {
    for (const diet of ["veg", "egg", "nonveg"] as const)
      for (const kind of ["easy", "hard", "rest"] as const) {
        const meals = mealsFor(diet, kind);
        expect(meals).toHaveLength(6);
        expect(meals.every((m) => m.main)).toBe(true);
      }
  });
  it("keeps vegetarian menus free of eggs, chicken and fish", () => {
    for (const kind of ["easy", "hard", "rest"] as const) {
      const all = Object.values(menuFor("veg", kind)).flat();
      expect(all.some((o) => /egg|chicken|fish/i.test(o.text))).toBe(false);
    }
  });
  it("keeps eggetarian menus free of chicken and fish", () => {
    const all = (["easy", "hard", "rest"] as const).flatMap((k) => Object.values(menuFor("egg", k)).flat());
    expect(all.some((o) => /chicken|fish/i.test(o.text))).toBe(false);
    expect(all.some((o) => /egg/i.test(o.text))).toBe(true);
  });
});

describe("foods to avoid", () => {
  it("parses a free-text list", () => {
    expect(parseAvoidList("Peanuts, dairy and eggs")).toEqual(["peanut", "dairy", "egg"]);
    expect(parseAvoidList("potatoes; legumes")).toEqual(["potato", "legume"]);
  });
  it("removes every option with an avoided food", () => {
    const meals = mealsFor("nonveg", "easy", "dairy, peanuts, chicken");
    const shown = meals.flatMap((m) => [m.main, ...m.alternatives]).filter(Boolean).join(" | ").toLowerCase();
    for (const word of ["curd", "paneer", "buttermilk", "milk", "peanut", "chicken"]) expect(shown).not.toContain(word);
  });
  it("asks for a substitute when nothing in a slot is left", () => {
    const meals = mealsFor("veg", "easy", "banana, dates");
    expect(meals[0].needsSubstitute).toBe(true);
  });
  it("treats gluten as wheat, rava and oats", () => {
    const shown = mealsFor("veg", "rest", "gluten").flatMap((m) => [m.main, ...m.alternatives]).join(" ").toLowerCase();
    expect(shown).not.toMatch(/chapati|upma|oats|toast|bread/);
  });
});

describe("calories (Mifflin-St Jeor)", () => {
  it("matches the standard formula", () => {
    // 10×70 + 6.25×175 − 5×30 + 5 = 1648.75
    expect(mifflinStJeor({ weightKg: 70, heightCm: 175, age: 30, gender: "male" })).toBeCloseTo(1648.75, 6);
    // 10×58 + 6.25×162 − 5×32 − 161 = 1271.5
    expect(mifflinStJeor({ weightKg: 58, heightCm: 162, age: 32, gender: "female" })).toBeCloseTo(1271.5, 6);
  });
  it("is higher on hard days than rest days", () => {
    const p = { weightKg: 70, heightCm: 175, age: 30, gender: "male" as const };
    expect(estimatedCalories(p, "hard")).toBeGreaterThan(estimatedCalories(p, "rest"));
  });
});

describe("race week", () => {
  it("includes carb loading only for half and full marathon", () => {
    expect(raceWeekGuidance("full").title).toMatch(/carb loading/i);
    expect(raceWeekGuidance("half").title).toMatch(/carb loading/i);
    expect(raceWeekGuidance("10k").title).not.toMatch(/carb loading/i);
  });
});
