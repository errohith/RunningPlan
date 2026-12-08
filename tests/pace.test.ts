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

describe("trainingPaces", () => {
  it("applies the offsets from race pace", () => {
    const p = trainingPaces(300, "10k");
    expect(p.easy).toEqual({ fast: 360, slow: 390 });
    expect(p.long).toEqual({ fast: 345, slow: 375 });
    expect(p.recovery.slow).toBeGreaterThan(p.easy.slow);
  });
  it("uses half-marathon pace for tempo and 5K pace for intervals", () => {
    const p = trainingPaces(300, "10k");
    const half = riegel(3000, 10, 21.1) / 21.1;
    const five = riegel(3000, 10, 5) / 5;
    expect((p.tempo.fast + p.tempo.slow) / 2).toBeCloseTo(half, 6);
    expect((p.intervals.fast + p.intervals.slow) / 2).toBeCloseTo(five, 6);
    expect(p.intervals.fast).toBeLessThan(p.tempo.fast);
  });
  it("uses race pace itself for intervals in a 5K plan and tempo in a half plan", () => {
    expect((trainingPaces(300, "5k").intervals.fast + trainingPaces(300, "5k").intervals.slow) / 2).toBe(300);
    expect((trainingPaces(340, "half").tempo.fast + trainingPaces(340, "half").tempo.slow) / 2).toBe(340);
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
