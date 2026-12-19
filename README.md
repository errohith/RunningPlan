# RunningPlan

A web app where a runner enters their details and gets a personal plan:

- a week-by-week, day-by-day running plan with training paces
- a strength and mobility routine (2 days a week)
- a warm-up and stretching routine for every run
- a diet plan with Indian foods (Vegetarian, Eggetarian, Non-vegetarian), by day type, with race-week guidance
- heart-rate zones (Karvonen with resting HR, otherwise % of max; max HR from Tanaka 208 − 0.7 × age if not given), effort (RPE) and step-by-step instructions for every session
- a "today's workout" card, a daily motivational quote, and WhatsApp sharing (today's workout, the plan link, the quote)

Inputs stay in the browser (localStorage). There is no login and nothing is sent to a server.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests for pace math, plan rules and diet
npm run build
```

## Layout

- `lib/` – pure TypeScript plan logic, no React
  - `pace.ts` – time/pace parsing, Riegel estimate, training paces, realism check
  - `plan.ts` – weekly volumes, week layout, sessions, safety rules
  - `diet.ts` – meals by diet and day type, foods to avoid, Mifflin-St Jeor estimate, hydration
  - `routines.ts` – warm-up, stretches, strength and mobility
  - `effort.ts` – heart-rate zones, effort targets, session purpose
  - `workout.ts` – step-by-step workout details and fueling
  - `quotes.ts` – daily quote (original lines, one per local date)
  - `share.ts` – WhatsApp text and plan share links (`/?plan=…`, health notes and foods to avoid are left out)
- `components/` – input form, plan view, day card
- `tests/` – Vitest unit tests

## Main rules

- Target pace = target time ÷ distance. Current fitness from a recent race with Riegel (T2 = T1 × (D2/D1)^1.06).
- Realism check compares finish times. More than about 10% faster than the estimate (scaled down for plans under 12 weeks) is flagged with a suggested target; the runner chooses which one to train for. Without a recent race the check is skipped and the app says why.
- Without a target or race result, paces are typical for the runner's level and the app tells them to go by effort.
- Weekly distance grows at most 10% (5% with an injury); every 4th week is about 25% lighter; taper is 1 week for 5K/10K, 2 for a half, 3 for a marathon.
- At least one full rest day each week, no hard sessions on back-to-back days (also across weeks), strength on non-run days where possible, otherwise after an easy run, never on a hard day.
- Injury or health condition: medical clearance message, no speed work, lower peak.
- Under 18: coach or parent guidance message, and no marathon plan.
- Race date too soon for the distance and level: a message with a shorter distance or a later date.
- PDF: the Download PDF and Print buttons open the browser print dialog; a print stylesheet prints every section.
