'use client';
// This part runs in the browser. It plays today's puzzle, keeps the streak, and adds the bonus cash.
import { useEffect } from 'react';

export default function PageClient({ html }) {
  useEffect(() => {
    let cancelled = false;
    let timer = null;

    (async () => {
      const daily = await import('../../lib/daily.js');
      const { dailyPuzzle, checkAnswer, rupees } = await import('../../lib/daily-puzzles.js');
      const { newPortfolio, deposit, isPortfolio, PORTFOLIO_KEY } = await import('../../lib/portfolio.js');
      const { syncOnSignIn, saveCloudPortfolio } = await import('../../lib/cloud.js');
      const { browserStorage } = await import('../../lib/tutorial.js');
      const { findInstrument } = await import('../../lib/universe.js');

      const $ = (id) => document.getElementById(id);
      const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const signed = (n) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}%`;
      const nameOf = (s) => findInstrument(s)?.name ?? s;

      const storage = browserStorage();
      const STATE_KEY = 'yis.daily.v1';
      const day = daily.dayNumber();

      // ---- what we remember in this browser: the streak, today's play, and bonus not yet added ----
      function readState() {
        try {
          const s = JSON.parse(storage.getItem(STATE_KEY));
          if (s && s.streak && Number.isInteger(s.streak.count)) return { streak: s.streak, last: s.last ?? null, pendingPaise: s.pendingPaise ?? 0 };
        } catch { /* start fresh */ }
        return { streak: daily.newStreak(), last: null, pendingPaise: 0 };
      }
      function writeState(state) {
        try { storage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* not fatal */ }
      }

      // ---- the portfolio the bonus goes to: the account if signed in, otherwise this browser ----
      function readBrowserPortfolio() {
        try {
          const saved = JSON.parse(storage.getItem(PORTFOLIO_KEY));
          if (isPortfolio(saved)) return saved;
        } catch { /* start fresh */ }
        return newPortfolio();
      }
      async function addBonus(paise) {
        const { getSupabase } = await import('../supabase.js');
        const supabase = getSupabase();
        const session = supabase ? (await supabase.auth.getSession()).data.session : null;
        if (session?.user) {
          const synced = await syncOnSignIn(supabase, session.user.id, readBrowserPortfolio());
          const made = deposit(synced.portfolio, paise);
          if (!made.ok) throw new Error(made.reason);
          await saveCloudPortfolio(supabase, session.user.id, made.portfolio, synced.savedTrades);
          return 'your account portfolio';
        }
        const made = deposit(readBrowserPortfolio(), paise);
        if (!made.ok) throw new Error(made.reason);
        storage.setItem(PORTFOLIO_KEY, JSON.stringify(made.portfolio));
        return 'your portfolio in this browser';
      }

      // Pays what is waiting. The streak is saved first, the "waiting" amount is cleared only after the
      // bonus is really saved, so a failed save is retried next time and a bonus is never paid twice.
      async function payPending() {
        const state = readState();
        if (!state.pendingPaise) return;
        const paise = state.pendingPaise;
        $('pay-note').className = 'pay-note';
        $('pay-note').textContent = `Adding ${rupees(paise / 100)} to your portfolio…`;
        try {
          const where = await addBonus(paise);
          writeState({ ...readState(), pendingPaise: 0 });
          $('pay-note').textContent = `+${rupees(paise / 100)} added to ${where}. It is bonus cash, not counted as profit.`;
        } catch (error) {
          console.error(error);
          $('pay-note').className = 'pay-note bad';
          $('pay-note').textContent = `We could not add your ${rupees(paise / 100)} just now. It is safe: we will try again next time you open this page.`;
        }
      }

      // ---- the top of the page ----
      function drawChips() {
        const state = readState();
        const alive = daily.streakAlive(state.streak, day);
        const n = alive ? state.streak.count : 0;
        $('streak-chip').textContent = n > 0 ? `Streak: day ${n}` : 'Streak: not started';
        const ms = Math.max(0, daily.nextDayStart().getTime() - Date.now());
        if (ms === 0 || daily.dayNumber() !== day) { window.location.reload(); return; }
        $('timer-chip').textContent = `New puzzle in ${Math.floor(ms / 3600000)} h ${Math.floor((ms % 3600000) / 60000)} min`;
      }
      drawChips();
      timer = setInterval(drawChips, 30000);

      const theme = daily.themeForDay(day);
      const info = daily.THEME_INFO[theme];
      $('theme-line').textContent = `${daily.dayDate(day)} · today is ${info.title}`;
      $('theme-title').textContent = info.title;
      $('teaches').innerHTML = `<b>What it teaches:</b> ${esc(info.teaches)}`;

      {
        const state = readState();
        const preview = daily.playDay(state.streak, day);
        $('pay-preview').textContent = preview.alreadyPlayed
          ? 'You have played today. Come back tomorrow to keep your streak.'
          : `Playing today pays ${rupees(preview.paidPaise / 100)}${preview.streakDay === daily.WEEK_BONUS_DAY ? ', including the 7 day bonus' : ''} (streak day ${preview.streakDay}). You are paid for playing, not for being right.`;
      }

      // ---- drawing the puzzle ----
      let puzzle = null;
      let choice = null;

      function drawPuzzle() {
        $('question').textContent = puzzle.question;
        if (puzzle.kind === 'slider') {
          const { min, max, step } = puzzle.slider;
          $('puzzle').innerHTML = `
            <div class="guess-box">
              <output id="guess-out" for="guess">Move the slider</output>
              <input id="guess" type="range" min="${min}" max="${max}" step="${step}" value="${min}" aria-label="Your guess in rupees">
              <div class="ends"><span>${rupees(min)}</span><span>${rupees(max)}</span></div>
            </div>`;
          choice = null;
        } else if (puzzle.kind === 'statements') {
          $('puzzle').innerHTML = `<div class="opts">${puzzle.options.map((o) => `
            <div class="statement"><p>${esc(o.label)}</p>
              <div class="pair">
                <label class="opt"><input type="radio" name="s-${esc(o.id)}" value="fact" data-id="${esc(o.id)}"> Fact</label>
                <label class="opt"><input type="radio" name="s-${esc(o.id)}" value="myth" data-id="${esc(o.id)}"> Myth</label>
              </div></div>`).join('')}</div>`;
          choice = {};
        } else {
          const box = puzzle.pick === 1 ? 'radio' : 'checkbox';
          $('puzzle').innerHTML = `${puzzle.pick > 1 ? `<p class="note">Pick exactly ${puzzle.pick}.</p>` : ''}
            <div class="opts">${puzzle.options.map((o) => `
              <label class="opt"><input type="${box}" name="pick" value="${esc(o.id)}"> <span>${esc(o.label)}</span></label>`).join('')}</div>`;
          choice = puzzle.pick === 1 ? null : [];
        }
        updateLock();
      }

      function updateLock() {
        let ready = false;
        if (puzzle.kind === 'slider') ready = typeof choice === 'number';
        else if (puzzle.kind === 'statements') ready = puzzle.options.every((o) => choice[o.id]);
        else if (puzzle.pick === 1) ready = typeof choice === 'string';
        else ready = choice.length === puzzle.pick;
        $('lock').disabled = !ready;
      }

      $('puzzle')?.addEventListener('input', (event) => {
        const t = event.target;
        if (puzzle.kind === 'slider' && t.id === 'guess') {
          choice = Number(t.value);
          $('guess-out').textContent = rupees(choice);
        }
      });
      $('puzzle')?.addEventListener('change', (event) => {
        const t = event.target;
        if (puzzle.kind === 'statements') {
          choice[t.dataset.id] = t.value;
        } else if (puzzle.pick === 1 && puzzle.kind !== 'slider') {
          choice = t.value;
        } else if (puzzle.pick > 1) {
          const picked = [...document.querySelectorAll('input[name="pick"]:checked')].map((i) => i.value);
          if (picked.length > puzzle.pick) { t.checked = false; return; } // at most 3
          choice = picked;
        }
        updateLock();
      });

      // ---- the answer ----
      function showResult(played) {
        const { choice: yours } = played;
        const result = checkAnswer(puzzle, yours);
        const reveal = puzzle.reveal;
        let title;
        let body = '';
        let rows = '';

        if (puzzle.kind === 'slider') {
          title = result.correct ? 'Close enough!' : 'Not quite';
          body = `You guessed ${rupees(yours)}. The real answer is ${rupees(puzzle.answer)} (${signed(result.errorPct)} from your guess). Within 15% counts as close.`;
        } else if (puzzle.kind === 'statements') {
          title = `You got ${result.rightCount} of 3`;
          rows = `<ul class="reveal-rows">${puzzle.options.map((o) => `
            <li class="${yours[o.id] === puzzle.answer[o.id] ? 'mine' : ''}"><span>${esc(o.label)}<br><small>${esc(reveal.why[o.id])}</small></span>
            <span class="num">${puzzle.answer[o.id] === 'fact' ? 'Fact' : 'Myth'}${yours[o.id] === puzzle.answer[o.id] ? ' ✓' : ''}</span></li>`).join('')}</ul>`;
        } else if (puzzle.pick > 1) {
          title = result.correct ? 'Your 3 beat the market!' : 'Your 3 did not beat the market';
          body = `Your 3 together went ${signed(result.yoursPct)}. The S&P 500 fund went ${signed(result.marketPct)}.`;
          rows = `<ul class="reveal-rows">${[...puzzle.options].sort((a, b) => reveal.returnsPct[b.id] - reveal.returnsPct[a.id]).map((o) => `
            <li class="${yours.includes(o.id) ? 'mine' : ''}"><span>${esc(o.label)}${yours.includes(o.id) ? ' (your pick)' : ''}</span>
            <span class="num">${signed(reveal.returnsPct[o.id])}</span></li>`).join('')}
            <li><span>S&amp;P 500 fund</span><span class="num">${signed(reveal.returnsPct.SPY)}</span></li></ul>`;
        } else {
          title = result.correct ? 'Right!' : 'Not this time';
          const label = puzzle.options.find((o) => o.id === puzzle.answer)?.label ?? puzzle.answer;
          body = `The answer: ${esc(label)}.`;
        }

        $('verdict').className = `verdict ${result.correct ? 'win' : 'lose'}`;
        $('verdict').innerHTML = `<h3>${esc(title)}</h3>${body ? `<p>${body}</p>` : ''}`;
        const text = puzzle.kind === 'statements' ? '' : reveal.text;
        $('reveal').innerHTML = `<div class="reveal-text">${text.split('\n').map((l) => `<p>${esc(l)}</p>`).join('')}
          <p><b>${esc(reveal.lesson)}</b></p></div>${rows}`;
        $('come-back').textContent = `Streak day ${played.streakDay}. Come back tomorrow (new puzzle in ${$('timer-chip').textContent.replace('New puzzle in ', '')}) to keep it going.`;
        $('result-section').hidden = false;
        $('play').hidden = true;
        $('pay-preview').textContent = 'You have played today.';
      }

      async function lockIn() {
        $('lock').disabled = true;
        const state = readState();
        const play = daily.playDay(state.streak, day);
        if (play.alreadyPlayed) { $('lock').disabled = false; return; }
        const played = { day, choice, streakDay: play.streakDay, paidPaise: play.paidPaise };
        // Saved first: from this moment today cannot be played again, and the bonus is waiting to be paid.
        writeState({ streak: play.streak, last: played, pendingPaise: play.paidPaise });
        drawChips();
        showResult(played);
        await payPending();
      }
      $('lock')?.addEventListener('click', lockIn);

      // ---- start ----
      try {
        const response = await fetch('/data/history.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error(`history ${response.status}`);
        const history = await response.json();
        if (cancelled) return;
        puzzle = dailyPuzzle(day, history);
        $('loading').hidden = true;
        const state = readState();
        if (state.last?.day === day) {
          drawPuzzle();
          showResult(state.last);
        } else {
          drawPuzzle();
        }
        await payPending(); // anything left over from an earlier day or a failed save
      } catch (error) {
        console.error(error);
        $('loading').hidden = true;
        $('error').hidden = false;
        $('error').textContent = 'Could not load today’s puzzle. Check your internet and refresh.';
      }
    })();

    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
