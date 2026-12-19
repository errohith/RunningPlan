"use client";

import { WhatsAppButton } from "@/components/ui";
import { formatDisplayDate } from "@/lib/dates";
import { quoteForDate } from "@/lib/quotes";
import { quoteShareText } from "@/lib/share";

export default function QuoteCard({ todayIso, siteUrl }: { todayIso: string; siteUrl: string }) {
  const quote = quoteForDate(todayIso);
  return (
    <figure className="relative overflow-hidden rounded-3xl border border-amber-200/70 bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50 p-5 shadow-sm sm:p-6 print:hidden">
      <div aria-hidden="true" className="pointer-events-none absolute right-4 top-1 select-none font-serif text-8xl leading-none text-amber-200/80">
        “
      </div>
      <figcaption className="relative text-xs font-semibold uppercase tracking-widest text-amber-800">Today&apos;s motivation · {formatDisplayDate(todayIso)}</figcaption>
      <blockquote className="relative mt-2 text-xl font-semibold leading-snug text-stone-900 sm:text-2xl">{quote}</blockquote>
      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-stone-600">A new line every day.</p>
        <WhatsAppButton text={quoteShareText(quote, siteUrl)} label="Share on WhatsApp" variant="outline" />
      </div>
    </figure>
  );
}
