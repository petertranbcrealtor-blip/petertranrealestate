-- Bundle 2 migration — run ONCE in the Supabase SQL editor
-- (Project > SQL Editor > New query > paste this > Run)
-- Adds Hot/Warm/Cold priority and a follow-up date to the leads table.
-- Safe to run more than once: every statement is "if not exists".

alter table leads add column if not exists priority text;
  -- 'hot' | 'warm' | 'cold' | null (null = not set yet)

alter table leads add column if not exists follow_up_at date;
  -- the date Peter wants to follow up with this lead; null = no follow-up set

create index if not exists leads_follow_up_at_idx on leads (follow_up_at);
create index if not exists leads_priority_idx on leads (priority);
