import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { higherLower, spotRisk, holdFold, beatMarket, checkAnswer, monthLabel } from '../lib/daily-puzzles.js';

const history = JSON.parse(fs.readFileSync(new URL('../data/history.json', import.meta.url)));
const DAYS = Array.from({ length: 60 }, (_, i) => 300 + i); // 60 days in a row
const priceOn = (symbol, date) => history.prices[symbol].find((r) => r.date === date).close;
const ret = (symbol, from, to) => (priceOn(symbol, to) / priceOn(symbol, from) - 1) * 100;
const close = (a, b) => Math.abs(a - b) < 1e-9;

const makers = { higherLower, spotRisk, holdFold, beatMarket };

for (const [name, make] of Object.entries(makers)) {
  test(`${name}: same day gives the same puzzle, every time`, () => {
    for (const day of DAYS) assert.deepEqual(make(day, history), make(day, history));
  });

  test(`${name}: 60 days of real prices all make a puzzle with a valid answer`, () => {
    for (const day of DAYS) {
      const p = make(day, history);
      const ids = p.options.map((o) => o.id);
      assert.ok(p.question.length > 20 && p.options.length >= 2, `day ${day}`);
      assert.equal(new Set(ids).size, ids.length, 'options are different');
      const answers = [].concat(p.answer);
      assert.equal(answers.length, p.pick);
      for (const a of answers) assert.ok(ids.includes(a), `answer ${a} is one of the options (day ${day})`);
      assert.ok(p.reveal.text && p.reveal.lesson);
    }
  });

  test(`${name}: the days are not all the same puzzle`, () => {
    const questions = new Set(DAYS.map((d) => { const p = make(d, history); return p.question + p.options.map((o) => o.id).join() + p.reveal.start; }));
    assert.ok(questions.size >= 30, `only ${questions.size} different puzzles in 60 days`);
  });

  test(`${name}: the question does not give the dates away`, () => {
    for (const day of DAYS) assert.doesNotMatch(make(day, history).question, /20[12]\d/);
  });
}

test('higherLower: the answer is the stock that really grew more, by a clear gap', () => {
  for (const day of DAYS) {
    const p = higherLower(day, history);
    const [a, b] = p.options.map((o) => o.id);
    const ra = ret(a, p.reveal.start, p.reveal.end);
    const rb = ret(b, p.reveal.start, p.reveal.end);
    assert.ok(Math.abs(ra - rb) >= 5);
    assert.equal(p.answer, ra > rb ? a : b);
    assert.ok(close(p.reveal.returnsPct[a], ra) && close(p.reveal.returnsPct[b], rb));
  }
});

test('higherLower: the window is 12 months', () => {
  for (const day of DAYS) {
    const { start, end } = higherLower(day, history).reveal;
    const months = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
    assert.equal(months(end) - months(start), 12);
  }
});

test('spotRisk: similar returns, and the answer really was the bumpier one', () => {
  for (const day of DAYS) {
    const p = spotRisk(day, history);
    const [a, b] = p.options.map((o) => o.id);
    assert.ok(Math.abs(ret(a, p.reveal.start, p.reveal.end) - ret(b, p.reveal.start, p.reveal.end)) <= 3);
    const { swingPct } = p.reveal;
    assert.ok(Math.max(swingPct[a], swingPct[b]) / Math.min(swingPct[a], swingPct[b]) >= 1.3);
    assert.equal(p.answer, swingPct[a] > swingPct[b] ? a : b);
  }
});

test('holdFold: it fell 15% or more, and the reveal shows the real next 12 months', () => {
  for (const day of DAYS) {
    const p = holdFold(day, history);
    const r = p.reveal;
    assert.ok(ret(r.symbol, r.start, r.end) <= -15, `day ${day}`);
    assert.ok(close(r.fellPct, ret(r.symbol, r.start, r.end)));
    assert.ok(close(r.nextPct, ret(r.symbol, r.end, r.after)));
    assert.deepEqual(p.options.map((o) => o.id), ['sell', 'hold']);
    assert.equal(p.answer, r.nextPct >= 0 ? 'hold' : 'sell');
    assert.ok(p.question.includes(`${Math.round(Math.abs(r.fellPct))}%`));
  }
});

test('holdFold: uses the real crash scenarios on some days and ordinary falls on others', () => {
  const names = new Set();
  let ordinary = 0;
  for (let day = 0; day < 120; day++) {
    const { scenarioName } = holdFold(day, history).reveal;
    if (scenarioName) names.add(scenarioName);
    else ordinary++;
  }
  assert.ok(names.size >= 2, `only ${names.size} crash scenarios used`);
  assert.ok(ordinary > 20);
  // The newest crash has no "next 12 months" yet, so it can never be a puzzle.
  assert.ok(!names.has('The late 2026 fall'));
});

test('holdFold: both answers (sell and hold) turn up', () => {
  const answers = new Set(DAYS.map((d) => holdFold(d, history).answer));
  assert.deepEqual([...answers].sort(), ['hold', 'sell']);
});

test('beatMarket: 6 different stocks, 3 to pick, and the best 3 beat the S&P 500 fund', () => {
  for (const day of DAYS) {
    const p = beatMarket(day, history);
    const ids = p.options.map((o) => o.id);
    assert.equal(ids.length, 6);
    assert.equal(p.pick, 3);
    assert.ok(!ids.includes('SPY'));
    const r = p.reveal.returnsPct;
    for (const id of ids) assert.ok(close(r[id], ret(id, p.reveal.start, p.reveal.end)));
    assert.ok(close(r.SPY, ret('SPY', p.reveal.start, p.reveal.end)));
    const avg = (list) => list.reduce((s, x) => s + r[x], 0) / list.length;
    assert.ok(avg(p.answer) > r.SPY);
    assert.ok(avg(ids.filter((x) => !p.answer.includes(x))) < r.SPY);
  }
});

test('checkAnswer: single choice', () => {
  const p = higherLower(300, history);
  const wrong = p.options.find((o) => o.id !== p.answer).id;
  assert.equal(checkAnswer(p, p.answer).correct, true);
  assert.equal(checkAnswer(p, wrong).correct, false);
  assert.throws(() => checkAnswer(p, 'NOPE'), /Pick one/);
});

test('checkAnswer: beat the market means your 3 beat the fund, not that they are the best 3', () => {
  const p = beatMarket(300, history);
  const r = p.reveal.returnsPct;
  const best = checkAnswer(p, p.answer);
  assert.equal(best.correct, true);
  const worst = p.options.map((o) => o.id).sort((x, y) => r[x] - r[y]).slice(0, 3);
  assert.equal(checkAnswer(p, worst).correct, false);
  assert.ok(close(best.marketPct, r.SPY));
  assert.throws(() => checkAnswer(p, p.answer.slice(0, 2)), /exactly 3/);
  assert.throws(() => checkAnswer(p, [p.answer[0], p.answer[0], p.answer[1]]), /exactly 3/);
});

test('monthLabel', () => {
  assert.equal(monthLabel('2024-03-01'), 'Mar 2024');
  assert.equal(monthLabel('2016-12-01'), 'Dec 2016');
});

test('a history with no prices says so plainly', () => {
  assert.throws(() => higherLower(1, { prices: {} }), /could not make/);
});

// ---------------- compound guess, hidden cost, myth or fact, dailyPuzzle ----------------

import { compoundGuess, hiddenCost, mythFact, dailyPuzzle, rupees, CLOSE_ENOUGH } from '../lib/daily-puzzles.js';
import { MYTHS } from '../lib/myths.js';
import { project } from '../lib/compound.js';
import { themeForDay, THEMES } from '../lib/daily.js';

test('compoundGuess: the answer is exactly what lib/compound.js says', () => {
  for (const day of DAYS) {
    const p = compoundGuess(day);
    const topUp = Number(p.question.match(/put ₹([\d,]+) a month/)[1].replace(/,/g, ''));
    const years = Number(p.question.match(/after (\d+) years/)[1]);
    const rate = Number(p.question.match(/grows (\d+)% a year/)[1]) / 100;
    const start = p.question.includes('start with') ? Number(p.question.match(/start with ₹([\d,]+)/)[1].replace(/,/g, '')) : 0;
    const expected = Math.round(project({ startingAmount: start, monthlyTopUp: topUp, yearlyReturn: rate, years }).finalValue);
    assert.equal(p.answer, expected);
    assert.equal(p.reveal.finalValue, expected);
  }
});

test('compoundGuess: the slider can reach the answer and does not give it away', () => {
  for (const day of DAYS) {
    const { slider, answer } = compoundGuess(day);
    assert.equal(slider.min, 0);
    assert.ok(slider.max > answer * 1.4 && slider.max >= answer * 2);
    assert.ok(slider.step >= 1000);
    assert.ok(answer * (1 + CLOSE_ENOUGH) < slider.max);
  }
});

test('compoundGuess: within 15% is close, outside is not', () => {
  const p = compoundGuess(300);
  assert.equal(checkAnswer(p, p.answer).correct, true);
  assert.equal(checkAnswer(p, p.answer * 1.14).correct, true);
  assert.equal(checkAnswer(p, p.answer * 0.86).correct, true);
  assert.equal(checkAnswer(p, p.answer * 1.2).correct, false);
  assert.equal(checkAnswer(p, p.answer * 0.5).correct, false);
  assert.ok(checkAnswer(p, p.answer * 0.5).errorPct < -49);
  assert.throws(() => checkAnswer(p, 'a lot'), /slider/);
  assert.throws(() => checkAnswer(p, -5), /slider/);
});

test('hiddenCost: 20 years, 0.2% vs 2%, four different answers and one is right', () => {
  for (const day of DAYS) {
    const p = hiddenCost(day);
    assert.equal(p.options.length, 4);
    assert.equal(new Set(p.options.map((o) => o.id)).size, 4);
    assert.ok(p.options.some((o) => o.id === p.answer));
    assert.match(p.question, /20 years/);
    assert.match(p.question, /0\.2%/);
    assert.match(p.question, /2% a year/);
    // the right answer really is Fund A minus Fund B, to the nearest thousand
    const topUp = Number(p.question.match(/invest ₹([\d,]+) a month/)[1].replace(/,/g, ''));
    const gross = Number(p.question.match(/grows (\d+)% a year/)[1]) / 100;
    const a = project({ monthlyTopUp: topUp, yearlyReturn: gross - 0.002, years: 20 }).finalValue;
    const b = project({ monthlyTopUp: topUp, yearlyReturn: gross - 0.02, years: 20 }).finalValue;
    assert.equal(Number(p.answer), Math.round((a - b) / 1000) * 1000);
    assert.ok(p.reveal.fundA > p.reveal.fundB);
    assert.equal(checkAnswer(p, p.answer).correct, true);
  }
});

test('hiddenCost: the right answer is not always in the same place', () => {
  const places = new Set(DAYS.map((d) => { const p = hiddenCost(d); return p.options.findIndex((o) => o.id === p.answer); }));
  assert.ok(places.size >= 3);
});

test('MYTHS: 15 statements, each with text, a true/false answer and a reason, and a good mix', () => {
  assert.equal(MYTHS.length, 15);
  assert.equal(new Set(MYTHS.map((m) => m.id)).size, 15);
  for (const m of MYTHS) {
    assert.ok(m.text.length > 10 && m.why.length > 10);
    assert.equal(typeof m.isFact, 'boolean');
  }
  assert.ok(MYTHS.filter((m) => m.isFact).length >= 5);
  assert.ok(MYTHS.filter((m) => !m.isFact).length >= 5);
});

test('mythFact: three different statements, always a mix of fact and myth', () => {
  for (const day of DAYS) {
    const p = mythFact(day);
    assert.equal(p.options.length, 3);
    assert.equal(new Set(p.options.map((o) => o.id)).size, 3);
    const answers = Object.values(p.answer);
    assert.ok(answers.includes('fact') && answers.includes('myth'));
    for (const o of p.options) {
      const m = MYTHS.find((x) => x.id === o.id);
      assert.equal(o.label, m.text);
      assert.equal(p.answer[o.id], m.isFact ? 'fact' : 'myth');
    }
  }
});

test('mythFact: over 60 days most of the 15 statements turn up', () => {
  const seen = new Set(DAYS.flatMap((d) => mythFact(d).options.map((o) => o.id)));
  assert.ok(seen.size >= 13, `only ${seen.size} of 15`);
});

test('mythFact: checking answers', () => {
  const p = mythFact(300);
  const right = p.answer;
  assert.deepEqual(checkAnswer(p, right), { correct: true, rightCount: 3 });
  const id = p.options[0].id;
  const oneWrong = { ...right, [id]: right[id] === 'fact' ? 'myth' : 'fact' };
  assert.deepEqual(checkAnswer(p, oneWrong), { correct: false, rightCount: 2 });
  assert.throws(() => checkAnswer(p, { [id]: 'fact' }), /every statement/);
  assert.throws(() => checkAnswer(p, undefined), /every statement/);
});

test('mythFact: takes a short list and says plainly when it has too few', () => {
  const few = MYTHS.slice(0, 3);
  assert.equal(mythFact(5, few).options.length, 3);
  assert.throws(() => mythFact(5, MYTHS.slice(0, 2)), /could not make/);
});

test('dailyPuzzle: each weekday makes its own theme of puzzle, for 60 days', () => {
  for (const day of DAYS) {
    const p = dailyPuzzle(day, history);
    assert.equal(p.theme, themeForDay(day));
    assert.equal(p.day, day);
    assert.deepEqual(p, dailyPuzzle(day, history));
  }
  const seen = new Set(DAYS.map((d) => dailyPuzzle(d, history).theme));
  assert.deepEqual([...seen].sort(), [...THEMES].sort());
});

test('dailyPuzzle: a whole week in a row works, going back before day 0 too', () => {
  for (let day = -14; day < 14; day++) assert.equal(dailyPuzzle(day, history).theme, themeForDay(day));
});

test('rupees: written the Indian way', () => {
  assert.equal(rupees(1234567), '₹12,34,567');
  assert.equal(rupees(5000), '₹5,000');
});
