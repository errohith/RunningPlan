"use client";

import { useEffect, useMemo, useState } from "react";
import InputForm from "@/components/InputForm";
import PlanView, { Messages, SafetyNote } from "@/components/PlanView";
import QuoteCard from "@/components/QuoteCard";
import { WhatsAppButton } from "@/components/ui";
import { parseDate, todayIso as localTodayIso } from "@/lib/dates";
import { generatePlan } from "@/lib/plan";
import { decodeInputs } from "@/lib/share";
import { clearInputs, loadInputs, saveInputs } from "@/lib/storage";
import type { RunnerInputs } from "@/lib/types";

const FEATURES = [
  { title: "Running plan", text: "Week by week and day by day, with pace, heart rate and effort for every session." },
  { title: "Strength and stretching", text: "Warm-up before every run, stretching after, and two strength sessions a week." },
  { title: "Indian diet plan", text: "Vegetarian, eggetarian or non-vegetarian meals for easy, hard and rest days." },
];

export default function Home() {
  const [loaded, setLoaded] = useState(false);
  const [inputs, setInputs] = useState<RunnerInputs | undefined>();
  const [sharedInputs, setSharedInputs] = useState<RunnerInputs | undefined>();
  const [editing, setEditing] = useState(true);
  const [today, setToday] = useState("");
  const [siteUrl, setSiteUrl] = useState("");

  useEffect(() => {
    setToday(localTodayIso());
    setSiteUrl(window.location.origin);
    const token = new URLSearchParams(window.location.search).get("plan");
    const shared = token ? decodeInputs(token) : undefined;
    if (shared) setSharedInputs(shared);
    const saved = loadInputs();
    if (saved) {
      setInputs(saved);
      setEditing(false);
    }
    setLoaded(true);
  }, []);

  const todayDate = useMemo(() => (today ? parseDate(today) : undefined), [today]);
  const active = sharedInputs ?? inputs;
  const result = useMemo(() => (active && todayDate ? generatePlan(active, todayDate) : undefined), [active, todayDate]);

  const update = (next: RunnerInputs) => {
    if (sharedInputs) {
      setSharedInputs(next);
      return;
    }
    setInputs(next);
    saveInputs(next);
  };

  const submit = (next: RunnerInputs) => {
    setInputs(next);
    saveInputs(next);
    setEditing(false);
    window.scrollTo({ top: 0 });
  };

  const leaveShared = () => {
    setSharedInputs(undefined);
    window.history.replaceState(null, "", window.location.pathname);
    if (!inputs) setEditing(true);
    window.scrollTo({ top: 0 });
  };

  const startOver = () => {
    clearInputs();
    setInputs(undefined);
    setEditing(true);
  };

  const showPlan = Boolean(sharedInputs) || (!editing && Boolean(inputs));

  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8 print:max-w-none print:p-0">
      <header className="mb-5 flex items-center justify-between gap-3 print:hidden">
        <button type="button" onClick={() => (sharedInputs ? leaveShared() : inputs && setEditing(false))} className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-700 text-white">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="14" cy="4" r="2" />
              <path d="M8 21l3-6 3 2v4M6 12l3-3 4 1 3 3 3 1" />
            </svg>
          </span>
          <span className="text-base font-bold tracking-tight">Running Plan</span>
        </button>
        {inputs && !sharedInputs && (
          <button type="button" onClick={startOver} className="shrink-0 text-sm text-stone-500 underline underline-offset-2 hover:text-stone-800">
            Start over
          </button>
        )}
      </header>

      {!loaded || !today ? null : (
        <div className="space-y-6">
          <QuoteCard todayIso={today} siteUrl={siteUrl} />

          {showPlan && result?.plan ? (
            <>
              {sharedInputs && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 print:hidden">
                  You are viewing a plan someone shared with you. It is not saved on this device.{" "}
                  <button type="button" onClick={leaveShared} className="font-semibold underline underline-offset-2">
                    Make your own plan
                  </button>
                </div>
              )}
              <PlanView
                key={sharedInputs ? "shared" : "mine"}
                plan={result.plan}
                inputs={active!}
                todayIso={today}
                siteUrl={siteUrl}
                shared={Boolean(sharedInputs)}
                onEdit={() => setEditing(true)}
                onChange={update}
                onMakeOwn={leaveShared}
              />
            </>
          ) : showPlan && result ? (
            <div className="space-y-6">
              <Messages messages={result.messages} />
              <button type="button" onClick={sharedInputs ? leaveShared : () => setEditing(true)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">
                Change details
              </button>
              <SafetyNote />
            </div>
          ) : (
            <>
              {!inputs && (
                <section className="rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 p-6 text-white shadow-md sm:p-8">
                  <h1 className="text-3xl font-bold leading-tight sm:text-4xl">Your personal running plan, free</h1>
                  <p className="mt-2 max-w-2xl text-emerald-50">
                    5K to full marathon. Tell us about yourself and get a plan built around your level, your days and your goal, with safe weekly increases and rest built in.
                  </p>
                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    {FEATURES.map((f) => (
                      <div key={f.title} className="rounded-2xl bg-white/15 p-4">
                        <h2 className="font-semibold">{f.title}</h2>
                        <p className="mt-1 text-sm text-emerald-50">{f.text}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 flex flex-wrap gap-2">
                    <a href="#details" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
                      Make my plan
                    </a>
                    <WhatsAppButton text={`Make a free personal running plan (5K to marathon): ${siteUrl}`} label="Share with friends" variant="light" />
                  </div>
                </section>
              )}
              <div id="details" className="scroll-mt-4">
                <h2 className="mb-3 text-xl font-semibold tracking-tight">{inputs ? "Edit your details" : "Your details"}</h2>
                <InputForm initial={inputs} onSubmit={submit} />
              </div>
              <p className="text-xs text-stone-500">Your details stay in this browser only. Nothing is sent to a server.</p>
              <SafetyNote />
            </>
          )}
        </div>
      )}
    </main>
  );
}
