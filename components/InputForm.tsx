"use client";

import { useState } from "react";
import { DAY_NAMES } from "@/lib/dates";
import { GOAL_LABEL, parsePace, parseTime } from "@/lib/pace";
import type { DayIndex, DietType, Gender, GoalDistance, Level, PlanWeeksOption, RunnerInputs } from "@/lib/types";

interface FormState {
  name: string;
  age: string;
  gender: Gender;
  heightCm: string;
  weightKg: string;
  level: Level;
  goal: GoalDistance;
  timing: "date" | "weeks";
  raceDate: string;
  planWeeks: string;
  runDays: string;
  diet: DietType;
  targetKind: "none" | "time" | "pace";
  targetTime: string;
  targetPace: string;
  raceDistanceKm: string;
  raceTime: string;
  currentWeeklyKm: string;
  longestRunKm: string;
  longRunDay: string;
  restingHr: string;
  maxHr: string;
  injuries: string;
  avoidFoods: string;
}

function toState(i?: RunnerInputs): FormState {
  return {
    name: i?.name ?? "",
    age: i?.age ? String(i.age) : "",
    gender: i?.gender ?? "female",
    heightCm: i?.heightCm ? String(i.heightCm) : "",
    weightKg: i?.weightKg ? String(i.weightKg) : "",
    level: i?.level ?? "beginner",
    goal: i?.goal ?? "5k",
    timing: i?.raceDate ? "date" : "weeks",
    raceDate: i?.raceDate ?? "",
    planWeeks: String(i?.planWeeks ?? 12),
    runDays: String(i?.runDays ?? 4),
    diet: i?.diet ?? "veg",
    targetKind: i?.targetTime ? "time" : i?.targetPace ? "pace" : "none",
    targetTime: i?.targetTime ?? "",
    targetPace: i?.targetPace ?? "",
    raceDistanceKm: i?.recentRace ? String(i.recentRace.distanceKm) : "",
    raceTime: i?.recentRace?.time ?? "",
    currentWeeklyKm: i?.currentWeeklyKm ? String(i.currentWeeklyKm) : "",
    longestRunKm: i?.longestRunKm ? String(i.longestRunKm) : "",
    longRunDay: String(i?.longRunDay ?? 6),
    restingHr: i?.restingHr ? String(i.restingHr) : "",
    maxHr: i?.maxHr ? String(i.maxHr) : "",
    injuries: i?.injuries ?? "",
    avoidFoods: i?.avoidFoods ?? "",
  };
}

const num = (s: string) => (s.trim() === "" ? undefined : Number(s));

function validate(f: FormState): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.name.trim()) e.name = "Enter your name.";
  const age = num(f.age);
  if (!age || age < 8 || age > 99) e.age = "Enter an age between 8 and 99.";
  const h = num(f.heightCm);
  if (!h || h < 100 || h > 250) e.heightCm = "Enter height in cm (100 to 250).";
  const w = num(f.weightKg);
  if (!w || w < 25 || w > 250) e.weightKg = "Enter weight in kg (25 to 250).";
  if (f.timing === "date" && !f.raceDate) e.raceDate = "Choose your race date.";
  if (f.targetKind === "time" && parseTime(f.targetTime) === undefined) e.targetTime = "Use hh:mm:ss, for example 0:55:00.";
  if (f.targetKind === "pace" && parsePace(f.targetPace) === undefined) e.targetPace = "Use m:ss, for example 5:30.";
  const hasRace = f.raceDistanceKm.trim() || f.raceTime.trim();
  if (hasRace) {
    const d = num(f.raceDistanceKm);
    if (!d || d <= 0 || d > 100) e.raceDistanceKm = "Enter the distance in km.";
    if (parseTime(f.raceTime) === undefined) e.raceTime = "Use hh:mm:ss or mm:ss.";
  }
  for (const k of ["currentWeeklyKm", "longestRunKm"] as const) {
    const v = num(f[k]);
    if (v !== undefined && (Number.isNaN(v) || v < 0 || v > 300)) e[k] = "Enter a distance in km.";
  }
  const rhr = num(f.restingHr);
  if (rhr !== undefined && (Number.isNaN(rhr) || rhr < 30 || rhr > 110)) e.restingHr = "Enter beats per minute (30 to 110).";
  const mhr = num(f.maxHr);
  if (mhr !== undefined && (Number.isNaN(mhr) || mhr < 120 || mhr > 230)) e.maxHr = "Enter beats per minute (120 to 230).";
  return e;
}

function toInputs(f: FormState, prev?: RunnerInputs): RunnerInputs {
  return {
    name: f.name.trim(),
    age: Number(f.age),
    gender: f.gender,
    heightCm: Number(f.heightCm),
    weightKg: Number(f.weightKg),
    level: f.level,
    goal: f.goal,
    raceDate: f.timing === "date" ? f.raceDate : undefined,
    planWeeks: f.timing === "weeks" ? (Number(f.planWeeks) as PlanWeeksOption) : undefined,
    runDays: Number(f.runDays),
    diet: f.diet,
    targetTime: f.targetKind === "time" ? f.targetTime.trim() : undefined,
    targetPace: f.targetKind === "pace" ? f.targetPace.trim() : undefined,
    recentRace: f.raceDistanceKm.trim() && f.raceTime.trim() ? { distanceKm: Number(f.raceDistanceKm), time: f.raceTime.trim() } : undefined,
    currentWeeklyKm: num(f.currentWeeklyKm),
    longestRunKm: num(f.longestRunKm),
    longRunDay: Number(f.longRunDay) as DayIndex,
    restingHr: num(f.restingHr),
    maxHr: num(f.maxHr),
    injuries: f.injuries.trim() || undefined,
    avoidFoods: f.avoidFoods.trim() || undefined,
    useSuggestedTarget: prev?.useSuggestedTarget,
  };
}

const inputCls =
  "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-stone-800">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  );
}

function Segmented<T extends string>({ value, options, onChange, name }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="mt-1 flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          type="button"
          role="radio"
          aria-checked={value === o.value}
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg border px-3 py-2 text-sm ${
            value === o.value ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-300 bg-white text-stone-800 hover:border-stone-400"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function InputForm({ initial, onSubmit }: { initial?: RunnerInputs; onSubmit: (inputs: RunnerInputs) => void }) {
  const [f, setF] = useState<FormState>(() => toState(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(f);
    setErrors(errs);
    if (Object.keys(errs).length === 0) onSubmit(toInputs(f, initial));
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold">About you</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={errors.name}>
            <input className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="given-name" />
          </Field>
          <Field label="Age" error={errors.age}>
            <input className={inputCls} inputMode="numeric" value={f.age} onChange={(e) => set("age", e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <span className="text-sm font-medium text-stone-800">Gender</span>
            <Segmented
              name="Gender"
              value={f.gender}
              onChange={(v) => set("gender", v)}
              options={[
                { value: "female", label: "Female" },
                { value: "male", label: "Male" },
                { value: "other", label: "Other / prefer not to say" },
              ]}
            />
          </div>
          <Field label="Height (cm)" error={errors.heightCm}>
            <input className={inputCls} inputMode="decimal" value={f.heightCm} onChange={(e) => set("heightCm", e.target.value)} />
          </Field>
          <Field label="Weight (kg)" error={errors.weightKg}>
            <input className={inputCls} inputMode="decimal" value={f.weightKg} onChange={(e) => set("weightKg", e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold">Your goal</h2>
        <div className="mt-4 space-y-5">
          <div>
            <span className="text-sm font-medium text-stone-800">Running level</span>
            <Segmented
              name="Running level"
              value={f.level}
              onChange={(v) => set("level", v)}
              options={[
                { value: "beginner", label: "Beginner" },
                { value: "intermediate", label: "Intermediate" },
                { value: "advanced", label: "Advanced" },
              ]}
            />
          </div>
          <div>
            <span className="text-sm font-medium text-stone-800">Goal distance</span>
            <Segmented
              name="Goal distance"
              value={f.goal}
              onChange={(v) => set("goal", v)}
              options={(Object.keys(GOAL_LABEL) as GoalDistance[]).map((g) => ({ value: g, label: GOAL_LABEL[g] }))}
            />
          </div>
          <div>
            <span className="text-sm font-medium text-stone-800">Plan timing</span>
            <Segmented
              name="Plan timing"
              value={f.timing}
              onChange={(v) => set("timing", v)}
              options={[
                { value: "date", label: "I have a race date" },
                { value: "weeks", label: "Choose a plan length" },
              ]}
            />
            <div className="mt-3 max-w-xs">
              {f.timing === "date" ? (
                <Field label="Race date" error={errors.raceDate}>
                  <input type="date" className={inputCls} value={f.raceDate} onChange={(e) => set("raceDate", e.target.value)} />
                </Field>
              ) : (
                <Field label="Plan length">
                  <select className={inputCls} value={f.planWeeks} onChange={(e) => set("planWeeks", e.target.value)}>
                    {[4, 8, 12, 16, 20].map((w) => (
                      <option key={w} value={w}>
                        {w} weeks
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Days you can run per week">
              <select className={inputCls} value={f.runDays} onChange={(e) => set("runDays", e.target.value)}>
                {[3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>
                    {d} days
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Preferred long-run day" hint="Optional. Sunday if not changed.">
              <select className={inputCls} value={f.longRunDay} onChange={(e) => set("longRunDay", e.target.value)}>
                {DAY_NAMES.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div>
            <span className="text-sm font-medium text-stone-800">Diet type</span>
            <Segmented
              name="Diet type"
              value={f.diet}
              onChange={(v) => set("diet", v)}
              options={[
                { value: "veg", label: "Vegetarian" },
                { value: "egg", label: "Eggetarian" },
                { value: "nonveg", label: "Non-vegetarian" },
              ]}
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold">Optional details</h2>
        <p className="mt-1 text-sm text-stone-600">These make the plan more personal. Leave them empty if you are not sure.</p>
        <div className="mt-4 space-y-5">
          <div>
            <span className="text-sm font-medium text-stone-800">Target</span>
            <Segmented
              name="Target"
              value={f.targetKind}
              onChange={(v) => set("targetKind", v)}
              options={[
                { value: "none", label: "Just finish safely" },
                { value: "time", label: "Target finish time" },
                { value: "pace", label: "Target pace" },
              ]}
            />
            <div className="mt-3 max-w-xs">
              {f.targetKind === "time" && (
                <Field label="Target finish time (hh:mm:ss)" error={errors.targetTime}>
                  <input className={inputCls} placeholder="1:55:00" value={f.targetTime} onChange={(e) => set("targetTime", e.target.value)} />
                </Field>
              )}
              {f.targetKind === "pace" && (
                <Field label="Target pace (min/km)" error={errors.targetPace}>
                  <input className={inputCls} placeholder="5:30" value={f.targetPace} onChange={(e) => set("targetPace", e.target.value)} />
                </Field>
              )}
            </div>
          </div>
          <div>
            <span className="text-sm font-medium text-stone-800">Recent race or time trial</span>
            <div className="mt-1 grid gap-4 sm:grid-cols-2">
              <Field label="Distance (km)" error={errors.raceDistanceKm}>
                <input className={inputCls} inputMode="decimal" placeholder="5" value={f.raceDistanceKm} onChange={(e) => set("raceDistanceKm", e.target.value)} />
              </Field>
              <Field label="Time (hh:mm:ss)" error={errors.raceTime}>
                <input className={inputCls} placeholder="0:28:30" value={f.raceTime} onChange={(e) => set("raceTime", e.target.value)} />
              </Field>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current weekly distance (km)" error={errors.currentWeeklyKm}>
              <input className={inputCls} inputMode="decimal" value={f.currentWeeklyKm} onChange={(e) => set("currentWeeklyKm", e.target.value)} />
            </Field>
            <Field label="Longest run in the last month (km)" error={errors.longestRunKm}>
              <input className={inputCls} inputMode="decimal" value={f.longestRunKm} onChange={(e) => set("longestRunKm", e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Resting heart rate (bpm)" error={errors.restingHr} hint="Measure on waking, before getting up. Makes heart-rate zones more accurate.">
              <input className={inputCls} inputMode="numeric" placeholder="60" value={f.restingHr} onChange={(e) => set("restingHr", e.target.value)} />
            </Field>
            <Field label="Max heart rate (bpm)" error={errors.maxHr} hint="Only if you know it from a test or a hard race. Otherwise it is estimated from your age.">
              <input className={inputCls} inputMode="numeric" value={f.maxHr} onChange={(e) => set("maxHr", e.target.value)} />
            </Field>
          </div>
          <Field label="Injuries or health conditions" hint="If you list anything, the plan stays conservative and asks you to get medical clearance first.">
            <textarea className={inputCls} rows={2} value={f.injuries} onChange={(e) => set("injuries", e.target.value)} />
          </Field>
          <Field label="Food allergies or foods to avoid" hint="Separate with commas, for example: peanuts, dairy.">
            <input className={inputCls} value={f.avoidFoods} onChange={(e) => set("avoidFoods", e.target.value)} />
          </Field>
        </div>
      </section>

      {Object.keys(errors).length > 0 && (
        <p role="alert" className="text-sm text-red-700">
          Please check the highlighted fields.
        </p>
      )}
      <button type="submit" className="w-full rounded-xl bg-emerald-700 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-emerald-800 sm:w-auto">
        Make my plan
      </button>
    </form>
  );
}
