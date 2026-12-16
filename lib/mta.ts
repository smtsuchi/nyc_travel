import GtfsRealtimeBindings from "gtfs-realtime-bindings";

const BASE = process.env.MTA_FEED_BASE || "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/";

/** Which realtime feed carries each subway route. */
export function feedFor(route: string): string | null {
  const r = route.toUpperCase();
  if (/^[ACE]$|^H$|^FS$/.test(r)) return "nyct%2Fgtfs-ace";
  if (/^[BDFM]$|^FX$/.test(r)) return "nyct%2Fgtfs-bdfm";
  if (r === "G") return "nyct%2Fgtfs-g";
  if (/^[JZ]$/.test(r)) return "nyct%2Fgtfs-jz";
  if (/^[NQRW]$/.test(r)) return "nyct%2Fgtfs-nqrw";
  if (r === "L") return "nyct%2Fgtfs-l";
  if (r === "SI" || r === "SIR") return "nyct%2Fgtfs-si";
  if (/^[1-7]X?$|^GS$|^S$/.test(r)) return "nyct%2Fgtfs";
  return null;
}

export async function fetchFeed(path: string, revalidate = 20) {
  const res = await fetch(BASE + path, { next: { revalidate } });
  if (!res.ok) throw new Error(`MTA ${path} ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  return GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(buf);
}

export const toNum = (v: unknown): number => (v == null ? 0 : typeof v === "number" ? v : Number(String(v)));
