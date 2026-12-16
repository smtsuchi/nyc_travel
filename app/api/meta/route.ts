import { canEdit, db, denied, json, notConfigured } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const sb = db(); if (!sb) return notConfigured();
  const { data, error } = await sb.from("trip_meta").select("key,value");
  if (error) return json({ error: error.message }, 500);
  return json({ meta: Object.fromEntries((data || []).map((r) => [r.key, r.value])) });
}

/** { key: "titles", value: [...] } */
export async function PUT(req: Request) {
  const sb = db(); if (!sb) return notConfigured();
  if (!canEdit(req)) return denied();
  const body = await req.json().catch(() => null);
  if (body?.key !== "titles" || !Array.isArray(body.value) || body.value.length !== 3) return json({ error: "invalid" }, 400);
  const value = body.value.map((t: unknown) => String(t ?? "").slice(0, 80));
  const { error } = await sb.from("trip_meta").upsert({ key: "titles", value, updated_at: new Date().toISOString() });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}

/** Check a passcode without writing anything. */
export async function POST(req: Request) {
  return canEdit(req) ? json({ ok: true }) : denied();
}
