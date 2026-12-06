// The daily challenge: days, themes and the streak bonus.
//
// Pretend money only. Educational, not financial advice.
//
// Everyone gets the same puzzle on the same day, so the puzzle is chosen from the day
// number, not at random. You are paid for playing, not for being right.

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_MS = 5.5 * 60 * 60 * 1000;
const FIRST_DAY = Date.UTC(2026, 0, 5) / DAY_MS; // Monday 5 January 2026 = day 0

export const THEMES = [
  'higher-lower', // Mon
  'spot-risk', // Tue
  'compound-guess', // Wed
  'hold-fold', // Thu
  'beat-market', // Fri
  'hidden-cost', // Sat
  'myth-fact', // Sun
];

/** The name of each theme and the one idea it teaches, for the top of the page. */
export const THEME_INFO = {
  'higher-lower': { title: 'Higher or lower', teaches: 'Even famous companies take turns winning. Last year does not promise next year.' },
  'spot-risk': { title: 'Spot the risk', teaches: 'Two investments can end in the same place but feel very different on the way. That is risk.' },
  'compound-guess': { title: 'Compound guess', teaches: 'Growth on top of growth is hard to feel. Time does most of the work.' },
  'hold-fold': { title: 'Hold or fold', teaches: 'After a big fall, nobody knows what comes next. Staying calm is a skill.' },
  'beat-market': { title: 'Beat the market', teaches: 'Beating the market takes luck. A plain index fund is a strong start.' },
  'hidden-cost': { title: 'Hidden cost', teaches: 'A small fee, taken every year, takes a big bite out of 20 years of growth.' },
  'myth-fact': { title: 'Myth or fact', teaches: 'Check a claim before you believe it, however confident it sounds.' },
};

// Money is in paise, like lib/portfolio.js.
export const DAILY_PAY_PAISE = 1000 * 100; // Rs 1,000 x streak day
export const DAILY_PAY_CAP_PAISE = 7000 * 100; // never more than Rs 7,000 a day
export const WEEK_BONUS_PAISE = 5000 * 100; // extra on streak day 7
export const WEEK_BONUS_DAY = 7;

/** Which day is it? Day 0 is Monday 5 Jan 2026. The day changes at midnight India time. */
export function dayNumber(now = new Date()) {
  const dayInIndia = Math.floor((now.getTime() + IST_MS) / DAY_MS);
  return dayInIndia - FIRST_DAY;
}

/** The date a day number falls on, as 2026-11-16. */
export function dayDate(day) {
  return new Date((FIRST_DAY + day) * DAY_MS).toISOString().slice(0, 10);
}

/** The moment the next day starts (midnight India time). */
export function nextDayStart(now = new Date()) {
  const day = dayNumber(now);
  return new Date((FIRST_DAY + day + 1) * DAY_MS - IST_MS);
}

/** Which theme is this day? Monday is higher-lower ... Sunday is myth-fact. */
export function themeForDay(day) {
  return THEMES[((day % 7) + 7) % 7];
}

/** A learner who has never played. `count` is their streak day; `lastDay` the last day they played. */
export function newStreak() {
  return { count: 0, lastDay: null };
}

/**
 * Play today's challenge. Returns the new streak and what was paid (in paise).
 * - first time ever, or a missed day: streak day 1
 * - the day after the last one played: streak day goes up by 1
 * - same day again: nothing is paid and nothing changes
 * Day n pays Rs 1,000 x n, never more than Rs 7,000, plus Rs 5,000 on day 7.
 */
export function playDay(streak, day) {
  const s = streak && Number.isInteger(streak.count) ? streak : newStreak();
  if (s.lastDay === day) {
    return { streak: { count: s.count, lastDay: s.lastDay }, paidPaise: 0, streakDay: s.count, alreadyPlayed: true };
  }
  const count = s.lastDay !== null && day === s.lastDay + 1 ? s.count + 1 : 1;
  const base = Math.min(count * DAILY_PAY_PAISE, DAILY_PAY_CAP_PAISE);
  const bonus = count === WEEK_BONUS_DAY ? WEEK_BONUS_PAISE : 0;
  return { streak: { count, lastDay: day }, paidPaise: base + bonus, streakDay: count, alreadyPlayed: false };
}

/** Is the streak still alive today? (Played yesterday or today.) Used to show it on the page. */
export function streakAlive(streak, day) {
  return !!streak && streak.lastDay !== null && streak.lastDay >= day - 1;
}
