import { json } from "@/lib/server";

export const dynamic = "force-dynamic";

/** Place search for "Find a place", via OpenStreetMap Nominatim, limited to NYC. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 120);
  if (q.length < 2) return json({ results: [] });
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q, format: "jsonv2", limit: "6", addressdetails: "1", countrycodes: "us",
    viewbox: "-74.26,40.92,-73.68,40.49", bounded: "1",
  }).toString();
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "nyc-travel-planner/1.0 (personal trip site; shoha.tsuchida@gmail.com)", "Accept-Language": "en" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return json({ error: `search ${res.status}` }, 502);
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    return json({
      results: rows.map((r) => {
        const a = (r.address || {}) as Record<string, string>;
        const name = String(r.name || String(r.display_name).split(",")[0]);
        const street = [a.house_number, a.road].filter(Boolean).join(" ");
        return {
          name, lat: Number(r.lat), lng: Number(r.lon),
          address: [street, a.neighbourhood || a.suburb, a.city_district || a.borough].filter(Boolean).join(", "),
          type: String(r.type || r.category || ""),
        };
      }),
    });
  } catch (err) {
    return json({ error: String((err as Error).message || err) }, 502);
  }
}
