import { json } from "@/lib/server";
import { feedFor, fetchFeed, toNum } from "@/lib/mta";

export const dynamic = "force-dynamic";

/**
 * Next trains for one ride leg.
 * GET /api/mta/next?route=F&from=D17&to=F18
 * Only trains that stop at `from` and later at `to` count, which also
 * picks the right direction without needing it from the client.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const route = (u.searchParams.get("route") || "").toUpperCase();
  const from = (u.searchParams.get("from") || "").toUpperCase();
  const to = (u.searchParams.get("to") || "").toUpperCase();
  const feed = feedFor(route);
  if (!feed || !/^[A-Z0-9]{2,5}$/.test(from) || !/^[A-Z0-9]{2,5}$/.test(to)) return json({ error: "invalid" }, 400);
  try {
    const msg = await fetchFeed(feed);
    const now = Date.now() / 1000;
    const out: { dep: number; arr: number | null; route: string }[] = [];
    for (const e of msg.entity) {
      const tu = e.tripUpdate; if (!tu) continue;
      const r = (tu.trip?.routeId || "").toUpperCase();
      if (r !== route && !(route.length === 1 && r === route + "X")) continue;
      const stus = tu.stopTimeUpdate || [];
      const i = stus.findIndex((s) => (s.stopId || "").toUpperCase().startsWith(from));
      if (i < 0) continue;
      const j = stus.findIndex((s, k) => k > i && (s.stopId || "").toUpperCase().startsWith(to));
      if (j < 0) continue;
      const dep = toNum(stus[i].departure?.time) || toNum(stus[i].arrival?.time);
      const arr = toNum(stus[j].arrival?.time) || toNum(stus[j].departure?.time) || null;
      if (dep && dep > now - 30) out.push({ dep, arr, route: r });
    }
    out.sort((a, b) => a.dep - b.dep);
    return json({ updated: toNum(msg.header?.timestamp), now: Math.round(now), trains: out.slice(0, 4) });
  } catch (err) {
    return json({ error: String((err as Error).message || err) }, 502);
  }
}
