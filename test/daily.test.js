import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  THEMES, dayNumber, dayDate, nextDayStart, themeForDay, newStreak, playDay, streakAlive,
} from '../lib/daily.js';

const rs = (n) => n * 100;

test('days: Monday 5 Jan 2026 00:00 India time starts day 0', () => {
  assert.equal(dayNumber(new Date('2026-01-04T18:30:00Z')), 0); // 00:00 IST
  assert.equal(dayNumber(new Date('2026-01-04T18:29:59Z')), -1);
  assert.equal(dayNumber(new Date('2026-01-05T18:29:59Z')), 0); // 23:59:59 IST
  assert.equal(dayNumber(new Date('2026-01-05T18:30:00Z')), 1);
  assert.equal(dayDate(0), '2026-01-05');
  assert.equal(dayDate(10), '2026-01-15');
});

test('next day starts at midnight India time', () => {
  assert.equal(nextDayStart(new Date('2026-01-05T10:00:00Z')).toISOString(), '2026-01-05T18:30:00.000Z');
  // exactly at midnight, the next one is a full day away
  assert.equal(nextDayStart(new Date('2026-01-04T18:30:00Z')).toISOString(), '2026-01-05T18:30:00.000Z');
});

test('themes: seven, Monday to Sunday, and they repeat', () => {
  assert.equal(THEMES.length, 7);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map(themeForDay),
    ['higher-lower', 'spot-risk', 'compound-guess', 'hold-fold', 'beat-market', 'hidden-cost', 'myth-fact'],
  );
  assert.equal(themeForDay(7), 'higher-lower');
  assert.equal(themeForDay(13), 'myth-fact');
  assert.equal(themeForDay(-1), 'myth-fact'); // the Sunday before day 0
});

test('streak: first play pays Rs 1,000 and starts day 1', () => {
  const r = playDay(newStreak(), 100);
  assert.equal(r.paidPaise, rs(1000));
  assert.equal(r.streakDay, 1);
  assert.deepEqual(r.streak, { count: 1, lastDay: 100 });
  assert.equal(r.alreadyPlayed, false);
});

test('streak: pay grows by Rs 1,000 a day, capped at Rs 7,000, with Rs 5,000 extra on day 7', () => {
  let s = newStreak();
  const paid = [];
  for (let d = 100; d < 110; d++) {
    const r = playDay(s, d);
    paid.push(r.paidPaise);
    s = r.streak;
  }
  assert.deepEqual(paid, [
    rs(1000), rs(2000), rs(3000), rs(4000), rs(5000), rs(6000),
    rs(7000) + rs(5000), // day 7
    rs(7000), rs(7000), rs(7000), // capped, and the bonus is only on day 7
  ]);
});

test('streak: playing the same day twice pays nothing', () => {
  const first = playDay(newStreak(), 100);
  const again = playDay(first.streak, 100);
  assert.equal(again.paidPaise, 0);
  assert.equal(again.alreadyPlayed, true);
  assert.deepEqual(again.streak, first.streak);
  assert.equal(again.streakDay, 1);
});

test('streak: a missed day starts again at day 1', () => {
  let s = playDay(newStreak(), 100).streak;
  s = playDay(s, 101).streak;
  s = playDay(s, 102).streak; // streak day 3
  const back = playDay(s, 104); // missed 103
  assert.equal(back.streakDay, 1);
  assert.equal(back.paidPaise, rs(1000));
});

test('streak: bad or missing saved data counts as a new learner', () => {
  assert.equal(playDay(undefined, 5).streakDay, 1);
  assert.equal(playDay(null, 5).paidPaise, rs(1000));
  assert.equal(playDay({ nonsense: true }, 5).streakDay, 1);
});

test('streak: pay is for playing, whatever the day (money stays whole paise)', () => {
  for (let d = 0; d < 30; d++) {
    const r = playDay({ count: d % 9, lastDay: d - 1 }, d);
    assert.ok(Number.isInteger(r.paidPaise) && r.paidPaise > 0);
  }
});

test('streakAlive: played today or yesterday', () => {
  assert.equal(streakAlive({ count: 3, lastDay: 100 }, 100), true);
  assert.equal(streakAlive({ count: 3, lastDay: 100 }, 101), true);
  assert.equal(streakAlive({ count: 3, lastDay: 100 }, 102), false);
  assert.equal(streakAlive(newStreak(), 100), false);
});

import { THEME_INFO } from '../lib/daily.js';
test('every theme has a title and one idea it teaches', () => {
  assert.deepEqual(Object.keys(THEME_INFO).sort(), [...THEMES].sort());
  for (const t of THEMES) assert.ok(THEME_INFO[t].title && THEME_INFO[t].teaches.length > 20);
});
