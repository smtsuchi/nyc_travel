-- NYC trip planner: stops, photos and small settings.
-- Run in the Supabase SQL editor (or `supabase db push`). Safe to run in the
-- wedding project: every name is prefixed with trip_.

create table if not exists trip_stops (
  id text primary key,
  day smallint not null check (day between 0 and 2),
  sort_order real not null default 0,
  name text not null,
  sub text not null default '',
  tip text not null default '',
  lat double precision not null,
  lng double precision not null,
  dur integer not null default 30,
  kind text not null default 'landmark',
  fixed text not null default '',          -- 'HH:MM' or ''
  mode text not null default 'auto',       -- auto | walk | transit | taxi
  cover text,                              -- photo id used on the video card
  updated_at timestamptz not null default now()
);
create index if not exists trip_stops_day on trip_stops(day, sort_order);

create table if not exists trip_photos (
  id text primary key,
  stop_id text not null references trip_stops(id) on delete cascade,
  path text not null,                      -- object path in the storage bucket
  lat double precision,
  lng double precision,
  taken_at timestamptz,
  name text,
  created_at timestamptz not null default now()
);
create index if not exists trip_photos_stop on trip_photos(stop_id);

create table if not exists trip_meta (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Only the server (secret key) touches these tables; the browser goes through /api.
alter table trip_stops enable row level security;
alter table trip_photos enable row level security;
alter table trip_meta enable row level security;

-- Public-read bucket for photos (uploads use signed URLs issued by /api/photos).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', true, 10485760, array['image/jpeg'])
on conflict (id) do nothing;
