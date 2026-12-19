"use client";

import { whatsappUrl } from "@/lib/share";

/** A simple chat-bubble icon (not the WhatsApp logo). */
export function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
      <path d="M9 10h.01M12 10h.01M15 10h.01" />
    </svg>
  );
}

export function WhatsAppButton({ text, label, variant = "solid", className = "" }: { text: string; label: string; variant?: "solid" | "outline" | "light"; className?: string }) {
  const style =
    variant === "solid"
      ? "bg-[#25D366] text-white hover:bg-[#1ebe5b]"
      : variant === "light"
        ? "bg-white/15 text-white ring-1 ring-white/40 hover:bg-white/25"
        : "border border-[#25D366] text-[#128C7E] bg-white hover:bg-green-50";
  return (
    <a
      href={whatsappUrl(text)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold print:hidden ${style} ${className}`}
    >
      <WhatsAppIcon />
      {label}
    </a>
  );
}

export function Chip({ label, value, tone = "stone" }: { label: string; value: string; tone?: "stone" | "emerald" | "rose" | "sky" | "amber" }) {
  const tones = {
    stone: "bg-stone-100 text-stone-800",
    emerald: "bg-emerald-50 text-emerald-900",
    rose: "bg-rose-50 text-rose-900",
    sky: "bg-sky-50 text-sky-900",
    amber: "bg-amber-50 text-amber-900",
  } as const;
  return (
    <div className={`rounded-xl px-3 py-2 ${tones[tone]}`}>
      <div className="text-[11px] font-medium uppercase tracking-wide opacity-70">{label}</div>
      <div className="text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}

export function Card({ title, subtitle, children, className = "", action }: { title?: string; subtitle?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={`print-section rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-6 print:border-0 print:p-0 print:shadow-none ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-semibold tracking-tight">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
