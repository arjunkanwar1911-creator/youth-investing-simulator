// Daily puzzles built from the real monthly prices in data/history.json.
//
// Pretend money only. Educational, not financial advice.
//
// "Same puzzle for everyone" works because everything is chosen from the day number
// with a seeded shuffle (mulberry32), never from Math.random: same day in, same puzzle out.
//
// Every puzzle looks like this:
//   { theme, day, question, options: [{ id, label }], pick, answer, reveal }
// `pick` is how many options to choose (1, or 3 for beat-the-market).
// `answer` is an option id (or a list of ids). `reveal` is what we show after Lock in.
// The dates are kept in `reveal` only, so a learner cannot look the answer up beforehand.

import { mulberry32, SCENARIOS, MARKET_SYMBOL } from './challenge.js';
import { INSTRUMENTS, findInstrument } from './universe.js';
import { project } from './compound.js';
import { themeForDay } from './daily.js';
import { MYTHS } from './myths.js';

const STOCKS = INSTRUMENTS.filter((i) => i.kind === 'stock').map((i) => i.symbol);
const nameOf = (symbol) => findInstrument(symbol)?.name ?? symbol;

// A different number per puzzle type, so the same day does not make the same pick in each.
const SALT = { higherLower: 11, spotRisk: 23, holdFold: 37, beatMarket: 53, compoundGuess: 61, hiddenCost: 71, mythFact: 83 };
const MAX_TRIES = 400;

// ---- small helpers ----

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2024-03-01 -> "Mar 2024" */
export function monthLabel(date) {
  return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}

/** The month index (year * 12 + month) of a date like 2024-03-01. */
const monthIndex = (date) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;

/** Prices of one symbol as a Map: "2024-03-01" -> close. */
function priceMap(history, symbol) {
  return new Map((history?.prices?.[symbol] ?? []).map((r) => [r.date, r.close]));
}

/** Sorted month dates that SPY (the market) has, as the calendar for the day. */
function calendar(history) {
  return (history?.prices?.[MARKET_SYMBOL] ?? []).map((r) => r.date).sort();
}

function pickOne(random, list) {
  return list[Math.floor(random() * list.length)];
}

function pickMany(random, list, count) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

const pctChange = (from, to) => (to / from - 1) * 100;

/** Return, in percent, of a symbol between two dates (or null if a price is missing). */
function returnPct(prices, from, to) {
  const a = prices.get(from);
  const b = prices.get(to);
  return a && b ? pctChange(a, b) : null;
}

/** Typical size of a month's move (standard deviation of monthly changes, in percent) and the worst peak-to-trough drop. */
function bumpiness(prices, dates) {
  const closes = dates.map((d) => prices.get(d));
  const moves = [];
  for (let i = 1; i < closes.length; i++) moves.push(closes[i] / closes[i - 1] - 1);
  const mean = moves.reduce((s, m) => s + m, 0) / moves.length;
  const variance = moves.reduce((s, m) => s + (m - mean) ** 2, 0) / moves.length;
  let peak = closes[0];
  let worstDrop = 0;
  for (const c of closes) {
    peak = Math.max(peak, c);
    worstDrop = Math.max(worstDrop, (peak - c) / peak);
  }
  return { swingPct: Math.sqrt(variance) * 100, worstDropPct: worstDrop * 100 };
}

const one = (n) => (Math.round(n * 10) / 10).toFixed(1);
const signed = (n) => `${n >= 0 ? '+' : '−'}${one(Math.abs(n))}%`;

/** A random 12 month window: [start, end] dates that exist in the calendar. */
function randomWindow(random, dates, months, spareAfter = 0) {
  const lastEnd = dates.length - 1 - spareAfter;
  const end = months + Math.floor(random() * (lastEnd - months + 1));
  return [dates[end - months], dates[end]];
}

function fail(what) {
  throw new Error(`We could not make a ${what} puzzle from the price history.`);
}

// ---- 1. Higher or lower: which grew more in 12 months? ----

export function higherLower(day, history) {
  const random = mulberry32(day * 1000 + SALT.higherLower);
  const dates = calendar(history);
  const maps = Object.fromEntries(STOCKS.map((s) => [s, priceMap(history, s)]));

  for (let t = 0; t < MAX_TRIES; t++) {
    const [a, b] = pickMany(random, STOCKS, 2);
    const [start, end] = randomWindow(random, dates, 12);
    const ra = returnPct(maps[a], start, end);
    const rb = returnPct(maps[b], start, end);
    if (ra === null || rb === null || Math.abs(ra - rb) < 5) continue; // want a clear winner

    const winner = ra > rb ? a : b;
    return {
      theme: 'higher-lower',
      day,
      question: `Over one particular 12 months in the past, which grew more: ${nameOf(a)} or ${nameOf(b)}?`,
      options: [a, b].map((s) => ({ id: s, label: nameOf(s) })),
      pick: 1,
      answer: winner,
      reveal: {
        start,
        end,
        returnsPct: { [a]: ra, [b]: rb },
        text: `From ${monthLabel(start)} to ${monthLabel(end)}, ${nameOf(a)} went ${signed(ra)} and ${nameOf(b)} went ${signed(rb)}.`,
        lesson: 'Even famous companies take turns. Last year\'s winner is not a promise about next year.',
      },
    };
  }
  return fail('higher or lower');
}

// ---- 2. Spot the risk: similar return, which ride was bumpier? ----

export function spotRisk(day, history) {
  const random = mulberry32(day * 1000 + SALT.spotRisk);
  const dates = calendar(history);
  const maps = Object.fromEntries(STOCKS.map((s) => [s, priceMap(history, s)]));

  for (let t = 0; t < MAX_TRIES; t++) {
    const [a, b] = pickMany(random, STOCKS, 2);
    const [start, end] = randomWindow(random, dates, 12);
    const ra = returnPct(maps[a], start, end);
    const rb = returnPct(maps[b], start, end);
    if (ra === null || rb === null || Math.abs(ra - rb) > 3) continue; // about the same result

    const window = dates.filter((d) => d >= start && d <= end);
    const ba = bumpiness(maps[a], window);
    const bb = bumpiness(maps[b], window);
    const ratio = Math.max(ba.swingPct, bb.swingPct) / Math.min(ba.swingPct, bb.swingPct);
    if (!(ratio >= 1.3)) continue; // want a clear difference

    const bumpier = ba.swingPct > bb.swingPct ? a : b;
    return {
      theme: 'spot-risk',
      day,
      question: `${nameOf(a)} and ${nameOf(b)} ended one particular year with almost the same result. Which one had the bumpier ride on the way?`,
      options: [a, b].map((s) => ({ id: s, label: nameOf(s) })),
      pick: 1,
      answer: bumpier,
      reveal: {
        start,
        end,
        returnsPct: { [a]: ra, [b]: rb },
        swingPct: { [a]: ba.swingPct, [b]: bb.swingPct },
        worstDropPct: { [a]: ba.worstDropPct, [b]: bb.worstDropPct },
        text:
          `From ${monthLabel(start)} to ${monthLabel(end)}: ${nameOf(a)} ended ${signed(ra)}, ${nameOf(b)} ended ${signed(rb)}. ` +
          `A normal month moved ${nameOf(a)} by about ${one(ba.swingPct)}% and ${nameOf(b)} by about ${one(bb.swingPct)}%.`,
        lesson: 'Two investments can end in the same place and feel completely different on the way. That difference is risk.',
      },
    };
  }
  return fail('spot the risk');
}

// ---- 3. Hold or fold: it fell 15% or more. Sell or hold? ----

const FALL_PCT = 15; // "fell 15% or more"
const LOOK_BACK = 6; // months, for the everyday version
const LOOK_AHEAD = 12; // months we reveal

/** Every place in the history where a stock fell by FALL_PCT or more and we know the next 12 months. */
function fallCandidates(history, dates) {
  const maps = Object.fromEntries(STOCKS.map((s) => [s, priceMap(history, s)]));
  const lastEnd = dates.length - 1 - LOOK_AHEAD;
  const everyday = [];
  const crashes = [];

  for (const symbol of STOCKS) {
    for (let e = LOOK_BACK; e <= lastEnd; e++) {
      const r = returnPct(maps[symbol], dates[e - LOOK_BACK], dates[e]);
      if (r !== null && r <= -FALL_PCT) everyday.push({ symbol, start: dates[e - LOOK_BACK], end: dates[e] });
    }
    for (const scenario of SCENARIOS) {
      const start = `${scenario.start}-01`;
      const end = `${scenario.end}-01`;
      const e = dates.indexOf(end);
      if (e < 0 || e > lastEnd || !dates.includes(start)) continue; // the newest crash has no "next 12 months" yet
      const r = returnPct(maps[symbol], start, end);
      if (r !== null && r <= -FALL_PCT) crashes.push({ symbol, start, end, scenario });
    }
  }
  return { maps, everyday, crashes };
}

export function holdFold(day, history) {
  const random = mulberry32(day * 1000 + SALT.holdFold);
  const dates = calendar(history);
  const { maps, everyday, crashes } = fallCandidates(history, dates);

  // Half the days use one of the big market crashes, half use any 15% fall.
  const useCrash = crashes.length > 0 && (everyday.length === 0 || random() < 0.5);
  const pool = useCrash ? crashes : everyday;
  if (pool.length === 0) return fail('hold or fold');
  const { symbol, start, end, scenario } = pickOne(random, pool);

  const fell = returnPct(maps[symbol], start, end);
  const after = dates[dates.indexOf(end) + LOOK_AHEAD];
  const next = returnPct(maps[symbol], end, after);
  const months = monthIndex(end) - monthIndex(start);

  return {
    theme: 'hold-fold',
    day,
    question: `${nameOf(symbol)} has fallen ${Math.round(Math.abs(fell))}% over the last ${months} months. You own some. Do you sell it, or hold it for the next 12 months?`,
    options: [
      { id: 'sell', label: 'Sell it' },
      { id: 'hold', label: 'Hold it' },
    ],
    pick: 1,
    answer: next >= 0 ? 'hold' : 'sell',
    reveal: {
      symbol,
      start,
      end,
      after,
      fellPct: fell,
      nextPct: next,
      scenarioName: scenario ? scenario.name : null,
      text:
        `${scenario ? `${scenario.name}. ` : ''}From ${monthLabel(start)} to ${monthLabel(end)} ${nameOf(symbol)} went ${signed(fell)}. ` +
        `The next 12 months, to ${monthLabel(after)}, it went ${signed(next)}.`,
      lesson:
        next >= 0
          ? 'Here, holding paid off. But a fall can also keep going. Nobody knows, so only own what you can stay calm about.'
          : 'Here, the fall kept going. But sometimes a fall bounces back. Nobody knows, so only own what you can stay calm about.',
    },
  };
}

// ---- 4. Beat the market: pick 3 of 6, compare with the S&P 500 fund ----

export function beatMarket(day, history) {
  const random = mulberry32(day * 1000 + SALT.beatMarket);
  const dates = calendar(history);
  const maps = Object.fromEntries([...STOCKS, MARKET_SYMBOL].map((s) => [s, priceMap(history, s)]));

  for (let t = 0; t < MAX_TRIES; t++) {
    const six = pickMany(random, STOCKS, 6);
    const [start, end] = randomWindow(random, dates, 12);
    const returnsPct = {};
    for (const s of [...six, MARKET_SYMBOL]) returnsPct[s] = returnPct(maps[s], start, end);
    if (Object.values(returnsPct).some((r) => r === null)) continue;

    const ranked = [...six].sort((x, y) => returnsPct[y] - returnsPct[x]);
    const best = ranked.slice(0, 3);
    const worst = ranked.slice(3);
    const average = (list) => list.reduce((s, x) => s + returnsPct[x], 0) / list.length;
    // A fair puzzle: the best three beat the market and the worst three do not.
    if (!(average(best) > returnsPct[MARKET_SYMBOL] && average(worst) < returnsPct[MARKET_SYMBOL])) continue;

    return {
      theme: 'beat-market',
      day,
      question: 'Pick 3 of these 6 companies for one particular year in the past. Will your 3, split evenly, beat the S&P 500 fund?',
      options: six.map((s) => ({ id: s, label: nameOf(s) })),
      pick: 3,
      answer: best,
      reveal: {
        start,
        end,
        returnsPct,
        text: `From ${monthLabel(start)} to ${monthLabel(end)} the S&P 500 fund went ${signed(returnsPct[MARKET_SYMBOL])}.`,
        lesson: 'Beating the market takes luck, even for experts. That is why a plain index fund is a strong starting point.',
      },
    };
  }
  return fail('beat the market');
}

// ---- 5. Compound guess: drag a slider to guess what a habit grows into ----

export const CLOSE_ENOUGH = 0.15; // within 15% of the real number counts as close

/** Money the Indian way: 1234567 -> "12,34,567". */
export const rupees = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export function compoundGuess(day) {
  const random = mulberry32(day * 1000 + SALT.compoundGuess);
  const monthlyTopUp = pickOne(random, [2000, 3000, 5000, 10000]);
  const years = pickOne(random, [10, 15, 20, 25]);
  const yearlyReturn = pickOne(random, [0.06, 0.08, 0.1, 0.12]);
  const startingAmount = pickOne(random, [0, 50000]);

  const result = project({ startingAmount, monthlyTopUp, yearlyReturn, years });
  const answer = Math.round(result.finalValue);

  // A slider from nothing up to a round number above twice the answer (so the top is not a clue).
  const mag = 10 ** Math.floor(Math.log10(answer * 2));
  const max = Math.ceil((answer * 2) / mag) * mag;
  const step = Math.max(1000, Math.round(max / 200 / 1000) * 1000);

  return {
    theme: 'compound-guess',
    kind: 'slider',
    day,
    question:
      `You ${startingAmount ? `start with ${rupees(startingAmount)} and ` : ''}put ${rupees(monthlyTopUp)} a month into an investment ` +
      `that grows ${Math.round(yearlyReturn * 100)}% a year. How much will you have after ${years} years?`,
    options: [],
    pick: 1,
    slider: { min: 0, max, step },
    answer,
    reveal: {
      finalValue: answer,
      putInPaise: Math.round(result.totalContributed * 100),
      putIn: Math.round(result.totalContributed),
      growth: Math.round(result.totalGrowth),
      text:
        `After ${years} years you would have about ${rupees(answer)}. You put in ${rupees(result.totalContributed)}, ` +
        `so ${rupees(result.totalGrowth)} is growth.`,
      lesson: 'Most people guess too low. Growth on top of growth is hard to feel, and it needs years to show.',
    },
  };
}

// ---- 6. Hidden cost: 0.2% fee vs 2% fee over 20 years ----

export const FEE_YEARS = 20;
export const CHEAP_FEE = 0.002;
export const DEAR_FEE = 0.02;

export function hiddenCost(day) {
  const random = mulberry32(day * 1000 + SALT.hiddenCost);
  const monthlyTopUp = pickOne(random, [5000, 10000, 20000]);
  const grossReturn = pickOne(random, [0.08, 0.1, 0.12]);

  const finalWith = (fee) => project({ monthlyTopUp, yearlyReturn: grossReturn - fee, years: FEE_YEARS }).finalValue;
  const cheap = finalWith(CHEAP_FEE);
  const dear = finalWith(DEAR_FEE);
  const toThousand = (n) => Math.round(n / 1000) * 1000;
  const gap = toThousand(cheap - dear);

  // The right amount plus three wrong ones that are clearly different, in a seeded order.
  const amounts = [gap, toThousand(gap * 0.25), toThousand(gap * 0.5), toThousand(gap * 1.8)];
  const order = pickMany(random, amounts, amounts.length);

  return {
    theme: 'hidden-cost',
    day,
    question:
      `You invest ${rupees(monthlyTopUp)} a month for ${FEE_YEARS} years. Before fees, the market grows ${Math.round(grossReturn * 100)}% a year. ` +
      `Fund A charges 0.2% a year. Fund B charges 2% a year. About how much more do you end up with in Fund A?`,
    options: order.map((n) => ({ id: String(n), label: `About ${rupees(n)} more` })),
    pick: 1,
    answer: String(gap),
    reveal: {
      fundA: Math.round(cheap),
      fundB: Math.round(dear),
      gap,
      text: `Fund A ends with about ${rupees(cheap)} and Fund B with about ${rupees(dear)}. The 1.8 point fee difference costs ${rupees(gap)}.`,
      lesson: 'A fee that sounds tiny is taken every single year, and it takes the growth on that money too. Check the fee before you buy.',
    },
  };
}

// ---- 7. Myth or fact: three statements ----

export function mythFact(day, myths = MYTHS) {
  const random = mulberry32(day * 1000 + SALT.mythFact);
  if (myths.length < 3) return fail('myth or fact');

  let three;
  for (let t = 0; t < MAX_TRIES; t++) {
    three = pickMany(random, myths, 3);
    const facts = three.filter((m) => m.isFact).length;
    if (facts >= 1 && facts <= 2) break; // always a mix, so "all myths" is never the trick
  }

  const answer = Object.fromEntries(three.map((m) => [m.id, m.isFact ? 'fact' : 'myth']));
  return {
    theme: 'myth-fact',
    kind: 'statements',
    day,
    question: 'Which of these are facts, and which are myths?',
    options: three.map((m) => ({ id: m.id, label: m.text })),
    pick: 3,
    answer,
    reveal: {
      text: three.map((m) => `${m.isFact ? 'Fact' : 'Myth'}: ${m.text} ${m.why}`).join('\n'),
      why: Object.fromEntries(three.map((m) => [m.id, m.why])),
      lesson: 'A good investor checks a claim before believing it, however confident it sounds.',
    },
  };
}

// ---- today's puzzle ----

const MAKERS = {
  'higher-lower': (day, history) => higherLower(day, history),
  'spot-risk': (day, history) => spotRisk(day, history),
  'compound-guess': (day) => compoundGuess(day),
  'hold-fold': (day, history) => holdFold(day, history),
  'beat-market': (day, history) => beatMarket(day, history),
  'hidden-cost': (day) => hiddenCost(day),
  'myth-fact': (day, _history, myths) => mythFact(day, myths),
};

/** The puzzle for a day: the theme for that weekday decides which kind it is. */
export function dailyPuzzle(day, history, myths = MYTHS) {
  return MAKERS[themeForDay(day)](day, history, myths);
}

// ---- checking a learner's answer ----

/**
 * Was the learner right? `choice` is an option id, or a list of 3 ids for beat-the-market.
 * For beat-the-market "right" means your 3 beat the market, not that they are the very best 3.
 */
export function checkAnswer(puzzle, choice) {
  if (puzzle.kind === 'slider') {
    if (typeof choice !== 'number' || !Number.isFinite(choice) || choice < 0) throw new Error('Move the slider to make a guess.');
    const errorPct = ((choice - puzzle.answer) / puzzle.answer) * 100;
    return { correct: Math.abs(errorPct) <= CLOSE_ENOUGH * 100, errorPct };
  }
  if (puzzle.kind === 'statements') {
    const ids = puzzle.options.map((o) => o.id);
    const given = choice ?? {};
    if (ids.some((id) => given[id] !== 'fact' && given[id] !== 'myth')) throw new Error('Say fact or myth for every statement.');
    const rightCount = ids.filter((id) => given[id] === puzzle.answer[id]).length;
    return { correct: rightCount === ids.length, rightCount };
  }
  if (puzzle.pick === 1) {
    const ids = puzzle.options.map((o) => o.id);
    if (!ids.includes(choice)) throw new Error('Pick one of the choices.');
    return { correct: choice === puzzle.answer };
  }
  const ids = puzzle.options.map((o) => o.id);
  const picks = Array.isArray(choice) ? choice : [];
  if (picks.length !== puzzle.pick || new Set(picks).size !== picks.length || picks.some((p) => !ids.includes(p))) {
    throw new Error(`Pick exactly ${puzzle.pick} different choices.`);
  }
  const { returnsPct } = puzzle.reveal;
  const yours = picks.reduce((s, p) => s + returnsPct[p], 0) / picks.length;
  const market = returnsPct[MARKET_SYMBOL];
  return { correct: yours > market, yoursPct: yours, marketPct: market };
}
