import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

let client: SupabaseClient | null = null;

/** Server-only Supabase client (secret key). Null when the env isn't set. */
export function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return (client ??= createClient(url, key, { auth: { persistSession: false } }));
}

export const bucket = () => process.env.TRIP_PHOTO_BUCKET || "trip-photos";

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const notConfigured = () => json({ error: "not_configured" }, 503);

/** Writes need the passcode from TRIP_EDIT_CODE (sent as x-trip-code). No passcode set = no writes. */
export function canEdit(req: Request): boolean {
  const code = process.env.TRIP_EDIT_CODE;
  if (!code) return false;
  const given = req.headers.get("x-trip-code") || "";
  if (given.length !== code.length) return false;
  let diff = 0;
  for (let i = 0; i < code.length; i++) diff |= code.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
export const denied = () => json({ error: "edit_code_required" }, 401);

export type StopRow = {
  id: string; day: number; sort_order: number; name: string; sub: string; tip: string;
  lat: number; lng: number; dur: number; kind: string; fixed: string; mode: string; cover: string | null;
};

const KINDS = new Set(["train", "hotel", "market", "tree", "landmark", "food", "ferry", "lights", "park", "view", "rest"]);
const MODES = new Set(["auto", "walk", "transit", "taxi"]);
const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : NaN);

/** Client stop object -> DB row, or null when invalid. */
export function toRow(s: Record<string, unknown>): StopRow | null {
  const id = str(s.id, 64);
  const lat = num(s.lat), lng = num(s.lng), day = num(s.day);
  if (!/^[\w-]{2,64}$/.test(id) || !(lat > 40.3 && lat < 41.2) || !(lng > -74.5 && lng < -73.4) || ![0, 1, 2].includes(day)) return null;
  const fixed = str(s.fixed, 5);
  return {
    id, day, lat, lng,
    sort_order: num(s.order) || 0,
    name: str(s.name, 120) || "Stop",
    sub: str(s.sub, 200), tip: str(s.tip, 400),
    dur: Math.max(0, Math.min(600, Math.round(num(s.dur) || 0))),
    kind: KINDS.has(String(s.kind)) ? String(s.kind) : "landmark",
    fixed: /^\d{2}:\d{2}$/.test(fixed) ? fixed : "",
    mode: MODES.has(String(s.mode)) ? String(s.mode) : "auto",
    cover: s.cover ? str(s.cover, 64) : null,
  };
}
export function fromRow(r: StopRow) {
  const { sort_order, ...rest } = r;
  return { ...rest, order: sort_order };
}
