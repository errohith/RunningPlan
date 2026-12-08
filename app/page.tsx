"use client";

import { useEffect, useMemo, useState } from "react";
import InputForm from "@/components/InputForm";
import PlanView, { Messages, SafetyNote } from "@/components/PlanView";
import { generatePlan } from "@/lib/plan";
import { clearInputs, loadInputs, saveInputs } from "@/lib/storage";
import type { RunnerInputs } from "@/lib/types";

export default function Home() {
  const [loaded, setLoaded] = useState(false);
  const [inputs, setInputs] = useState<RunnerInputs | undefined>();
  const [editing, setEditing] = useState(true);

  useEffect(() => {
    const saved = loadInputs();
    if (saved) {
      setInputs(saved);
      setEditing(false);
    }
    setLoaded(true);
  }, []);

  const result = useMemo(() => (inputs ? generatePlan(inputs) : undefined), [inputs]);

  const update = (next: RunnerInputs) => {
    setInputs(next);
    saveInputs(next);
  };

  const submit = (next: RunnerInputs) => {
    update(next);
    setEditing(false);
    window.scrollTo({ top: 0 });
  };

  const startOver = () => {
    clearInputs();
    setInputs(undefined);
    setEditing(true);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 print:max-w-none print:p-0">
      <header className="mb-6 flex items-center justify-between gap-3 print:hidden">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Running Plan</p>
          {editing && <p className="mt-1 text-stone-600">Enter your details to get a week-by-week running, strength, stretching and diet plan.</p>}
        </div>
        {inputs && (
          <button type="button" onClick={startOver} className="shrink-0 text-sm text-stone-500 underline underline-offset-2 hover:text-stone-800">
            Start over
          </button>
        )}
      </header>

      {!loaded ? null : editing || !result ? (
        <>
          <InputForm initial={inputs} onSubmit={submit} />
          <p className="mt-6 text-xs text-stone-500">Your details stay in this browser only. Nothing is sent to a server.</p>
          <div className="mt-6">
            <SafetyNote />
          </div>
        </>
      ) : result.plan ? (
        <PlanView plan={result.plan} inputs={inputs!} onEdit={() => setEditing(true)} onChange={update} />
      ) : (
        <div className="space-y-6">
          <Messages messages={result.messages} />
          <button type="button" onClick={() => setEditing(true)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">
            Change details
          </button>
          <SafetyNote />
        </div>
      )}
    </main>
  );
}
