import { describe, expect, it } from "vitest";
import { MIN_WEEKS_FOR_GOAL, buildVolumes, generatePlan, layoutWeek } from "../lib/plan";
import { isHard, isRun } from "../lib/routines";
import { trainingPaces } from "../lib/pace";
import type { DayIndex, GoalDistance, Level, Plan, RunnerInputs } from "../lib/types";

const TODAY = new Date(Date.UTC(2026, 11, 8)); // Tuesday 8 Dec 2026

function base(overrides: Partial<RunnerInputs> = {}): RunnerInputs {
  return {
    name: "Asha",
    age: 32,
    gender: "female",
    heightCm: 162,
    weightKg: 58,
    level: "intermediate",
    goal: "half",
    planWeeks: 12,
    runDays: 4,
    diet: "veg",
    ...overrides,
  };
}

function mustPlan(inputs: RunnerInputs): Plan {
  const r = generatePlan(inputs, TODAY);
  if (!r.plan) throw new Error(JSON.stringify(r.messages));
  return r.plan;
}

const allDays = (p: Plan) => p.weeks.flatMap((w) => w.days);

describe("plan dates", () => {
  it("starts on the next Monday and ends with race day", () => {
    const p = mustPlan(base());
    expect(p.summary.startDate).toBe("2026-12-14");
    expect(p.weeks).toHaveLength(12);
    const last = allDays(p).find((d) => d.type === "Race")!;
    expect(last.date).toBe(p.summary.raceDate);
    expect(last.distanceKm).toBe(21.1);
  });
  it("counts weeks to a race date", () => {
    const p = mustPlan(base({ planWeeks: undefined, raceDate: "2027-03-07" }));
    expect(p.weeks).toHaveLength(12);
    expect(allDays(p).find((d) => d.type === "Race")!.date).toBe("2027-03-07");
  });
  it("caps very long plans at 20 weeks and says so", () => {
    const r = generatePlan(base({ planWeeks: undefined, raceDate: "2027-12-05" }), TODAY);
    expect(r.plan!.weeks).toHaveLength(20);
    expect(r.messages.some((m) => m.title === "Plan starts later")).toBe(true);
  });
});

const combos: { goal: GoalDistance; level: Level; runDays: number; weeks: 4 | 8 | 12 | 16 | 20 }[] = [];
for (const goal of ["5k", "10k", "half", "full"] as GoalDistance[])
  for (const level of ["beginner", "intermediate", "advanced"] as Level[])
    for (const runDays of [3, 4, 5, 6])
      for (const weeks of [4, 8, 12, 16, 20] as const) combos.push({ goal, level, runDays, weeks });

describe("safety rules hold for every combination", () => {
  it.each(combos)("$goal $level $runDays days $weeks weeks", ({ goal, level, runDays, weeks }) => {
    const p = mustPlan(base({ goal, level, runDays, planWeeks: weeks }));
    const days = allDays(p);

    for (const w of p.weeks) {
      // at least one full rest day per week
      expect(w.days.some((d) => d.type === "Rest")).toBe(true);
      // run days per week never exceed what the runner has
      expect(w.days.filter((d) => isRun(d.type)).length).toBeLessThanOrEqual(runDays);
      // strength is never on a hard day
      expect(w.days.some((d) => d.strengthAfterRun && isHard(d.type))).toBe(false);
    }

    // no hard sessions on back-to-back days, including across weeks
    for (let i = 1; i < days.length; i++) {
      expect(isHard(days[i].type) && isHard(days[i - 1].type)).toBe(false);
    }

    // weekly distance: never more than +10% over the last full (non-lighter) week
    let lastFull = p.weeks[0].totalKm;
    for (const w of p.weeks.slice(1)) {
      if (w.phase === "build") {
        expect(w.totalKm).toBeLessThanOrEqual(Math.round(lastFull * 1.1 * 2) / 2 + 0.5);
        lastFull = w.totalKm;
      }
    }

    // every 4th week in the build is lighter
    for (const w of p.weeks) {
      if (w.week % 4 === 0 && w.phase !== "taper" && w.phase !== "race") expect(w.phase).toBe("lighter");
    }

    // last week is race week with the race on race day
    expect(p.weeks.at(-1)!.phase).toBe("race");
    expect(days.filter((d) => d.type === "Race")).toHaveLength(1);
  });
});

describe("weekly volume", () => {
  it("increases by at most 10% and drops 25% every 4th week", () => {
    const v = buildVolumes({ buildWeeks: 10, startKm: 20, peakKm: 60, conservative: false });
    expect(v[1].volume).toBeCloseTo(22, 6);
    expect(v[3].phase).toBe("lighter");
    expect(v[3].volume).toBeCloseTo(v[2].volume * 0.75, 6);
    expect(v[4].volume).toBeCloseTo(v[2].volume * 1.1, 6);
  });
  it("never exceeds the peak", () => {
    const v = buildVolumes({ buildWeeks: 16, startKm: 30, peakKm: 40, conservative: false });
    expect(Math.max(...v.map((x) => x.volume))).toBeLessThanOrEqual(40);
  });
  it("lighter weeks are 20–30% less than the build week before", () => {
    const p = mustPlan(base({ planWeeks: 16 }));
    for (const w of p.weeks.filter((x) => x.phase === "lighter")) {
      const prev = p.weeks[w.week - 2];
      const drop = 1 - w.totalKm / prev.totalKm;
      expect(drop).toBeGreaterThanOrEqual(0.15);
      expect(drop).toBeLessThanOrEqual(0.35);
    }
  });
  it("tapers: 1 week for 5K/10K, 3 weeks for a marathon", () => {
    expect(mustPlan(base({ goal: "10k" })).weeks.filter((w) => w.phase === "taper" || w.phase === "race")).toHaveLength(1);
    const full = mustPlan(base({ goal: "full", planWeeks: 16 }));
    expect(full.weeks.filter((w) => w.phase === "taper" || w.phase === "race")).toHaveLength(3);
  });
});

describe("layoutWeek", () => {
  it("puts strength on non-run days with 3 run days", () => {
    const l = layoutWeek({ runDays: 3, longDay: 6, qualityCount: 1, strengthCount: 2, level: "intermediate" });
    expect(l.strengthOnlyDays).toHaveLength(2);
    expect(l.strengthAfterRunDays).toHaveLength(0);
    for (const d of l.strengthOnlyDays) expect(l.runDays.includes(d)).toBe(false);
  });
  it("puts strength after an easy run when non-run days run out", () => {
    const l = layoutWeek({ runDays: 6, longDay: 6, qualityCount: 2, strengthCount: 2, level: "advanced" });
    expect(l.strengthAfterRunDays.length).toBe(2);
    for (const d of l.strengthAfterRunDays) {
      expect(l.qualityDays.includes(d)).toBe(false);
      expect(d).not.toBe(l.longDay);
    }
  });
  it("respects the preferred long-run day", () => {
    const p = mustPlan(base({ longRunDay: 5 as DayIndex }));
    expect(p.weeks[1].days[5].type).toBe("Long");
  });
});

describe("safety messages", () => {
  it("blocks a marathon plan under 18", () => {
    const r = generatePlan(base({ age: 16, goal: "full" }), TODAY);
    expect(r.plan).toBeUndefined();
    expect(r.messages.some((m) => m.level === "blocker")).toBe(true);
  });
  it("warns under 18 for shorter distances but still makes a plan", () => {
    const r = generatePlan(base({ age: 16, goal: "10k" }), TODAY);
    expect(r.plan).toBeDefined();
    expect(r.messages.some((m) => m.title === "Under 18")).toBe(true);
  });
  it("keeps it conservative with an injury: clearance message and no speed work", () => {
    const r = generatePlan(base({ injuries: "knee pain last month" }), TODAY);
    expect(r.messages.some((m) => m.title === "Get medical clearance first")).toBe(true);
    const types = allDays(r.plan!).map((d) => d.type);
    expect(types).not.toContain("Tempo");
    expect(types).not.toContain("Intervals");
  });
  it("flags a race date that is too soon and suggests a shorter distance", () => {
    expect(MIN_WEEKS_FOR_GOAL.full.beginner).toBeGreaterThanOrEqual(12);
    const r = generatePlan(base({ level: "beginner", goal: "full", planWeeks: 8 }), TODAY);
    const msg = r.messages.find((m) => m.title === "Race date is soon for this distance")!;
    expect(msg).toBeDefined();
    expect(msg.text).toContain("10K");
    expect(r.plan).toBeDefined();
  });
  it("blocks a race in the past", () => {
    const r = generatePlan(base({ planWeeks: undefined, raceDate: "2026-11-01" }), TODAY);
    expect(r.plan).toBeUndefined();
  });
});

describe("paces and targets", () => {
  it("uses the target pace when given", () => {
    const p = mustPlan(base({ targetTime: "2:00:00" }));
    expect(p.summary.paceSource).toBe("target");
    expect(Math.round(p.summary.targetPaceSec!)).toBe(341);
    expect(p.paces.race).toBeCloseTo(7200 / 21.1, 6);
    expect(p.paces.easy).toEqual(trainingPaces(7200 / 21.1, "half").easy);
  });
  it("accepts a target pace instead of a time", () => {
    const p = mustPlan(base({ goal: "10k", targetPace: "5:00" }));
    expect(p.summary.targetTimeSec).toBe(3000);
  });
  it("falls back to the recent race estimate, then to level defaults", () => {
    const withRace = mustPlan(base({ recentRace: { distanceKm: 10, time: "55:00" } }));
    expect(withRace.summary.paceSource).toBe("recent-race");
    expect(withRace.summary.realism.status).toBe("no-target");
    const none = generatePlan(base(), TODAY);
    expect(none.plan!.summary.paceSource).toBe("level-default");
    expect(none.plan!.summary.realism.status).toBe("skipped-no-race");
  });
  it("lets the runner switch to the suggested target", () => {
    const inputs = base({ targetTime: "1:30:00", recentRace: { distanceKm: 10, time: "55:00" } });
    const mine = mustPlan(inputs);
    expect(mine.summary.realism.status).toBe("ambitious");
    expect(mine.summary.paceSource).toBe("target");
    const suggested = mustPlan({ ...inputs, useSuggestedTarget: true });
    expect(suggested.summary.paceSource).toBe("suggested-target");
    expect(suggested.paces.race).toBeGreaterThan(mine.paces.race);
  });
});
