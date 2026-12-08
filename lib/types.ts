export type Level = "beginner" | "intermediate" | "advanced";
export type GoalDistance = "5k" | "10k" | "half" | "full";
export type Gender = "male" | "female" | "other";
export type DietType = "veg" | "egg" | "nonveg";
export type PlanWeeksOption = 4 | 8 | 12 | 16 | 20;

/** 0 = Monday ... 6 = Sunday */
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface RecentRace {
  distanceKm: number;
  /** hh:mm:ss or mm:ss */
  time: string;
}

export interface RunnerInputs {
  name: string;
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  level: Level;
  goal: GoalDistance;
  /** Either a race date (YYYY-MM-DD) or a plan length in weeks. */
  raceDate?: string;
  planWeeks?: PlanWeeksOption;
  runDays: number;
  diet: DietType;

  targetTime?: string;
  targetPace?: string;
  recentRace?: RecentRace;
  currentWeeklyKm?: number;
  longestRunKm?: number;
  longRunDay?: DayIndex;
  injuries?: string;
  avoidFoods?: string;

  /** When the realism check flags the target, the runner can choose to train for the suggested target. */
  useSuggestedTarget?: boolean;
}

export type SessionType =
  | "Easy"
  | "Tempo"
  | "Intervals"
  | "Long"
  | "Recovery"
  | "Strength"
  | "Rest"
  | "Race";

export type DayKind = "easy" | "hard" | "rest";

export interface PaceRange {
  /** seconds per km, faster end */
  fast: number;
  /** seconds per km, slower end */
  slow: number;
}

export interface TrainingPaces {
  easy: PaceRange;
  long: PaceRange;
  tempo: PaceRange;
  intervals: PaceRange;
  recovery: PaceRange;
  race: number;
}

export interface DayPlan {
  week: number;
  dayIndex: DayIndex;
  date: string; // YYYY-MM-DD
  type: SessionType;
  distanceKm: number;
  /** estimated minutes for runs, fixed minutes for strength */
  durationMin: number;
  pace?: PaceRange;
  /** Run structure, e.g. "2 km easy, 4 km at tempo pace, 1 km easy" */
  structure?: string;
  /** True when a strength session is added after an easy run. */
  strengthAfterRun: boolean;
  warmup?: string;
  cooldown?: string;
  note: string;
  dayKind: DayKind;
}

export type WeekPhase = "build" | "lighter" | "taper" | "race";

export interface WeekPlan {
  week: number;
  phase: WeekPhase;
  startDate: string;
  days: DayPlan[];
  totalKm: number;
}

export type MessageLevel = "info" | "warning" | "blocker";

export interface PlanMessage {
  level: MessageLevel;
  title: string;
  text: string;
}

export type RealismStatus = "realistic" | "ambitious" | "skipped-no-race" | "no-target";

export interface RealismCheck {
  status: RealismStatus;
  text: string;
  /** seconds; present when the target is flagged */
  suggestedTargetSec?: number;
  /** fraction (0.12 = 12% faster than the current estimate) */
  improvement?: number;
}

export type PaceSource = "target" | "suggested-target" | "recent-race" | "level-default";

export interface PlanSummary {
  name: string;
  goal: GoalDistance;
  goalKm: number;
  raceDate: string;
  startDate: string;
  weeks: number;
  targetTimeSec?: number;
  targetPaceSec?: number;
  currentEstimateSec?: number;
  currentEstimatePaceSec?: number;
  realism: RealismCheck;
  paceSource: PaceSource;
  conservative: boolean;
}

export interface Plan {
  summary: PlanSummary;
  paces: TrainingPaces;
  weeks: WeekPlan[];
  messages: PlanMessage[];
}

export interface PlanResult {
  plan?: Plan;
  /** Messages are always present; a blocker means no plan was made. */
  messages: PlanMessage[];
}
