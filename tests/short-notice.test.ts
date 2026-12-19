import { describe, expect, it } from "vitest";
import { generatePlan } from "../lib/plan";
import { raceDayGuide } from "../lib/raceday";
import { isHard } from "../lib/routines";
import type { GoalDistance, Level, RunnerInputs } from "../lib/types";

const TODAY = new Date(Date.UTC(2026, 11, 19)); // Saturday
const iso = (days: number) => new Date(TODAY.getTime() + days * 86_400_000).toISOString().slice(0, 10);
const base: RunnerInputs = {
  name: "Rohith", age: 34, gender: "male", heightCm: 175, weightKg: 72,
  level: "intermediate", goal: "half", runDays: 4, diet: "egg",
};

describe("race in under two weeks", () => {
  it.each([0, 1, 2, 3, 5, 8, 13])("makes a short race-ready plan with the race %i days away", (d) => {
    const r = generatePlan({ ...base, raceDate: iso(d) }, TODAY);
    expect(r.plan).toBeDefined();
    expect(r.plan!.summary.shortNotice).toBe(true);
    const days = r.plan!.weeks.flatMap((w) => w.days);
    const race = days.filter((x) => x.type === "Race");
    expect(race).toHaveLength(1);
    expect(race[0].date).toBe(iso(d));
    // nothing scheduled before today
    for (const x of days.filter((x) => x.date < iso(0))) expect(x.type).toBe("Rest");
    // the day before the race is rest
    if (d >= 1) expect(days.find((x) => x.date === iso(d - 1))!.type).toBe("Rest");
    // no back-to-back hard days
    for (let i = 1; i < days.length; i++) expect(isHard(days[i].type) && isHard(days[i - 1].type)).toBe(false);
    expect(r.messages[0].title).toMatch(/Race day is/);
  });

  it("starts today, so today's workout is shown", () => {
    const p = generatePlan({ ...base, raceDate: iso(2) }, TODAY).plan!;
    const today = p.weeks.flatMap((w) => w.days).find((d) => d.date === iso(0))!;
    expect(today.beforeStart).toBeFalsy();
    expect(today.type).toBe("Easy");
  });

  it("keeps beginners and injured runners to easy running", () => {
    for (const extra of [{ level: "beginner" as Level }, { injuries: "shin pain" }]) {
      const p = generatePlan({ ...base, ...extra, raceDate: iso(12) }, TODAY).plan!;
      const types = p.weeks.flatMap((w) => w.days).map((d) => d.type);
      expect(types).not.toContain("Tempo");
      expect(types).not.toContain("Intervals");
    }
  });

  it("flags runners whose recent long run is far short of the race", () => {
    const r = generatePlan({ ...base, goal: "full", longestRunKm: 12, raceDate: iso(6) }, TODAY);
    expect(r.plan!.summary.underprepared).toBe(true);
    expect(r.messages[0].text).toMatch(/walk breaks/);
  });

  it("still blocks a marathon for under-18s", () => {
    expect(generatePlan({ ...base, age: 16, goal: "full", raceDate: iso(5) }, TODAY).plan).toBeUndefined();
  });

  it("does not use short-notice mode for a normal plan length", () => {
    expect(generatePlan({ ...base, planWeeks: 4 }, TODAY).plan!.summary.shortNotice).toBe(false);
  });
});

describe("race-day guide", () => {
  const guide = (goal: GoalDistance, extra: Partial<Parameters<typeof raceDayGuide>[0]> = {}) =>
    raceDayGuide({ goal, goalKm: 21.1, level: "intermediate", diet: "veg", racePaceSec: 330, hasPaceBasis: true, underprepared: false, ...extra });
  const text = (g: ReturnType<typeof raceDayGuide>) => g.flatMap((s) => s.points).join(" ");

  it("covers the day before, race morning, pacing, during, stopping and after", () => {
    expect(guide("half").map((s) => s.title)).toEqual([
      "The day before",
      "Food the day before",
      "Race morning",
      "Pacing and finishing",
      "Food and drink during the race",
      "When to slow down or stop",
      "After the finish",
    ]);
  });
  it("gives in-race fuel for half and full, not for 5K", () => {
    expect(text(guide("full"))).toMatch(/30 to 60 g of carbs per hour/);
    expect(text(guide("5k"))).toMatch(/don't need food/);
  });
  it("uses the diet and skips foods to avoid", () => {
    expect(text(guide("half", { diet: "egg" }))).toMatch(/egg/i);
    expect(text(guide("half", { diet: "veg" }))).not.toMatch(/\begg|chicken|fish/i);
    const noBanana = text(guide("half", { avoidFoods: "banana" }));
    expect(noBanana).not.toMatch(/banana/i);
  });
  it("suggests run-walk for underprepared runners", () => {
    expect(text(guide("full", { underprepared: true }))).toMatch(/run 8 minutes, walk 1 minute/);
  });
  it("goes by effort when there is no target or race result", () => {
    expect(text(guide("half", { hasPaceBasis: false }))).toMatch(/Go by effort/);
  });
});
