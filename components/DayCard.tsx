"use client";

import { Chip, WhatsAppButton } from "@/components/ui";
import { DAY_NAMES, formatDisplayDate } from "@/lib/dates";
import { DIET_LABEL, mealsFor } from "@/lib/diet";
import { formatPaceRange } from "@/lib/pace";
import { workoutShareText } from "@/lib/share";
import type { DayPlan, DietType, SessionType } from "@/lib/types";

export const TYPE_STYLE: Record<SessionType, string> = {
  Easy: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Recovery: "bg-teal-50 text-teal-800 border-teal-200",
  Long: "bg-sky-50 text-sky-800 border-sky-200",
  Tempo: "bg-amber-50 text-amber-800 border-amber-200",
  Intervals: "bg-orange-50 text-orange-800 border-orange-200",
  Strength: "bg-violet-50 text-violet-800 border-violet-200",
  Rest: "bg-stone-100 text-stone-600 border-stone-200",
  Race: "bg-rose-50 text-rose-800 border-rose-200",
};

export const TYPE_ACCENT: Record<SessionType, string> = {
  Easy: "bg-emerald-500",
  Recovery: "bg-teal-500",
  Long: "bg-sky-500",
  Tempo: "bg-amber-500",
  Intervals: "bg-orange-500",
  Strength: "bg-violet-500",
  Rest: "bg-stone-300",
  Race: "bg-rose-500",
};

const TYPE_LABEL: Record<SessionType, string> = {
  Easy: "Easy run",
  Recovery: "Recovery run",
  Long: "Long run",
  Tempo: "Tempo run",
  Intervals: "Intervals",
  Strength: "Strength and mobility",
  Rest: "Rest",
  Race: "Race day",
};

export function typeLabel(t: SessionType): string {
  return TYPE_LABEL[t];
}

function foodLine(diet: DietType, day: DayPlan, avoidFoods?: string): string {
  const meals = mealsFor(diet, day.dayKind, avoidFoods);
  const pick = (i: number) => meals[i].main ?? "choose a substitute you tolerate";
  if (day.type === "Rest" || day.type === "Strength") return `Breakfast: ${pick(1)} | Dinner: ${pick(5)}`;
  return `Pre-run: ${pick(0)} | Post-run: ${pick(1)}`;
}

export function EffortChips({ day }: { day: DayPlan }) {
  if (!day.pace && day.type !== "Strength") return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {day.distanceKm > 0 && <Chip label="Distance" value={`${day.distanceKm} km`} tone="emerald" />}
      {day.pace && <Chip label="Pace /km" value={formatPaceRange(day.pace)} tone="sky" />}
      {day.hr && <Chip label="Heart rate" value={`${day.hr.low}–${day.hr.high} bpm`} tone="rose" />}
      {day.rpe && <Chip label="Effort" value={`${day.rpe[0]}–${day.rpe[1]} / 10`} tone="amber" />}
      {!day.pace && <Chip label="Time" value={`about ${day.durationMin} min`} />}
    </div>
  );
}

export function Steps({ day }: { day: DayPlan }) {
  if (!day.steps?.length) return null;
  return (
    <ol className="space-y-2">
      {day.steps.map((s, i) => (
        <li key={i} className="grid gap-x-3 text-sm sm:grid-cols-[6.5rem_1fr]">
          <span className="font-medium text-stone-500">{s.label}</span>
          <span>{s.text}</span>
        </li>
      ))}
    </ol>
  );
}

export default function DayCard({
  day,
  diet,
  avoidFoods,
  siteUrl,
  compact = false,
}: {
  day: DayPlan;
  diet: DietType;
  avoidFoods?: string;
  siteUrl?: string;
  compact?: boolean;
}) {
  const diets: DietType[] = diet === "egg" ? ["veg", "egg", "nonveg"] : ["veg", "nonveg"];
  return (
    <article className="avoid-break overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className={`h-1.5 ${TYPE_ACCENT[day.type]}`} />
      <div className="space-y-4 p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
              Week {day.week} · {DAY_NAMES[day.dayIndex]} · {formatDisplayDate(day.date)}
            </p>
            <h4 className="mt-0.5 text-lg font-semibold">
              {typeLabel(day.type)}
              {day.distanceKm > 0 && <span className="text-stone-500"> · {day.distanceKm} km</span>}
              {day.pace && <span className="text-sm font-normal text-stone-500"> · about {day.durationMin} min</span>}
            </h4>
          </div>
          {siteUrl && day.type !== "Rest" && <WhatsAppButton text={workoutShareText(day, siteUrl)} label="Share" variant="outline" className="!px-2.5 !py-1.5 text-xs" />}
        </header>
        {day.purpose && <p className="text-sm text-stone-600">{day.purpose}</p>}
        <EffortChips day={day} />
        <Steps day={day} />
        {day.talk && (
          <p className="text-sm">
            <span className="font-medium">Talk test: </span>
            {day.talk}
          </p>
        )}
        {day.fueling && <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">{day.fueling}</p>}
        {!compact && (
          <div className="space-y-1 border-t border-stone-100 pt-3 text-sm">
            {diets.map((d) => (
              <p key={d}>
                <span className="font-medium text-stone-500">Food ({DIET_LABEL[d]}): </span>
                {foodLine(d, day, avoidFoods)}
              </p>
            ))}
          </div>
        )}
        <p className="text-sm text-stone-600">
          <span className="font-medium text-stone-700">Note: </span>
          {day.note}
        </p>
      </div>
    </article>
  );
}
