import type { RunnerInputs } from "./types";

const KEY = "running-plan:inputs:v1";

export function loadInputs(): RunnerInputs | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RunnerInputs) : undefined;
  } catch {
    return undefined;
  }
}

export function saveInputs(inputs: RunnerInputs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(inputs));
  } catch {
    // Storage can be full or blocked; the plan still works for this visit.
  }
}

export function clearInputs(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
