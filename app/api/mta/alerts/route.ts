import { json } from "@/lib/server";
import { fetchFeed, toNum } from "@/lib/mta";

export const dynamic = "force-dynamic";

type Alert = { id: string; routes: string[]; header: string; periods: [number, number][] };

/**
 * Subway alerts (current and planned work) for the routes on the trip.
 * The client matches each ride leg's date/time against `periods`.
 */
export async function GET() {
  try {
    const msg = await fetchFeed("camsys%2Fsubway-alerts", 120);
    const alerts: Alert[] = [];
    for (const e of msg.entity) {
      const a = e.alert; if (!a) continue;
      const routes = [...new Set((a.informedEntity || []).map((x) => (x.routeId || "").toUpperCase()).filter(Boolean))];
      if (!routes.length) continue;
      const pick = (t?: { translation?: { text?: string | null; language?: string | null }[] | null } | null) =>
        (t?.translation || []).find((x) => !x.language || x.language === "en")?.text || "";
      const header = pick(a.headerText).replace(/\s+/g, " ").trim();
      if (!header) continue;
      const periods = (a.activePeriod || []).map((p) => [toNum(p.start), toNum(p.end) || 4102444800] as [number, number]);
      alerts.push({ id: e.id, routes, header: header.slice(0, 280), periods: periods.length ? periods : [[0, 4102444800]] });
    }
    return json({ updated: toNum(msg.header?.timestamp), alerts });
  } catch (err) {
    return json({ error: String((err as Error).message || err) }, 502);
  }
}
