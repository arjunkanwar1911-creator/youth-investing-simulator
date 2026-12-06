-- M9: remember how much daily-challenge bonus money a learner has been given,
-- so the bonus is never counted as profit. Safe to run more than once.
-- Paste this into Supabase, SQL Editor, and press Run.
alter table public.portfolios
  add column if not exists deposits_paise bigint not null default 0 check (deposits_paise >= 0);
