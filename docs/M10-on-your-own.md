# M10 on your own: a leaderboard that rewards being responsible

From your PLAN.md. You do every step yourself, and Sahid reviews your PR at the end.

> **Done when:** a portfolio that put everything into one lucky stock does NOT come first on the board.

## Rules for every step

- Paste each prompt into Claude **exactly as written**, then read what Claude did before you move on.
- Every step ends with a **You should see** line. If you don't see it, look at **If you're stuck** at the bottom first.
- After each step that passes: commit and push. Small commits.
- Answer the **Think** questions in your own words, in PROGRESS.md. Sahid will read them.

---

## Step 0 | Start clean (2 min)

```
git checkout main
git pull --rebase
git checkout -b m10-leaderboard
claude
```

Inside Claude: `/model sonnet`, then `/clear`.

**You should see:** you're on branch `m10-leaderboard`, and `git status` says the working tree is clean.

---

## Step 1 | Design the score on paper first (10 min, no code)

Before Claude writes anything, **you** decide what gets rewarded. Score out of 100:

- **Risk-adjusted return, up to 40:** your return divided by how much your portfolio moved (volatility), capped so one wild week can't win it.
- **Diversification, up to 40:** how spread out your money is (you already have `diversification()` in `lib/risk.js`). Measured by **money**, not by how many stocks you hold.
- **Lessons, up to 20:** tutorial missions you've finished.

**Think and write it down:**
1. Who should win: **+60% all in one stock**, or **+18% spread over 6 things with a small drop**? Why?
2. Could someone cheat? For example, they buy 6 tiny positions but keep 95% of their money in one stock. How does "measured by money" stop that?

Write these three example portfolios (A: all in one, B: spread out, C: the cheat) into PROGRESS.md. In Step 2 they become your tests.

---

## Step 2 | The scoring rules, tested (15 min)

Prompt:

```
Make lib/leaderboard.js. Function scorePortfolio({ returnPct, volatilityPct, diversificationScore, lessonsDone, lessonsTotal }) returns { total, parts: { risk, spread, lessons }, why } out of 100: risk-adjusted return up to 40 (return divided by volatility, capped), diversification up to 40 (weighted by money, not by number of symbols; use diversification() from lib/risk.js as the input), lessons up to 20. why is one plain sentence saying what earned the points. Function rankBoard(entries) sorts by total, ties broken by display name. Write test/leaderboard.test.js with three made-up portfolios: (a) 100% in one stock, +60%, very volatile, 0 lessons; (b) 6 holdings spread out, +18%, calm, all lessons; (c) 6 tiny positions but 95% of the money in one stock. Tests: (b) ranks above (a); (c) does not get a good spread score. Do not touch app/ or the supabase files. Run npm test.
```

**You should see:** the new leaderboard tests pass, and all your old tests still pass.

**Think:** why test the lucky portfolio (a) on purpose? (Hint: that test IS your Done when.)

```
git add -A
git commit -m "M10: leaderboard scoring rules with tests"
git push -u origin m10-leaderboard
```

---

## Step 3 | Where the board lives: Supabase (15 min)

Right now each learner can only see their own portfolio (your M8 lock). A board has to show other people's scores, but **only a display name and a score**, never their trades, cash or email.

Prompt:

```
Write supabase/m10.sql: a table leaderboard (user_id primary key references auth.users on delete cascade, display_name text 3 to 20 characters, week_id text, total int, risk int, spread int, lessons int, updated_at timestamptz). Row level security on. Any signed-in learner can read all rows; a learner can only insert or update their own row; anon gets nothing. Grant select, insert, update to authenticated. No email, real name or photo columns. Safe to run twice, same style as supabase/m8.sql.
```

Then: Supabase dashboard → SQL Editor → New query → paste all of `m10.sql` → Run.

**You should see:** "Success. No rows returned", and a new `leaderboard` table under Table Editor.

**Think:** 1. Why a separate table, instead of letting everyone read the portfolios table? 2. Why display names and not real names?

```
git add -A
git commit -m "M10: leaderboard table, display names only"
git push
```

---

## Step 4 | The leaderboard page (15 min)

Prompt:

```
Add app/leaderboard, built the same way as the other pages in app/. On first visit a signed-in learner picks a display name (3 to 20 letters or numbers, never their email). On page load and after each trade, compute their score with lib/leaderboard.js from their portfolio (volatility and diversification from lib/risk.js) and their tutorial progress (lib/tutorial.js), and save it to the leaderboard table for this week (week id from weekNumber() in lib/challenge.js). Show this week's board: rank, display name, total, and the three parts. Under it a short "Why this ranking" note: "We reward spreading risk and learning, not lucky bets. A big win on one stock scores lower than a steady, spread-out portfolio." Add Leaderboard to the nav. No new libraries. Run npm test and npm run build.
```

```
npm run dev
```

Open **http://localhost:3000/leaderboard** and sign in.

**You should see:** the name picker, then your own row on the board with three parts and the "Why this ranking" note.

```
git add -A
git commit -m "M10: leaderboard page with why-this-ranking note"
git push
```

---

## Step 5 | Check it yourself (10 min)

1. Make your portfolio spread out (5 or 6 holdings) and finish at least one lesson. Look at your score.
2. Run `npm test` one more time. The "(b) ranks above (a)" test must pass.
3. Write in PROGRESS.md: your score, its three parts, and the "why" sentence you got.

Sahid does the live check when he reviews: he signs in as "AllIn" with everything in the best stock, and your portfolio has to rank above it.

---

## Step 6 | Open the PR (5 min)

```
gh pr create --title "M10: leaderboard that rewards being responsible" --body "Done when: an all-in lucky portfolio does not top the board. Tests in test/leaderboard.test.js."
```

Send Sahid the PR link with your milestone update (the format in PLAN.md: Link, New, Learned). **Don't merge it yourself.** Sahid runs the AllIn check first.

---

## If you're stuck

- **A test fails:** paste the error into Claude with "Fix this so the test passes. Do not change what the test checks."
- **"permission denied" reading the board:** ask Claude to "add grant select on leaderboard to authenticated in m10.sql", then run it again in Supabase.
- **The push is rejected:** `git pull --rebase`, then push again (the price bot commits every day).
- **Never commit `.env.local`.**
- **Stuck for more than 15 minutes:** message Sahid with a screenshot and the step number.
