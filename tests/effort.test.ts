import { describe, expect, it } from "vitest";
import { effortFor, hrProfile, tanakaMaxHr } from "../lib/effort";
import { generatePlan, intervalSpec, raceSplits, racePaceFinishKm } from "../lib/plan";
import type { RunnerInputs } from "../lib/types";

const TODAY = new Date(Date.UTC(2026, 11, 19));
const base: RunnerInputs = {
  name: "Ravi", age: 35, gender: "male", heightCm: 175, weightKg: 70,
  level: "intermediate", goal: "half", planWeeks: 16, runDays: 5, diet: "veg",
};

describe("heart-rate zones", () => {
  it("estimates max HR with Tanaka (208 − 0.7 × age)", () => {
    expect(tanakaMaxHr(35)).toBe(184);
    const p = hrProfile({ age: 35 });
    expect(p.maxHrEstimated).toBe(true);
    expect(p.method).toBe("percent-max");
    expect(p.zones[1]).toMatchObject({ zone: 2, low: 120, high: 144 }); // Daniels easy: 65–78% of 184
  });
  it("uses Karvonen with resting HR and the runner's own max", () => {
    const p = hrProfile({ age: 35, maxHr: 190, restingHr: 60 });
    expect(p.maxHrEstimated).toBe(false);
    expect(p.method).toBe("karvonen");
    // zone 2 (Daniels easy, 59–74% of reserve): 60 + 0.59×130 = 137, 60 + 0.74×130 = 156
    expect(p.zones[1]).toMatchObject({ low: 137, high: 156 });
    // threshold 84–88% of reserve
    expect(p.zones[3]).toMatchObject({ low: 169, high: 174 });
    expect(p.zones[4].high).toBe(190);
  });
  it("ignores implausible values", () => {
    expect(hrProfile({ age: 35, maxHr: 300 }).maxHr).toBe(184);
    expect(hrProfile({ age: 35, restingHr: 5 }).method).toBe("percent-max");
  });
  it("zones are contiguous and increasing", () => {
    const z = hrProfile({ age: 28, restingHr: 55 }).zones;
    for (let i = 1; i < z.length; i++) expect(z[i].low).toBe(z[i - 1].high);
  });
});

describe("effort targets", () => {
  it("orders effort from recovery to intervals", () => {
    expect(effortFor("Recovery", "10k")!.rpe[1]).toBeLessThan(effortFor("Easy", "10k")!.rpe[1]);
    expect(effortFor("Tempo", "10k")!.rpe[0]).toBeGreaterThan(effortFor("Long", "10k")!.rpe[1]);
    expect(effortFor("Intervals", "10k")!.zones[1]).toBe(5);
    expect(effortFor("Rest", "10k")).toBeUndefined();
  });
  it("races shorter distances harder", () => {
    expect(effortFor("Race", "5k")!.rpe[0]).toBeGreaterThan(effortFor("Race", "full")!.rpe[0]);
  });
});

describe("workout detail", () => {
  it("rotates interval rep lengths and keeps the jog proportional", () => {
    const a = intervalSpec("intermediate", 40, "10k", 1);
    const b = intervalSpec("intermediate", 40, "10k", 3);
    expect(a.repM).not.toBe(b.repM);
    expect(intervalSpec("beginner", 20, "5k", 1).jogM).toBe(200);
    expect(intervalSpec("advanced", 60, "full", 1).jogM).toBe(400);
  });
  it("adds race-pace finishes to later half/full long runs only with a pace basis", () => {
    const p = { goal: "full" as const, level: "intermediate" as const, long: 26, week: 10, buildWeeks: 13, conservative: false, hasPaceBasis: true };
    expect(racePaceFinishKm(p)).toBe(7);
    expect(racePaceFinishKm({ ...p, week: 2 })).toBe(0);
    expect(racePaceFinishKm({ ...p, hasPaceBasis: false })).toBe(0);
    expect(racePaceFinishKm({ ...p, level: "beginner" })).toBe(0);
    expect(racePaceFinishKm({ ...p, goal: "10k" })).toBe(0);
  });
  it("gives every day a purpose and steps, and run days effort and heart rate", () => {
    const r = generatePlan({ ...base, targetTime: "1:50:00" }, TODAY);
    const days = r.plan!.weeks.flatMap((w) => w.days);
    for (const d of days) {
      expect(d.purpose).toBeTruthy();
      expect(d.steps!.length).toBeGreaterThan(0);
      if (d.pace) {
        expect(d.rpe).toBeDefined();
        expect(d.hr!.low).toBeLessThan(d.hr!.high);
      }
    }
    expect(days.some((d) => d.type === "Long" && (d.workout?.racePaceKm ?? 0) > 0)).toBe(true);
    expect(r.plan!.weeks.every((w) => w.focus.length > 0)).toBe(true);
  });
  it("adds fueling advice to runs over 75 minutes", () => {
    const r = generatePlan({ ...base, goal: "full", level: "advanced", planWeeks: 20 }, TODAY);
    const longRuns = r.plan!.weeks.flatMap((w) => w.days).filter((d) => d.type === "Long" && d.durationMin > 80);
    expect(longRuns.length).toBeGreaterThan(0);
    for (const d of longRuns) expect(d.fueling).toMatch(/carbs per hour/);
  });
});

describe("race splits and equivalents", () => {
  it("gives even splits every 5 km plus halfway for a marathon", () => {
    const s = raceSplits(300, 42.2);
    expect(s.map((x) => x.km)).toEqual([5, 10, 15, 20, 21.1, 25, 30, 35, 40, 42.2]);
    expect(s.at(-1)!.timeSec).toBeCloseTo(12660, 6);
  });
  it("shows equivalent times only when a recent race is given", () => {
    expect(generatePlan(base, TODAY).plan!.equivalents).toBeUndefined();
    const eq = generatePlan({ ...base, recentRace: { distanceKm: 10, time: "50:00" } }, TODAY).plan!.equivalents!;
    expect(eq.find((e) => e.goal === "10k")!.timeSec).toBeCloseTo(3000, 6);
  });
});

import { QUOTES, quoteForDate } from "../lib/quotes";
import { decodeInputs, encodeInputs, whatsappUrl, workoutShareText } from "../lib/share";
import { todayInfo } from "../lib/today";

describe("daily quote", () => {
  it("is stable within a day and changes the next day", () => {
    expect(quoteForDate("2026-12-19")).toBe(quoteForDate("2026-12-19"));
    expect(quoteForDate("2026-12-19")).not.toBe(quoteForDate("2026-12-20"));
  });
  it("cycles through every quote before repeating", () => {
    const seen = new Set<string>();
    for (let i = 0; i < QUOTES.length; i++) {
      const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
      seen.add(quoteForDate(d));
    }
    expect(seen.size).toBe(QUOTES.length);
  });
});

describe("sharing", () => {
  it("round-trips plan inputs without health notes or foods to avoid", () => {
    const token = encodeInputs({ ...base, name: "Ravi Kumar ✓", injuries: "knee", avoidFoods: "peanuts" });
    const back = decodeInputs(token)!;
    expect(back.name).toBe("Ravi Kumar ✓");
    expect(back.injuries).toBeUndefined();
    expect(back.avoidFoods).toBeUndefined();
    expect(token).not.toMatch(/[+/=]/);
    expect(decodeInputs("not-a-plan")).toBeUndefined();
  });
  it("builds a WhatsApp link with the workout text", () => {
    const plan = generatePlan({ ...base, targetTime: "1:50:00" }, TODAY).plan!;
    const tempo = plan.weeks.flatMap((w) => w.days).find((d) => d.type === "Tempo")!;
    const text = workoutShareText(tempo, "https://example.com");
    expect(text).toContain("Tempo run");
    expect(text).toContain("bpm");
    expect(whatsappUrl(text)).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });
});

describe("today", () => {
  it("knows when the plan has not started, is running, or is over", () => {
    const plan = generatePlan(base, TODAY).plan!;
    expect(todayInfo(plan, "2026-12-19").status).toBe("before");
    const mid = todayInfo(plan, plan.weeks[2].days[3].date);
    expect(mid.status).toBe("during");
    expect(mid.week).toBe(3);
    expect(mid.today!.date).toBe(plan.weeks[2].days[3].date);
    expect(todayInfo(plan, "2028-01-01").status).toBe("after");
  });
});
