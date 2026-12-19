import { describe, expect, it } from "vitest";
import { countdown, groupSplits, hrOvershootRule, hrSegments, mentalCues, pacingPlan, recommendTargets } from "../lib/raceplan";
import { hrProfile } from "../lib/effort";
import { GOAL_KM } from "../lib/pace";
import type { GoalDistance } from "../lib/types";

const GOALS: GoalDistance[] = ["5k", "10k", "half", "full"];

describe("pacingPlan", () => {
  it.each(GOALS)("splits for %s add up to the target, start slower and finish faster", (goal) => {
    const km = GOAL_KM[goal];
    const target = km * 360;
    const splits = pacingPlan(km, target);
    expect(splits[splits.length - 1].cumulativeSec).toBeCloseTo(target, 3);
    expect(splits[splits.length - 1].km).toBe(km);
    const avg = target / km;
    expect(splits[0].paceSec).toBeGreaterThan(avg);
    expect(splits[splits.length - 1].paceSec).toBeLessThan(avg);
    // never more than 4% off the average pace
    for (const s of splits) expect(Math.abs(s.paceSec / avg - 1)).toBeLessThan(0.04);
    // second half no slower than first half (negative or even split)
    const half = splits.findIndex((s) => s.km >= km / 2);
    const first = splits[half].cumulativeSec;
    expect(target - first).toBeLessThanOrEqual(first + 1);
  });

  it("matches a coach's 10K plan for 1:08:30", () => {
    const rows = groupSplits(pacingPlan(10, 4110));
    expect(rows.map((r) => r.label)).toEqual(["km 1", "km 2–3", "km 4–8", "km 9", "km 10"]);
    const [km1, km23, km48, km9, km10] = rows.map((r) => r.paceSec);
    expect(km1).toBeGreaterThan(415); // about 7:03 (coach: 7:05)
    expect(km1).toBeLessThan(430);
    expect(km48).toBeGreaterThan(405); // about 6:51 (coach: 6:50–6:52)
    expect(km48).toBeLessThan(416);
    expect(km10).toBeLessThan(km9);
    expect(km9).toBeLessThan(km48);
    expect(km23).toBeLessThan(km1);
    expect(rows[rows.length - 1].cumulativeSec).toBeCloseTo(4110, 3);
  });

  it("handles the part km at the end of a half marathon", () => {
    const splits = pacingPlan(21.0975, 7200);
    const last = splits[splits.length - 1];
    expect(splits).toHaveLength(22);
    expect(last.lengthKm).toBeCloseTo(0.1, 5);
  });
});

describe("recommendTargets", () => {
  it("is high confidence from a close distance and predicts the VDOT time", () => {
    const r = recommendTargets({ goal: "10k", recentRace: { distanceKm: 5, timeSec: 32 * 60 }, underprepared: false })!;
    expect(r.confidence.level).toBe("high");
    const [stretch, realistic, tough] = r.options;
    expect(stretch.timeSec).toBeLessThan(realistic.timeSec);
    expect(tough.timeSec).toBeGreaterThan(realistic.timeSec);
    // 5K 32:00 ≈ 10K 66:20 on Daniels tables
    expect(realistic.timeSec).toBeGreaterThan(65 * 60);
    expect(realistic.timeSec).toBeLessThan(68 * 60);
  });

  it("lowers confidence for long jumps in distance and flags ambitious targets", () => {
    const r = recommendTargets({ goal: "full", recentRace: { distanceKm: 5, timeSec: 25 * 60 }, userTargetSec: 3 * 3600, underprepared: false })!;
    expect(r.confidence.level).toBe("low");
    expect(r.summary).toMatch(/ambitious/);
  });

  it("is slower and more careful when underprepared", () => {
    const a = recommendTargets({ goal: "half", recentRace: { distanceKm: 10, timeSec: 3000 }, underprepared: false })!;
    const b = recommendTargets({ goal: "half", recentRace: { distanceKm: 10, timeSec: 3000 }, underprepared: true })!;
    expect(b.options[1].timeSec).toBeGreaterThan(a.options[1].timeSec);
    expect(b.confidence.level).toBe("medium");
  });

  it("falls back to the runner's target, or nothing", () => {
    expect(recommendTargets({ goal: "10k", userTargetSec: 3600, underprepared: false })?.confidence.level).toBe("low");
    expect(recommendTargets({ goal: "10k", underprepared: false })).toBeUndefined();
  });
});

describe("race-day coaching", () => {
  const hr = hrProfile({ age: 35 });
  it.each(GOALS)("heart-rate sections for %s cover the whole race in order", (goal) => {
    const segs = hrSegments(goal, hr);
    expect(segs[0].fromKm).toBe(0);
    expect(segs[segs.length - 1].toKm).toBeCloseTo(GOAL_KM[goal], 5);
    for (let i = 1; i < segs.length; i++) expect(segs[i].fromKm).toBe(segs[i - 1].toKm);
    for (const s of segs) {
      expect(s.breathing.length).toBeGreaterThan(10);
      expect(s.hr).not.toMatch(/NaN|undefined/);
    }
    expect(hrOvershootRule(goal, hr)).toMatch(/slow down/);
    expect(mentalCues(goal).length).toBeGreaterThanOrEqual(5);
    expect(countdown(goal).map((d) => d.day)).toEqual(["3 days before", "2 days before", "1 day before", "Race morning"]);
  });

  it("includes the km 7 cue for a 10K", () => {
    expect(mentalCues("10k").join(" ")).toMatch(/km 7.*only a 3 km run/);
  });
});
