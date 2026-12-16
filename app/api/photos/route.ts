import { bucket, canEdit, db, denied, json, notConfigured } from "@/lib/server";

export const dynamic = "force-dynamic";

const publicUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket()}/${path}`;

export async function GET() {
  const sb = db(); if (!sb) return notConfigured();
  const { data, error } = await sb.from("trip_photos").select("*").order("created_at");
  if (error) return json({ error: error.message }, 500);
  return json({
    photos: (data || []).map((p) => ({
      id: p.id, stopId: p.stop_id, url: publicUrl(p.path), lat: p.lat, lng: p.lng, takenAt: p.taken_at, name: p.name,
    })),
  });
}

/**
 * Start an upload: { id, stopId, lat, lng, takenAt, name }.
 * Returns a signed URL the browser PUTs the JPEG to, then the row is created
 * by PATCH once the upload succeeded.
 */
export async function POST(req: Request) {
  const sb = db(); if (!sb) return notConfigured();
  if (!canEdit(req)) return denied();
  const b = await req.json().catch(() => null);
  const id = String(b?.id || "");
  if (!/^[\w-]{4,64}$/.test(id) || !b?.stopId) return json({ error: "invalid" }, 400);
  const path = `${String(b.stopId).replace(/[^\w-]/g, "")}/${id}.jpg`;
  const { data, error } = await sb.storage.from(bucket()).createSignedUploadUrl(path);
  if (error || !data) return json({ error: error?.message || "sign_failed" }, 500);
  return json({ uploadUrl: data.signedUrl, path, url: publicUrl(path) });
}

/** Finish an upload: same body plus { path }. */
export async function PATCH(req: Request) {
  const sb = db(); if (!sb) return notConfigured();
  if (!canEdit(req)) return denied();
  const b = await req.json().catch(() => null);
  if (!b?.id || !b?.path || !b?.stopId) return json({ error: "invalid" }, 400);
  const lat = Number(b.lat), lng = Number(b.lng);
  const { error } = await sb.from("trip_photos").upsert({
    id: String(b.id).slice(0, 64), stop_id: String(b.stopId).slice(0, 64), path: String(b.path).slice(0, 200),
    lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null,
    taken_at: b.takenAt || null, name: b.name ? String(b.name).slice(0, 120) : null,
  });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

export async function DELETE(req: Request) {
  const sb = db(); if (!sb) return notConfigured();
  if (!canEdit(req)) return denied();
  const b = await req.json().catch(() => null);
  const id = String(b?.id || "");
  const { data } = await sb.from("trip_photos").select("path").eq("id", id).maybeSingle();
  const { error } = await sb.from("trip_photos").delete().eq("id", id);
  if (error) return json({ error: error.message }, 500);
  if (data?.path) await sb.storage.from(bucket()).remove([data.path]);
  return json({ ok: true });
}
