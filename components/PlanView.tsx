"use client";

import { useState } from "react";
import DayCard, { TYPE_STYLE } from "@/components/DayCard";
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
import { EFFORT_DESCRIPTIONS, GOAL_LABEL, formatPace, formatPaceRange, formatTime } from "@/lib/pace";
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

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`print-section rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 print:border-0 print:p-0 print:shadow-none ${className}`}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SummaryCard({ plan, inputs, onChange }: { plan: Plan; inputs: RunnerInputs; onChange: (i: RunnerInputs) => void }) {
  const s = plan.summary;
  const r = s.realism;
  const rows: [string, string][] = [
    ["Goal", GOAL_LABEL[s.goal]],
    ["Race date", formatDisplayDate(s.raceDate)],
    ["Plan length", `${s.weeks} weeks, from ${formatDisplayDate(s.startDate)}`],
    [
      "Target pace",
      s.targetPaceSec !== undefined ? `${formatPace(s.targetPaceSec)} min/km (${formatTime(s.targetTimeSec!)})` : "No target – aim to finish safely",
    ],
    [
      "Current estimate",
      s.currentEstimateSec !== undefined ? `${formatTime(s.currentEstimateSec)} (${formatPace(s.currentEstimatePaceSec!)} min/km)` : "No recent race given",
    ],
    ["Paces based on", PACE_SOURCE_LABEL[s.paceSource]],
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
    ["Easy run", plan.paces.easy, EFFORT_DESCRIPTIONS.easy],
    ["Long run", plan.paces.long, EFFORT_DESCRIPTIONS.long],
    ["Tempo run", plan.paces.tempo, EFFORT_DESCRIPTIONS.tempo],
    ["Intervals", plan.paces.intervals, EFFORT_DESCRIPTIONS.intervals],
    ["Recovery run", plan.paces.recovery, EFFORT_DESCRIPTIONS.recovery],
  ] as const;
  return (
    <Card title="Training paces">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead className="text-stone-500">
            <tr>
              <th className="py-2 pr-4 font-medium">Session</th>
              <th className="py-2 pr-4 font-medium">Pace (min/km)</th>
              <th className="py-2 font-medium">How it should feel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map(([name, range, feel]) => (
              <tr key={name}>
                <td className="py-2 pr-4 font-medium">{name}</td>
                <td className="py-2 pr-4 tabular-nums whitespace-nowrap">{formatPaceRange(range)}</td>
                <td className="py-2 text-stone-700">{feel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {plan.summary.paceSource === "level-default" && (
        <p className="mt-3 text-sm text-stone-600">These paces are a starting point for your level. Go by effort first and adjust after a couple of weeks.</p>
      )}
    </Card>
  );
}

function WeeklyView({ plan, onPickWeek }: { plan: Plan; onPickWeek: (w: number) => void }) {
  return (
    <Card title="Weekly view">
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
              <tr key={w.week}>
                <td className="py-2 pr-2 align-top">
                  <button type="button" onClick={() => onPickWeek(w.week)} className="text-left font-semibold text-emerald-800 underline-offset-2 hover:underline print:no-underline print:text-stone-900">
                    {w.week}
                  </button>
                  <div className="text-[11px] text-stone-500">{PHASE_LABEL[w.phase]}</div>
                </td>
                {w.days.map((d) => (
                  <td key={d.dayIndex} className="px-1 py-2 align-top">
                    <div className={`rounded-md border px-1.5 py-1 ${TYPE_STYLE[d.type]}`}>
                      <div className="font-medium leading-tight">{d.type}</div>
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
      <p className="mt-3 text-sm text-stone-600 print:hidden">Select a week number to see each day in detail.</p>
    </Card>
  );
}

function DailyView({ plan, inputs, week, setWeek, printAll }: { plan: Plan; inputs: RunnerInputs; week: number; setWeek: (w: number) => void; printAll?: boolean }) {
  const weeks = printAll ? plan.weeks : plan.weeks.filter((w) => w.week === week);
  return (
    <Card title="Daily view">
      {!printAll && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button type="button" disabled={week <= 1} onClick={() => setWeek(week - 1)} className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm disabled:opacity-40">
            Previous
          </button>
          <select aria-label="Week" className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm" value={week} onChange={(e) => setWeek(Number(e.target.value))}>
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
            <h3 className="mb-2 text-sm font-semibold text-stone-600">
              Week {w.week} · {PHASE_LABEL[w.phase]} · {w.totalKm} km · from {formatDisplayDate(w.startDate)}
            </h3>
            <div className="grid gap-3 lg:grid-cols-2">
              {w.days.map((d) => (
                <DayCard key={d.date} day={d} level={inputs.level} diet={inputs.diet} avoidFoods={inputs.avoidFoods} />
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
  const race = raceWeekGuidance(plan.summary.goal);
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

export default function PlanView({ plan, inputs, onEdit, onChange }: { plan: Plan; inputs: RunnerInputs; onEdit: () => void; onChange: (i: RunnerInputs) => void }) {
  const [tab, setTab] = useState<Tab>("weekly");
  const [week, setWeek] = useState(1);
  const [diet, setDiet] = useState<DietType>(inputs.diet);

  const print = () => window.print();
  const pickWeek = (w: number) => {
    setWeek(w);
    setTab("daily");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{plan.summary.name}&apos;s plan</h1>
          <p className="text-sm text-stone-600">
            {GOAL_LABEL[plan.summary.goal]} · {plan.summary.weeks} weeks · race day {formatDisplayDate(plan.summary.raceDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={onEdit} className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
            Edit details
          </button>
          <button type="button" onClick={print} className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm" title="Choose “Save as PDF” as the printer">
            Download PDF
          </button>
          <button type="button" onClick={print} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">
            Print
          </button>
        </div>
      </div>
      <p className="text-xs text-stone-500 print:hidden">To download, choose “Save as PDF” in the print window.</p>

      <Messages messages={plan.messages} />
      <SummaryCard plan={plan} inputs={inputs} onChange={onChange} />
      <PaceTable plan={plan} />

      {/* Screen: tabs */}
      <div className="print:hidden">
        <nav aria-label="Plan sections" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div role="tablist" className="inline-flex gap-1 rounded-xl border border-stone-200 bg-white p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${tab === t.id ? "bg-stone-900 text-white" : "text-stone-700 hover:bg-stone-100"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </nav>
        <div className="mt-4">
          {tab === "weekly" && <WeeklyView plan={plan} onPickWeek={pickWeek} />}
          {tab === "daily" && <DailyView plan={plan} inputs={inputs} week={week} setWeek={setWeek} />}
          {tab === "exercise" && <ExerciseView plan={plan} inputs={inputs} />}
          {tab === "stretching" && <StretchingView />}
          {tab === "diet" && <DietView plan={plan} inputs={inputs} diet={diet} setDiet={setDiet} />}
        </div>
      </div>

      {/* Print: everything, in order */}
      <div className="hidden space-y-8 print:block">
        <WeeklyView plan={plan} onPickWeek={() => {}} />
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

