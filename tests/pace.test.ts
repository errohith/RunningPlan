import { describe, expect, it } from "vitest";
import {
  allowedImprovement,
  defaultRacePace,
  formatPace,
  formatPaceRange,
  formatTime,
  paceFromTime,
  parsePace,
  parseTime,
  realismCheck,
  riegel,
  trainingPaces,
  vdotFromRace,
  vdotRaceTime,
} from "../lib/pace";

describe("parseTime", () => {
  it("parses hh:mm:ss and mm:ss", () => {
    expect(parseTime("1:45:00")).toBe(6300);
    expect(parseTime("25:30")).toBe(1530);
    expect(parseTime("03:59:59")).toBe(14399);
  });
  it("rejects bad input", () => {
    expect(parseTime("")).toBeUndefined();
    expect(parseTime("abc")).toBeUndefined();
    expect(parseTime("25:75")).toBeUndefined();
    expect(parseTime("1:75:00")).toBeUndefined();
    expect(parseTime("0:00")).toBeUndefined();
    expect(parseTime("90")).toBeUndefined();
  });
});

describe("parsePace / formatPace", () => {
  it("round-trips paces", () => {
    expect(parsePace("5:30")).toBe(330);
    expect(formatPace(330)).toBe("5:30");
    expect(formatPace(299.6)).toBe("5:00");
    expect(formatPace(65)).toBe("1:05");
    expect(parsePace("5:75")).toBeUndefined();
  });
  it("formats ranges fast to slow", () => {
    expect(formatPaceRange({ fast: 390, slow: 420 })).toBe("6:30 – 7:00");
  });
});

describe("formatTime", () => {
  it("formats with and without hours", () => {
    expect(formatTime(6300)).toBe("1:45:00");
    expect(formatTime(1530)).toBe("25:30");
  });
});

describe("paceFromTime", () => {
  it("is finish time divided by distance", () => {
    // 2:00:00 half marathon = 7200 / 21.1 = 341.2 s/km = 5:41
    expect(formatPace(paceFromTime(7200, 21.1))).toBe("5:41");
    // 25:00 5K = 5:00 /km
    expect(paceFromTime(1500, 5)).toBe(300);
  });
});

describe("riegel", () => {
  it("matches T2 = T1 × (D2/D1)^1.06", () => {
    const t = riegel(1500, 5, 10);
    expect(t).toBeCloseTo(1500 * Math.pow(2, 1.06), 6);
    expect(Math.round(t)).toBe(3127);
  });
  it("is identity for equal distances", () => {
    expect(riegel(3000, 10, 10)).toBe(3000);
  });
});

describe("VDOT (Daniels)", () => {
  it("matches published VDOT race equivalents", () => {
    // VDOT 50 = 5K 19:57 and marathon 3:10:49 in Daniels' tables
    expect(vdotFromRace(5, 19 * 60 + 57)).toBeCloseTo(50, 0);
    expect(Math.abs(vdotRaceTime(50, 42.195) - (3 * 3600 + 10 * 60 + 49))).toBeLessThan(60);
  });

  // Published training paces (Daniels' Running Formula tables) for a 4:00:00 and a 3:30:00 marathon
  const cases = [
    { marathonSec: 4 * 3600, e: [395, 425], t: 318, i: 293 },
    { marathonSec: 3.5 * 3600, e: [348, 375], t: 279, i: 257 },
  ];
  it.each(cases)("reproduces the tables for a $marathonSec s marathon", ({ marathonSec, e, t, i }) => {
    const p = trainingPaces(marathonSec / 42.2, "full");
    expect(Math.abs(p.easy.fast - e[0])).toBeLessThanOrEqual(8);
    expect(Math.abs(p.easy.slow - e[1])).toBeLessThanOrEqual(8);
    expect(Math.abs((p.tempo.fast + p.tempo.slow) / 2 - t)).toBeLessThanOrEqual(5);
    expect(Math.abs((p.intervals.fast + p.intervals.slow) / 2 - i)).toBeLessThanOrEqual(5);
  });

  it("orders paces: intervals < tempo < race (half/full) < easy < recovery", () => {
    const p = trainingPaces(341, "half");
    expect(p.intervals.fast).toBeLessThan(p.tempo.fast);
    expect(p.tempo.slow).toBeLessThan(p.race);
    expect(p.race).toBeLessThan(p.easy.fast);
    expect(p.easy.slow).toBeLessThanOrEqual(p.recovery.fast);
    expect(p.long).toEqual(p.easy);
  });

  it("gives the same training paces for equivalent performances at different distances", () => {
    const fromFive = trainingPaces((19 * 60 + 57) / 5, "5k");
    const fromFull = trainingPaces(vdotRaceTime(50, 42.2) / 42.2, "full");
    expect(Math.abs(fromFive.easy.fast - fromFull.easy.fast)).toBeLessThan(2);
    expect(Math.abs(fromFive.tempo.fast - fromFull.tempo.fast)).toBeLessThan(2);
  });
});

describe("defaultRacePace", () => {
  it("gets slower for longer distances and faster for higher levels", () => {
    expect(defaultRacePace("beginner", "full")).toBeGreaterThan(defaultRacePace("beginner", "5k"));
    expect(defaultRacePace("advanced", "10k")).toBeLessThan(defaultRacePace("intermediate", "10k"));
  });
});

describe("realismCheck", () => {
  it("is skipped without a recent race", () => {
    expect(realismCheck({ targetTimeSec: 3000, weeks: 12 }).status).toBe("skipped-no-race");
  });
  it("reports no target when only a race is given", () => {
    expect(realismCheck({ estimateSec: 3000, weeks: 12 }).status).toBe("no-target");
  });
  it("measures improvement on finish time and flags more than 10% for 12 weeks", () => {
    // 9% faster: fine
    expect(realismCheck({ estimateSec: 3000, targetTimeSec: 2730, weeks: 12 }).status).toBe("realistic");
    // 15% faster: flagged, with a suggested target 10% faster than the estimate
    const r = realismCheck({ estimateSec: 3000, targetTimeSec: 2550, weeks: 12 });
    expect(r.status).toBe("ambitious");
    expect(r.improvement).toBeCloseTo(0.15, 6);
    expect(r.suggestedTargetSec).toBe(2700);
  });
  it("allows less improvement in shorter plans", () => {
    expect(allowedImprovement(4)).toBeCloseTo(0.0333, 3);
    expect(allowedImprovement(20)).toBe(0.1);
    expect(realismCheck({ estimateSec: 3000, targetTimeSec: 2800, weeks: 4 }).status).toBe("ambitious");
  });
});
