# NYC at Christmas

Trip planner for Dec 20–22, 2026: a 3D night map of New York with the day's stops, routes on foot, by subway and on the Staten Island Ferry, photos pinned to the stops they were taken at, and a "Play the day" flyover for screen recording.

The page is a static app in `public/` (MapLibre GL, no framework). Next.js only provides the API routes and hosting on Vercel.

## How it works

| Piece | Where | Notes |
|---|---|---|
| Map | `public/app.js` | Streets and real 3D buildings from [OpenFreeMap](https://openfreemap.org) (OpenStreetMap, no key). Falls back to a bundled stylised city (`data/city-model.json`) if tiles can't load; the map button toggles between them. |
| Routing | `public/router.js` | Runs in the browser. Dijkstra over a station/route-node graph built from the MTA's static GTFS for the three trip dates (including planned weekend work). Walks follow the Manhattan grid, fitted to subway station positions. |
| Sync | `app/api/stops`, `app/api/photos`, `app/api/meta` | Supabase tables `trip_stops`, `trip_photos`, `trip_meta` and the `trip-photos` storage bucket. The browser never talks to Supabase directly: reads are open, writes need `TRIP_EDIT_CODE`. Photos upload straight to Storage through signed URLs (no Vercel body-size limit). |
| Live MTA | `app/api/mta/alerts`, `app/api/mta/next` | Proxies the MTA's GTFS-realtime feeds (no API key). Alerts are matched to each ride by route and the leg's date and time, so planned work shows up ahead of the trip. "Next trains" keeps only trains that stop at the boarding station and later at the alighting one, which also gets the direction right. |
| Place search | `app/api/geocode` | OpenStreetMap Nominatim, limited to the five boroughs. |

Without the Supabase env vars the page still works, saving to that browser only (localStorage and IndexedDB).

## Set up

1. **Database.** In the Supabase project (the wedding one is fine; everything is prefixed `trip_`), open the SQL editor and run `supabase/migrations/001_trip.sql`. It creates the three tables with RLS on and the public `trip-photos` bucket.
2. **Vercel.** Import this repo as a new project (Framework preset: Next.js) and add these environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`: same value as the wedding project
   - `SUPABASE_SECRET_KEY`: same value as the wedding project
   - `TRIP_EDIT_CODE`: a passcode you choose; you type it once per device to edit
3. **Subdomain.** In the new Vercel project, go to Settings > Domains and add `nyc.<your domain>`. Vercel shows the DNS record to add (usually a CNAME to `cname.vercel-dns.com`). If the domain's DNS is already on Vercel, it connects by itself.
4. Open the site. It offers to save the planned itinerary, asks for the passcode, and from then on syncs between devices.

Local dev: `cp .env.example .env.local`, fill it in, then `npm install && npm run dev`.

## Rebuilding the data

`public/data/` is generated and committed. To refresh the subway schedule (the MTA republishes it often) or change the dates:

```bash
pip install shapely numpy
TRIP_DATES=20261220,20261221,20261222 npm run data
```

`scripts/build_plan.py` holds the original itinerary (`data/plan.json`). It only seeds the database; edits made on the site live in Supabase.

## Recording a reel

Pick a day, then click **Play the day**. Turn on **9:16 frame** and **Hide buttons**, start the screen recorder and press Space. Esc exits.

## Data and credits

MTA static and realtime GTFS (MTA terms of use) · OpenStreetMap contributors via OpenMapTiles and OpenFreeMap · Nominatim · NYC borough outlines (NYC Open Data) · US county shapes (us-atlas, US Census).
