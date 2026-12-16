import { bucket, canEdit, db, denied, fromRow, json, notConfigured, toRow, type StopRow } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const sb = db(); if (!sb) return notConfigured();
  const { data, error } = await sb.from("trip_stops").select("*").order("day").order("sort_order");
  if (error) return json({ error: error.message }, 500);
  return json({ stops: (data as StopRow[]).map(fromRow) });
}

/** Upsert one or more stops: { stops: [...] } */
export async function PUT(req: Request) {
  const sb = db(); if (!sb) return notConfigured();
  if (!canEdit(req)) return denied();
  const body = await req.json().catch(() => null);
  const list: Record<string, unknown>[] = Array.isArray(body?.stops) ? body.stops : [];
  const rows = list.map(toRow);
  if (!rows.length || rows.length > 100 || rows.some((r) => !r)) return json({ error: "invalid_stop" }, 400);
  const { error } = await sb.from("trip_stops").upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

/** Delete stops: { ids: [...] }. Their photos go with them (DB cascade + storage cleanup). */
export async function DELETE(req: Request) {
  const sb = db(); if (!sb) return notConfigured();
  if (!canEdit(req)) return denied();
  const body = await req.json().catch(() => null);
  const ids: string[] = Array.isArray(body?.ids) ? body.ids.map(String).slice(0, 100) : [];
  if (!ids.length) return json({ error: "no_ids" }, 400);
  const { data: photos } = await sb.from("trip_photos").select("path").in("stop_id", ids);
  const { error } = await sb.from("trip_stops").delete().in("id", ids);
  if (error) return json({ error: error.message }, 500);
  if (photos?.length) await sb.storage.from(bucket()).remove(photos.map((p) => p.path));
  return json({ ok: true });
}
