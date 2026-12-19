"use client";

import { useState } from "react";
import DayCard, { TYPE_ACCENT, TYPE_STYLE, typeLabel } from "@/components/DayCard";
import { Card, WhatsAppButton } from "@/components/ui";
import { planLink, planShareText } from "@/lib/share";
import { todayInfo } from "@/lib/today";
import { raceDayGuide } from "@/lib/raceday";
import { WATCH_TIP, countdown, groupSplits, hrOvershootRule, hrSegments, mentalCues, pacingPlan, recommendTargets } from "@/lib/raceplan";
import type { TargetOption } from "@/lib/raceplan";
import { DAY_NAMES, DAY_SHORT, formatDisplayDate } from "@/lib/dates";
import {
  DAY_KIND_LABEL,
  DIET_LABEL,
  DIET_SAFETY,
  estimatedCalories,
  hydrationGuidance,
  mealsFor,
  raceWeekGuidance,
} from "@/lib/diet";
import { EFFORT_DESCRIPTIONS, GOAL_KM, GOAL_LABEL, formatPace, formatPaceRange, formatTime, parseTime } from "@/lib/pace";
import { effortFor, hrRange } from "@/lib/effort";
import { SAFETY_NOTE } from "@/lib/plan";
import { MOBILITY, STRENGTH, STRENGTH_DURATION_MIN, STRETCHES, STRIDES, WARMUP } from "@/lib/routines";
import type { DayKind, DietType, Plan, PlanMessage, RunnerInputs } from "@/lib/types";

type Tab = "weekly" | "daily" | "exercise" | "stretching" | "diet";

const TABS: { id: Tab; label: string }[] = [
  { id: "weekly", label: "Weekly" },
  { id: "daily", label: "Daily" },
  { id: "exercise", label: "Exercise" },
  { id: "stretching", label: "Stretching" },
  { id: "diet", label: "Diet" },
];

const PHASE_LABEL = { build: "Build", lighter: "Lighter week", taper: "Taper", race: "Race week" } as const;

const PACE_SOURCE_LABEL = {
  target: "your target",
  "suggested-target": "the suggested target",
  "recent-race": "your recent race",
  "level-default": "typical paces for your level",
} as const;

export function Messages({ messages }: { messages: PlanMessage[] }) {
  if (messages.length === 0) return null;
  const style = {
    blocker: "border-red-300 bg-red-50 text-red-900",
    warning: "border-amber-300 bg-amber-50 text-amber-900",
    info: "border-sky-200 bg-sky-50 text-sky-900",
  } as const;
  return (
    <div className="space-y-3">
      {messages.map((m) => (
        <div key={m.title} role={m.level === "info" ? "status" : "alert"} className={`avoid-break rounded-xl border p-4 text-sm ${style[m.level]}`}>
          <p className="font-semibold">{m.title}</p>
          <p className="mt-1">{m.text}</p>
        </div>
      ))}
    </div>
  );
}

function planDays(s: Plan["summary"]): number {
  return Math.round((Date.parse(s.raceDate) - Date.parse(s.startDate)) / 86_400_000) + 1;
}

function SummaryCard({ plan, inputs, onChange }: { plan: Plan; inputs: RunnerInputs; onChange: (i: RunnerInputs) => void }) {
  const s = plan.summary;
  const r = s.realism;
  const rows: [string, string][] = [
    ["Goal", GOAL_LABEL[s.goal]],
    ["Race date", formatDisplayDate(s.raceDate)],
    ["Plan length", s.shortNotice ? `${planDays(s)} days, from ${formatDisplayDate(s.startDate)}` : `${s.weeks} weeks, from ${formatDisplayDate(s.startDate)}`],
    [
      "Target pace",
      s.targetPaceSec !== undefined ? `${formatPace(s.targetPaceSec)} min/km (${formatTime(s.targetTimeSec!)})` : "No target – aim to finish safely",
    ],
    [
      "Current estimate",
      s.currentEstimateSec !== undefined ? `${formatTime(s.currentEstimateSec)} (${formatPace(s.currentEstimatePaceSec!)} min/km)` : "No recent race given",
    ],
    ["Paces based on", PACE_SOURCE_LABEL[s.paceSource]],
    ["Training level (Daniels VDOT)", `${plan.paces.vdot.toFixed(1)} – paces use Jack Daniels' VDOT tables`],
  ];
  const realismStyle = r.status === "ambitious" ? "border-amber-300 bg-amber-50" : r.status === "realistic" ? "border-emerald-200 bg-emerald-50" : "border-stone-200 bg-stone-50";
  return (
    <Card title="Summary">
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col">
            <dt className="text-stone-500">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <div className={`avoid-break mt-4 rounded-xl border p-4 text-sm ${realismStyle}`}>
        <p className="font-semibold">Realism check</p>
        <p className="mt-1">{r.text}</p>
        {r.status === "ambitious" && (
          <div className="mt-3 flex flex-wrap gap-2 print:hidden" role="radiogroup" aria-label="Train for">
            {[
              { v: false, label: `Train for my target (${formatTime(s.targetTimeSec!)})` },
              { v: true, label: `Train for the suggested target (${formatTime(r.suggestedTargetSec!)})` },
            ].map((o) => (
              <button
                key={String(o.v)}
                type="button"
                role="radio"
                aria-checked={Boolean(inputs.useSuggestedTarget) === o.v}
                onClick={() => onChange({ ...inputs, useSuggestedTarget: o.v })}
                className={`rounded-lg border px-3 py-2 ${Boolean(inputs.useSuggestedTarget) === o.v ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-300 bg-white"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function PaceTable({ plan }: { plan: Plan }) {
  const rows = [
    ["Recovery run", "Recovery", plan.paces.recovery, EFFORT_DESCRIPTIONS.recovery],
    ["Easy run", "Easy", plan.paces.easy, EFFORT_DESCRIPTIONS.easy],
    ["Long run", "Long", plan.paces.long, EFFORT_DESCRIPTIONS.long],
    ["Tempo run", "Tempo", plan.paces.tempo, EFFORT_DESCRIPTIONS.tempo],
    ["Intervals", "Intervals", plan.paces.intervals, EFFORT_DESCRIPTIONS.intervals],
  ] as const;
  return (
    <Card title="Training paces and heart rate" subtitle={`Race pace ${formatPace(plan.paces.race)} min/km`}>
      <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="text-stone-500">
            <tr>
              <th className="py-2 pr-4 font-medium">Session</th>
              <th className="py-2 pr-4 font-medium">Pace (min/km)</th>
              <th className="py-2 pr-4 font-medium">Heart rate</th>
              <th className="py-2 pr-4 font-medium">Effort</th>
              <th className="py-2 font-medium">How it should feel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map(([name, type, range, feel]) => {
              const e = effortFor(type, plan.summary.goal)!;
              const hr = hrRange(plan.hr, e.zones);
              return (
                <tr key={name}>
                  <td className="py-2 pr-4 font-medium">
                    <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${TYPE_ACCENT[type]}`} />
                    {name}
                  </td>
                  <td className="py-2 pr-4 tabular-nums whitespace-nowrap">{formatPaceRange(range)}</td>
                  <td className="py-2 pr-4 tabular-nums whitespace-nowrap">
                    {hr.low}–{hr.high} bpm
                  </td>
                  <td className="py-2 pr-4 tabular-nums whitespace-nowrap">
                    {e.rpe[0]}–{e.rpe[1]} / 10
                  </td>
                  <td className="py-2 text-stone-700">{feel}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {plan.summary.paceSource === "level-default" && (
        <p className="mt-3 text-sm text-stone-600">These paces are a starting point for your level. Go by effort first and adjust after a couple of weeks.</p>
      )}
      <p className="mt-3 text-xs text-stone-500">
        Effort is on a 1 to 10 scale, where 1 is walking and 10 is an all-out sprint. If pace and heart rate disagree (heat, hills, a bad night's sleep), go by heart rate and effort.
      </p>
    </Card>
  );
}

function HrZonesCard({ plan }: { plan: Plan }) {
  const hr = plan.hr;
  return (
    <Card
      title="Heart-rate zones"
      subtitle={
        hr.method === "karvonen"
          ? `Based on resting ${hr.restingHr} bpm and max ${hr.maxHr} bpm (heart-rate reserve method)`
          : `Based on max heart rate ${hr.maxHr} bpm${hr.maxHrEstimated ? ", estimated from your age (208 − 0.7 × age)" : ""}`
      }
    >
      <div className="grid gap-2 sm:grid-cols-5">
        {hr.zones.map((z) => (
          <div key={z.zone} className="avoid-break rounded-xl border border-stone-200 p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Zone {z.zone}</div>
            <div className="text-sm font-semibold">{z.name}</div>
            <div className="mt-1 text-base font-bold tabular-nums">
              {z.low}–{z.high}
              <span className="text-xs font-normal text-stone-500"> bpm</span>
            </div>
            <p className="mt-1 text-xs text-stone-600">{z.feel}</p>
          </div>
        ))}
      </div>
      {hr.maxHrEstimated && (
        <p className="mt-3 text-xs text-stone-500">
          Max heart rate is estimated from your age, which can be off by 10 bpm or more.{" "}
          {hr.method === "karvonen" ? "Add your max heart rate in your details if you know it." : "Add your resting heart rate (and max heart rate if you know it) in your details for more accurate zones."}
        </p>
      )}
    </Card>
  );
}

function RaceNumbersCard({ plan }: { plan: Plan }) {
  if (!plan.splits && !plan.equivalents) return null;
  return (
    <Card title="Race numbers">
      <div className="grid gap-6 md:grid-cols-2">
        {plan.splits && (
          <div>
            <h3 className="text-sm font-semibold">Race-day splits at {formatPace(plan.paces.race)} min/km</h3>
            <table className="mt-2 w-full text-sm">
              <tbody className="divide-y divide-stone-100">
                {plan.splits.map((s) => (
                  <tr key={s.km}>
                    <td className="py-1.5 text-stone-600">{s.km === 21.1 && plan.summary.goalKm > 21.1 ? "Halfway (21.1 km)" : `${s.km} km`}</td>
                    <td className="py-1.5 text-right font-medium tabular-nums">{formatTime(s.timeSec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-stone-500">Even pacing is the most reliable way to race. Start 5 to 10 sec/km slower for the first km.</p>
          </div>
        )}
        {plan.equivalents && (
          <div>
            <h3 className="text-sm font-semibold">What your recent race says you can run now</h3>
            <table className="mt-2 w-full text-sm">
              <tbody className="divide-y divide-stone-100">
                {plan.equivalents.map((e) => (
                  <tr key={e.goal}>
                    <td className="py-1.5 text-stone-600">{GOAL_LABEL[e.goal]}</td>
                    <td className="py-1.5 text-right font-medium tabular-nums">
                      {formatTime(e.timeSec)} <span className="text-xs text-stone-500">({formatPace(e.timeSec / GOAL_KM[e.goal])}/km)</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-stone-500">Estimates from the Riegel formula. Longer races assume you have done the training for them.</p>
          </div>
        )}
      </div>
    </Card>
  );
}

function WeeklyView({ plan, onPickWeek, currentWeek = 0 }: { plan: Plan; onPickWeek: (w: number) => void; currentWeek?: number }) {
  return (
    <Card title="Weekly view" subtitle="Every week at a glance. Select a week number for full details.">
      <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[46rem] text-left text-xs sm:text-sm">
          <thead className="text-stone-500">
            <tr>
              <th className="py-2 pr-2 font-medium">Week</th>
              {DAY_SHORT.map((d) => (
                <th key={d} className="px-1 py-2 font-medium">
                  {d}
                </th>
              ))}
              <th className="py-2 pl-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {plan.weeks.map((w) => (
              <tr key={w.week} className={w.week === currentWeek ? "bg-emerald-50/60" : ""}>
                <td className="py-2 pr-2 pl-1 align-top">
                  <button type="button" onClick={() => onPickWeek(w.week)} className="text-left font-semibold text-emerald-800 underline-offset-2 hover:underline print:no-underline print:text-stone-900">
                    {w.week}
                  </button>
                  <div className="text-[11px] text-stone-500">{PHASE_LABEL[w.phase]}</div>
                  {w.week === currentWeek && <div className="text-[11px] font-semibold text-emerald-700">This week</div>}
                </td>
                {w.days.map((d) => (
                  <td key={d.dayIndex} className="px-1 py-2 align-top">
                    <div className={`rounded-md border px-1.5 py-1 ${d.beforeStart ? "border-dashed border-stone-200 text-stone-300" : TYPE_STYLE[d.type]}`}>
                      <div className="font-medium leading-tight">{d.beforeStart ? "–" : d.type}</div>
                      {d.distanceKm > 0 && <div className="tabular-nums">{d.distanceKm} km</div>}
                      {d.strengthAfterRun && <div className="text-[11px]">+ strength</div>}
                    </div>
                  </td>
                ))}
                <td className="py-2 pl-2 text-right align-top font-semibold tabular-nums">{w.totalKm} km</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function DailyView({ plan, inputs, week, setWeek, printAll, siteUrl }: { plan: Plan; inputs: RunnerInputs; week: number; setWeek: (w: number) => void; printAll?: boolean; siteUrl?: string }) {
  const weeks = printAll ? plan.weeks : plan.weeks.filter((w) => w.week === week);
  return (
    <Card title="Daily view" subtitle="Each session step by step: warm-up, main set, cool-down, pace, heart rate and effort.">
      {!printAll && (
        <div className="mb-4 flex items-center gap-2">
          <button type="button" disabled={week <= 1} onClick={() => setWeek(week - 1)} className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm disabled:opacity-40">
            Previous
          </button>
          <select aria-label="Week" className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm sm:flex-none" value={week} onChange={(e) => setWeek(Number(e.target.value))}>
            {plan.weeks.map((w) => (
              <option key={w.week} value={w.week}>
                Week {w.week} – {PHASE_LABEL[w.phase]} – {w.totalKm} km
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={week >= plan.weeks.length}
            onClick={() => setWeek(week + 1)}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
      <div className="space-y-6">
        {weeks.map((w) => (
          <div key={w.week}>
            <h3 className="text-sm font-semibold text-stone-700">
              Week {w.week} · {PHASE_LABEL[w.phase]} · {w.totalKm} km · from {formatDisplayDate(w.startDate)}
            </h3>
            <p className="mb-3 mt-1 text-sm text-stone-600">{w.focus}</p>
            <div className="grid gap-3 lg:grid-cols-2">
              {w.days.filter((d) => !d.beforeStart).map((d) => (
                <DayCard key={d.date} day={d} diet={inputs.diet} avoidFoods={inputs.avoidFoods} siteUrl={printAll ? undefined : siteUrl} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function ExerciseView({ plan, inputs }: { plan: Plan; inputs: RunnerInputs }) {
  const sample = plan.weeks[0].days.filter((d) => d.type === "Strength" || d.strengthAfterRun).map((d) => DAY_NAMES[d.dayIndex] + (d.strengthAfterRun ? " (after the run)" : ""));
  return (
    <Card title="Strength and mobility">
      <p className="text-sm text-stone-700">
        2 sessions per week, about {STRENGTH_DURATION_MIN[inputs.level]} minutes each. {sample.length > 0 && <>This plan puts them on {sample.join(" and ")}. </>}
        They are never on a hard run day. In taper weeks there is one session, and none in race week.
      </p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2">
        {STRENGTH.map((s) => (
          <li key={s.name} className="avoid-break rounded-xl border border-stone-200 p-3">
            <div className="flex justify-between gap-2">
              <span className="font-medium">{s.name}</span>
              <span className="text-sm tabular-nums text-emerald-800">{s.dose[inputs.level]}</span>
            </div>
            <p className="mt-1 text-sm text-stone-600">{s.description}</p>
          </li>
        ))}
      </ol>
      <h3 className="mt-6 font-semibold">Mobility to finish</h3>
      <ul className="mt-2 space-y-2 text-sm">
        {MOBILITY.map((m) => (
          <li key={m.name}>
            <span className="font-medium">{m.name}</span> – {m.amount}. <span className="text-stone-600">{m.description}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-stone-600">Rest 45 to 60 seconds between sets. Stop any exercise that causes pain.</p>
    </Card>
  );
}

function StretchingView() {
  return (
    <Card title="Stretching plan">
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="font-semibold">Before every run: dynamic warm-up (5 to 10 min)</h3>
          <p className="mt-1 text-sm text-stone-600">Start with 2 to 3 minutes of brisk walking or very easy jogging, then:</p>
          <ul className="mt-3 space-y-2 text-sm">
            {[...WARMUP, STRIDES].map((w) => (
              <li key={w.name} className="avoid-break">
                <span className="font-medium">{w.name}</span> – {w.amount}
                {w.name === "Strides" && " (before tempo, intervals and race)"}. <span className="text-stone-600">{w.description}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">After every run: static stretching (5 to 10 min)</h3>
          <p className="mt-1 text-sm text-stone-600">Walk for 2 to 3 minutes first. Hold each stretch for 20 to 30 seconds without bouncing.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {STRETCHES.map((s) => (
              <li key={s.name} className="avoid-break">
                <span className="font-medium">{s.name}</span> – {s.amount}. <span className="text-stone-600">{s.description}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

function DietView({ plan, inputs, diet, setDiet, printAll }: { plan: Plan; inputs: RunnerInputs; diet: DietType; setDiet: (d: DietType) => void; printAll?: boolean }) {
  const kinds: DayKind[] = ["easy", "hard", "rest"];
  const race = raceWeekGuidance(plan.summary.goal, inputs.weightKg);
  const diets: DietType[] = printAll ? (inputs.diet === "egg" ? ["veg", "egg", "nonveg"] : ["veg", "nonveg"]) : [diet];
  const body = { weightKg: inputs.weightKg, heightCm: inputs.heightCm, age: inputs.age, gender: inputs.gender };
  return (
    <Card title="Diet plan">
      {!printAll && (
        <div role="radiogroup" aria-label="Diet" className="mb-4 inline-flex rounded-lg border border-stone-300 p-1">
          {(["veg", "egg", "nonveg"] as DietType[]).map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={diet === d}
              onClick={() => setDiet(d)}
              className={`rounded-md px-3 py-1.5 text-sm ${diet === d ? "bg-emerald-700 text-white" : "text-stone-700"}`}
            >
              {d === "veg" ? "Veg" : d === "egg" ? "Eggetarian" : "Non-veg"}
            </button>
          ))}
        </div>
      )}
      {inputs.avoidFoods && <p className="mb-4 text-sm text-stone-700">Foods you asked to avoid ({inputs.avoidFoods}) are left out.</p>}
      {diets.map((d) => (
        <div key={d} className="mb-6">
          {printAll && <h3 className="mb-2 font-semibold">{DIET_LABEL[d]}</h3>}
          <div className="grid gap-4 lg:grid-cols-3">
            {kinds.map((k) => (
              <div key={k} className="avoid-break rounded-xl border border-stone-200 p-4">
                <h4 className="font-semibold">{DAY_KIND_LABEL[k]}</h4>
                <p className="text-xs text-stone-500">About {estimatedCalories(body, k)} kcal – an estimate (Mifflin-St Jeor)</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {mealsFor(d, k, inputs.avoidFoods).map((m) => (
                    <li key={m.slot}>
                      <span className="block text-xs font-medium uppercase tracking-wide text-stone-500">{m.label}</span>
                      {m.needsSubstitute ? <span className="italic text-stone-600">Choose a similar food you tolerate.</span> : m.main}
                      {m.alternatives.length > 0 && <span className="block text-xs text-stone-500">or {m.alternatives.join("; or ")}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="avoid-break rounded-xl border border-stone-200 p-4">
          <h4 className="font-semibold">Hydration and electrolytes</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {hydrationGuidance(inputs.weightKg).map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
        <div className="avoid-break rounded-xl border border-stone-200 p-4">
          <h4 className="font-semibold">{race.title}</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {race.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-4 text-sm text-stone-600">{DIET_SAFETY}</p>
    </Card>
  );
}

const SPLIT_PHASE_LABEL: Record<string, string> = {
  start: "Start easy",
  settle: "Settle in",
  middle: "Race pace",
  finish: "Push on",
  kick: "Finish fast",
};

const CONFIDENCE_STYLE: Record<string, string> = {
  high: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  medium: "bg-amber-50 text-amber-800 ring-amber-200",
  low: "bg-rose-50 text-rose-800 ring-rose-200",
};

function RacePlanCard({ plan, inputs, highlight = false }: { plan: Plan; inputs: RunnerInputs; highlight?: boolean }) {
  const { goal, goalKm } = plan.summary;
  const raceSec = parseTime(inputs.recentRace?.time);
  const targets = recommendTargets({
    goal,
    recentRace: inputs.recentRace && raceSec ? { distanceKm: inputs.recentRace.distanceKm, timeSec: raceSec } : undefined,
    userTargetSec: plan.summary.targetTimeSec,
    underprepared: plan.summary.underprepared,
  });
  const planTarget = plan.paces.race * goalKm;
  const fallback: TargetOption = { key: "realistic", label: "Plan pace", timeSec: planTarget, note: "From your level. Run by effort and heart rate." };
  const options = targets?.options ?? [fallback];
  const [pick, setPick] = useState<TargetOption["key"]>("realistic");
  const chosen = options.find((o) => o.key === pick) ?? options.find((o) => o.key === "realistic") ?? options[0];
  const rows = groupSplits(pacingPlan(goalKm, chosen.timeSec));
  const segments = hrSegments(goal, plan.hr);

  return (
    <Card
      title="Your race plan"
      subtitle={`Coach's plan for your ${GOAL_LABEL[goal]}: target, pacing, heart rate and what to think about`}
      className={highlight ? "ring-2 ring-emerald-200" : ""}
    >
      <div className="space-y-6">
        <section>
          <h3 className="font-semibold">1. Target time</h3>
          {targets ? (
            <>
              <p className="mt-1 text-sm text-stone-700">{targets.summary}</p>
              <p className={`mt-2 inline-block rounded-lg px-2.5 py-1 text-xs font-medium ring-1 ${CONFIDENCE_STYLE[targets.confidence.level]}`}>
                Confidence: {targets.confidence.level}. {targets.confidence.reason}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-stone-700">
              Without a recent race or target, these paces come from your level. Run the first half by effort and heart rate, then speed up if you feel good. Add a recent race result for a personal target.
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Target time">
            {options.map((o) => (
              <button
                key={o.key}
                type="button"
                role="radio"
                aria-checked={chosen.key === o.key}
                onClick={() => setPick(o.key)}
                className={`rounded-xl border p-3 text-left ${chosen.key === o.key ? "border-emerald-600 bg-emerald-50" : "border-stone-200 hover:bg-stone-50 print:hidden"}`}
              >
                <span className="block text-xs text-stone-600">{o.label}</span>
                <span className="block text-lg font-semibold tabular-nums">{formatTime(o.timeSec)}</span>
                <span className="block text-xs text-stone-500">
                  {formatPace(o.timeSec / goalKm)} min/km · {o.note}
                </span>
              </button>
            ))}
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="avoid-break">
            <h3 className="font-semibold">2. Km-by-km pacing for {formatTime(chosen.timeSec)}</h3>
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-stone-500">
                  <th className="py-1 font-medium">Km</th>
                  <th className="py-1 font-medium">Pace</th>
                  <th className="py-1 text-right font-medium">Clock at end</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((r) => (
                  <tr key={r.label}>
                    <td className="py-1.5">
                      {r.label} <span className="text-xs text-stone-500">{SPLIT_PHASE_LABEL[r.phase]}</span>
                    </td>
                    <td className="py-1.5 font-medium tabular-nums">{formatPace(r.paceSec)}/km</td>
                    <td className="py-1.5 text-right tabular-nums">{formatTime(r.cumulativeSec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-stone-500">
              Start a little slower than target and finish a little faster (a negative split). Going out too fast costs more time later than it saves early.
            </p>
            <p className="mt-2 text-xs text-stone-500">{WATCH_TIP}</p>
          </section>

          <section className="avoid-break">
            <h3 className="font-semibold">3. Heart rate by section</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {segments.map((sg) => (
                <li key={sg.label} className="rounded-lg border border-stone-200 p-2.5">
                  <span className="font-medium">{sg.label}:</span> <span className="tabular-nums">{sg.hr}</span>
                  <span className="block text-xs text-stone-600">No watch? {sg.breathing}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-stone-600">{hrOvershootRule(goal, plan.hr)}</p>
            <p className="mt-1 text-xs text-stone-500">
              Based on max HR {plan.hr.maxHr} bpm{plan.hr.maxHrEstimated ? " (estimated from age; add your real max HR for better numbers)" : ""}.
            </p>
          </section>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="avoid-break">
            <h3 className="font-semibold">4. The final days</h3>
            <ol className="mt-2 space-y-2 text-sm">
              {countdown(goal).map((d) => (
                <li key={d.day}>
                  <span className="font-medium">{d.day}</span>
                  <ul className="mt-0.5 list-disc space-y-0.5 pl-5">
                    {d.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>
          <section className="avoid-break">
            <h3 className="font-semibold">5. Mental cues</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
              {mentalCues(goal).map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-stone-500">Race-morning warm-up, food and warning signs to stop are in the race-day guide.</p>
          </section>
        </div>
      </div>
    </Card>
  );
}

function RaceDayGuideCard({ plan, inputs, highlight = false }: { plan: Plan; inputs: RunnerInputs; highlight?: boolean }) {
  const sections = raceDayGuide({
    goal: plan.summary.goal,
    goalKm: plan.summary.goalKm,
    level: inputs.level,
    diet: inputs.diet,
    avoidFoods: inputs.avoidFoods,
    racePaceSec: plan.paces.race,
    hasPaceBasis: plan.summary.paceSource !== "level-default",
    underprepared: plan.summary.underprepared,
    weightKg: inputs.weightKg,
  });
  return (
    <Card
      title="Race-day guide"
      subtitle={`${GOAL_LABEL[plan.summary.goal]} on ${formatDisplayDate(plan.summary.raceDate)} · food shown for ${DIET_LABEL[inputs.diet].toLowerCase()} diet`}
      className={highlight ? "ring-2 ring-rose-200" : ""}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {sections.map((sec) => (
          <div key={sec.title} className="avoid-break rounded-xl border border-stone-200 p-4">
            <h3 className="font-semibold">{sec.title}</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
              {sec.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}

function TodayCard({ plan, inputs, todayIso, siteUrl }: { plan: Plan; inputs: RunnerInputs; todayIso: string; siteUrl: string }) {
  const info = todayInfo(plan, todayIso);
  if (info.status === "after") {
    return (
      <Card title="Plan complete">
        <p className="text-sm text-stone-700">
          Race day has passed. Take an easy week with short runs and walks, then make a new plan for your next goal.
        </p>
      </Card>
    );
  }
  if (info.status === "before") {
    return (
      <Card title={`Your plan starts in ${info.daysToStart} day${info.daysToStart === 1 ? "" : "s"}`} subtitle={`Week 1 begins on ${formatDisplayDate(plan.summary.startDate)}`}>
        <p className="mb-4 text-sm text-stone-700">Until then, keep running easily 2 to 4 times a week. Here is your first session:</p>
        {info.next && <DayCard day={info.next} diet={inputs.diet} avoidFoods={inputs.avoidFoods} siteUrl={siteUrl} compact />}
      </Card>
    );
  }
  const t = info.today!;
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Today&apos;s workout</h2>
        {info.next && (
          <p className="text-right text-xs text-stone-500">
            Next: {DAY_NAMES[info.next.dayIndex]} · {typeLabel(info.next.type)}
            {info.next.distanceKm > 0 ? ` · ${info.next.distanceKm} km` : ""}
          </p>
        )}
      </div>
      <DayCard day={t} diet={inputs.diet} avoidFoods={inputs.avoidFoods} siteUrl={siteUrl} />
    </div>
  );
}

function Hero({
  plan,
  inputs,
  todayIso,
  siteUrl,
  shared,
  onEdit,
  onMakeOwn,
}: {
  plan: Plan;
  inputs: RunnerInputs;
  todayIso: string;
  siteUrl: string;
  shared: boolean;
  onEdit: () => void;
  onMakeOwn: () => void;
}) {
  const info = todayInfo(plan, todayIso);
  const s = plan.summary;
  const print = () => window.print();
  return (
    <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 p-5 text-white shadow-md sm:p-7 print:bg-none print:p-0 print:text-stone-900 print:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-100 print:text-stone-500">{shared ? "Shared plan" : "Your plan"}</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{s.name}&apos;s {GOAL_LABEL[s.goal]} plan</h1>
          <p className="mt-1 text-sm text-emerald-50 print:text-stone-600">
            {s.shortNotice ? `${planDays(s)}-day race-ready plan` : `${s.weeks} weeks`} · {formatDisplayDate(s.startDate)} to {formatDisplayDate(s.raceDate)}
            {s.targetTimeSec ? ` · target ${formatTime(s.targetTimeSec)}` : ""}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center print:hidden">
          <div className="rounded-2xl bg-white/15 px-3 py-2">
            <div className="text-2xl font-bold tabular-nums">{Math.max(0, info.daysToRace)}</div>
            <div className="text-[11px] uppercase tracking-wide text-emerald-50">days to race</div>
          </div>
          <div className="rounded-2xl bg-white/15 px-3 py-2">
            <div className="text-2xl font-bold tabular-nums">
              {info.week || "–"}
              <span className="text-sm font-medium">/{s.weeks}</span>
            </div>
            <div className="text-[11px] uppercase tracking-wide text-emerald-50">week</div>
          </div>
          <div className="rounded-2xl bg-white/15 px-3 py-2">
            <div className="text-2xl font-bold tabular-nums">{formatPace(plan.paces.race)}</div>
            <div className="text-[11px] uppercase tracking-wide text-emerald-50">race pace</div>
          </div>
        </div>
      </div>
      <div className="mt-5 print:hidden">
        <div className="h-2 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-white" style={{ width: `${Math.round(info.progress * 100)}%` }} />
        </div>
        <p className="mt-1 text-xs text-emerald-50">{Math.round(info.progress * 100)}% of the plan done</p>
      </div>
      <div className="mt-5 flex flex-wrap gap-2 print:hidden">
        {shared ? (
          <button type="button" onClick={onMakeOwn} className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
            Make my own plan
          </button>
        ) : (
          <>
            <WhatsAppButton text={planShareText(plan, planLink(siteUrl, inputs))} label="Share my plan" variant="light" />
            <button type="button" onClick={onEdit} className="rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold ring-1 ring-white/40 hover:bg-white/25">
              Edit details
            </button>
          </>
        )}
        <button type="button" onClick={print} title="Choose “Save as PDF” as the printer" className="rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold ring-1 ring-white/40 hover:bg-white/25">
          Download PDF
        </button>
        <button type="button" onClick={print} className="rounded-xl bg-white/15 px-3.5 py-2 text-sm font-semibold ring-1 ring-white/40 hover:bg-white/25">
          Print
        </button>
      </div>
    </div>
  );
}

type PlanTab = "overview" | "weekly" | "daily" | "exercise" | "stretching" | "diet";

const PLAN_TABS: { id: PlanTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "weekly", label: "Weekly" },
  { id: "daily", label: "Daily" },
  { id: "exercise", label: "Strength" },
  { id: "stretching", label: "Stretching" },
  { id: "diet", label: "Diet" },
];

export default function PlanView({
  plan,
  inputs,
  todayIso,
  siteUrl,
  shared = false,
  onEdit,
  onChange,
  onMakeOwn,
}: {
  plan: Plan;
  inputs: RunnerInputs;
  todayIso: string;
  siteUrl: string;
  shared?: boolean;
  onEdit: () => void;
  onChange: (i: RunnerInputs) => void;
  onMakeOwn: () => void;
}) {
  const info = todayInfo(plan, todayIso);
  const [tab, setTab] = useState<PlanTab>("overview");
  const [week, setWeek] = useState(Math.max(1, info.week));
  const [diet, setDiet] = useState<DietType>(inputs.diet);

  const pickWeek = (w: number) => {
    setWeek(w);
    setTab("daily");
  };

  return (
    <div className="space-y-6">
      <Hero plan={plan} inputs={inputs} todayIso={todayIso} siteUrl={siteUrl} shared={shared} onEdit={onEdit} onMakeOwn={onMakeOwn} />
      <p className="-mt-3 text-xs text-stone-500 print:hidden">To download a PDF, press Download PDF and choose “Save as PDF” in the print window.</p>

      <Messages messages={plan.messages} />

      <div className="print:hidden">
        <TodayCard plan={plan} inputs={inputs} todayIso={todayIso} siteUrl={siteUrl} />
      </div>
      {plan.summary.shortNotice && (
        <div className="print:hidden">
          <RacePlanCard plan={plan} inputs={inputs} highlight />
          <div className="mt-6">
            <RaceDayGuideCard plan={plan} inputs={inputs} highlight />
          </div>
        </div>
      )}

      {/* Screen: tabs */}
      <div className="print:hidden">
        <nav aria-label="Plan sections" className="sticky top-0 z-10 -mx-4 overflow-x-auto bg-stone-50/90 px-4 py-2 backdrop-blur sm:mx-0 sm:px-0">
          <div role="tablist" className="inline-flex gap-1 rounded-xl border border-stone-200 bg-white p-1 shadow-sm">
            {PLAN_TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${tab === t.id ? "bg-emerald-700 text-white" : "text-stone-700 hover:bg-stone-100"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </nav>
        <div className="mt-4 space-y-6">
          {tab === "overview" && (
            <>
              <SummaryCard plan={plan} inputs={inputs} onChange={onChange} />
              <PaceTable plan={plan} />
              <HrZonesCard plan={plan} />
              <RaceNumbersCard plan={plan} />
              {!plan.summary.shortNotice && <RacePlanCard plan={plan} inputs={inputs} />}
              {!plan.summary.shortNotice && <RaceDayGuideCard plan={plan} inputs={inputs} />}
            </>
          )}
          {tab === "weekly" && <WeeklyView plan={plan} onPickWeek={pickWeek} currentWeek={info.week} />}
          {tab === "daily" && <DailyView plan={plan} inputs={inputs} week={week} setWeek={setWeek} siteUrl={siteUrl} />}
          {tab === "exercise" && <ExerciseView plan={plan} inputs={inputs} />}
          {tab === "stretching" && <StretchingView />}
          {tab === "diet" && <DietView plan={plan} inputs={inputs} diet={diet} setDiet={setDiet} />}
        </div>
      </div>

      {/* Print: everything, in order */}
      <div className="hidden space-y-8 print:block">
        <SummaryCard plan={plan} inputs={inputs} onChange={onChange} />
        <PaceTable plan={plan} />
        <HrZonesCard plan={plan} />
        <RaceNumbersCard plan={plan} />
        <div className="page-break">
          <RacePlanCard plan={plan} inputs={inputs} />
        </div>
        <div className="page-break">
          <RaceDayGuideCard plan={plan} inputs={inputs} />
        </div>
        <div className="page-break">
          <WeeklyView plan={plan} onPickWeek={() => {}} />
        </div>
        <div className="page-break">
          <ExerciseView plan={plan} inputs={inputs} />
        </div>
        <StretchingView />
        <div className="page-break">
          <DietView plan={plan} inputs={inputs} diet={inputs.diet} setDiet={() => {}} printAll />
        </div>
        <div className="page-break">
          <DailyView plan={plan} inputs={inputs} week={1} setWeek={() => {}} printAll />
        </div>
      </div>

      <SafetyNote />
    </div>
  );
}

export function SafetyNote() {
  return (
    <footer className="avoid-break rounded-xl border border-stone-300 bg-stone-100 p-4 text-sm text-stone-800 print:bg-white">
      <p className="font-semibold">Safety note</p>
      <p className="mt-1">{SAFETY_NOTE}</p>
    </footer>
  );
}

