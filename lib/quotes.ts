/**
 * Daily motivation. Original lines written for this app, so there are no
 * misattributed quotes. One is picked per calendar day (the runner's local
 * date), so everyone sees the same line on the same day and it changes at
 * midnight.
 */
export const QUOTES: string[] = [
  "The run you almost skipped is the one that counts the most.",
  "Slow miles still move you forward.",
  "You do not need to feel ready. You need to lace up.",
  "Every finish line starts with a first easy kilometre.",
  "Consistency beats intensity, week after week.",
  "Run the mile you are in.",
  "Your pace today is not your pace forever.",
  "Rest is training too. Recover like you mean it.",
  "Strong legs are built on easy days.",
  "Small steps, every day, add up to big distances.",
  "The hardest part of the run is the first five minutes. You can do five minutes.",
  "Be proud of showing up, whatever the watch says.",
  "Choose the run now, and thank yourself on race day.",
  "Breathe, relax your shoulders, and keep going.",
  "Progress hides in the runs that feel ordinary.",
  "You are one run away from a better mood.",
  "Earn the long run on Sunday with patience on Tuesday.",
  "Hills are just strength training with a view.",
  "Trust the plan. Trust the process. Trust yourself.",
  "A bad run is still a run. Tomorrow is another chance.",
  "You are stronger than the voice that says stop.",
  "Every kilometre is a conversation with yourself. Make it a kind one.",
  "Race day is the reward. Training days are the gift.",
  "Go easy today so you can go hard when it matters.",
  "The early alarm is a promise you keep to yourself.",
  "Comparison steals joy. Run your own race.",
  "Fitness is built quietly, one honest week at a time.",
  "Sweat now, smile at the finish.",
  "Turn ordinary days into training days.",
  "The road doesn't care how fast you are. It only asks that you show up.",
  "Today's effort is tomorrow's confidence.",
  "When it gets hard, shorten your stride, not your goal.",
  "Your body hears everything your mind says. Speak kindly.",
  "Patience is a training pace too.",
  "One more lamp post. Then one more.",
  "Celebrate the runner you were a month ago.",
  "Fuel well, sleep well, run well.",
  "Strength is built in the reps nobody sees.",
  "The best runners are not the fastest. They are the ones who keep coming back.",
  "Start slow. Finish strong.",
  "A run can clear a head that a whole day couldn't.",
  "Rainy runs make sunny race days feel easy.",
  "Showing up on tired days is how champions are made.",
  "Your only competition is yesterday's you.",
  "Focus on effort. The results will follow.",
  "A goal without a plan is a wish. You have a plan.",
  "Each week the same run feels a little lighter. That's you, getting fitter.",
  "Run with gratitude. Some people can't, and you can.",
  "Find your rhythm and the kilometres will take care of themselves.",
  "Stretch today, thank yourself tomorrow.",
  "Big goals are just small runs stacked together.",
  "There is no wrong time for a good run.",
  "Keep the easy runs easy and the hard runs honest.",
  "Doubt is loud at the start line. Your training is louder.",
  "Make today's run the one you're glad you did.",
  "Your legs will follow wherever your mind leads.",
  "Every runner was once a beginner who didn't quit.",
  "Hydrate, warm up, and go get it.",
  "The finish line is closer than it was yesterday.",
  "Run for the person you are becoming.",
];

/** Days since 1 Jan 2025 for a local YYYY-MM-DD date. */
function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(2025, 0, 1)) / 86_400_000);
}

export function quoteForDate(isoDate: string): string {
  const n = dayNumber(isoDate);
  const i = ((n % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[i];
}
