import { DAY_NAMES, formatDisplayDate } from "@/lib/dates";
import { DIET_LABEL, mealsFor } from "@/lib/diet";
import { formatPaceRange } from "@/lib/pace";
import { STRENGTH } from "@/lib/routines";
import type { DayPlan, DietType, Level, SessionType } from "@/lib/types";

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

export default function DayCard({ day, level, diet, avoidFoods }: { day: DayPlan; level: Level; diet: DietType; avoidFoods?: string }) {
  const diets: DietType[] = diet === "egg" ? ["veg", "egg", "nonveg"] : ["veg", "nonveg"];
  const isRunDay = day.pace !== undefined;
  const showStrength = day.type === "Strength" || day.strengthAfterRun;
  return (
    <article className="avoid-break rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-semibold">
          Week {day.week} – {DAY_NAMES[day.dayIndex]} – {typeLabel(day.type)}
        </h4>
        <span className="text-xs text-stone-500">{formatDisplayDate(day.date)}</span>
      </header>
      <dl className="mt-3 space-y-1.5 text-sm">
        {isRunDay && (
          <div className="flex flex-wrap gap-x-4">
            <span>
              <span className="text-stone-500">Distance:</span> {day.distanceKm} km
            </span>
            <span>
              <span className="text-stone-500">Pace:</span> {formatPaceRange(day.pace!)} min/km
            </span>
            <span>
              <span className="text-stone-500">Time:</span> about {day.durationMin} min
            </span>
          </div>
        )}
        {day.warmup && <Row label="Before">{day.warmup}</Row>}
        {isRunDay && day.structure && <Row label="Run">{day.structure}</Row>}
        {day.cooldown && <Row label="After">{day.cooldown}</Row>}
        {showStrength && (
          <Row label="Strength">
            {day.strengthAfterRun ? "After the run: " : ""}
            {STRENGTH.map((s) => `${s.name} ${s.dose[level]}`).join(", ")}. Then hip circles, cat-cow and world&apos;s greatest stretch.
          </Row>
        )}
        {diets.map((d) => (
          <Row key={d} label={`Food (${DIET_LABEL[d]})`}>
            {foodLine(d, day, avoidFoods)}
          </Row>
        ))}
        <Row label="Note">{day.note}</Row>
      </dl>
    </article>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 sm:grid-cols-[9.5rem_1fr]">
      <dt className="text-stone-500">{label}:</dt>
      <dd>{children}</dd>
    </div>
  );
}
