-- Innometrics Hotels: table for quote requests and demo-call requests.
-- Run once in Supabase: SQL Editor -> New query -> paste everything -> Run.

create table if not exists public.hotel_leads (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  kind          text not null default 'quote' check (kind in ('quote', 'demo')),
  status        text not null default 'new'
                check (status in ('new', 'contacted', 'quote_sent', 'won', 'lost')),
  lang          text default 'en',
  hotel_name    text not null,
  country       text,
  city          text,
  rooms         integer,
  contact_name  text not null,
  contact_role  text,
  email         text not null,
  phone         text,
  quantity      integer,
  duration      text,           -- season | annual | event
  branding      text,           -- yes | no | unsure
  comments      text,
  demo_at       text,           -- requested demo date & time, e.g. 2027-02-10 11:00
  demo_timezone text,
  notes         text default ''  -- your private notes from the admin page
);

create index if not exists hotel_leads_created_at_idx on public.hotel_leads (created_at desc);

-- Security: Row Level Security ON and no public policies.
-- The website talks to this table only from the server with the secret
-- service-role key, so nobody can read the requests from the browser.
alter table public.hotel_leads enable row level security;
