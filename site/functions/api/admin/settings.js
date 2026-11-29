// PUT /api/admin/settings — save site settings (admin only). DELETE — reset to defaults.
import { verifyAccess, json } from "../../../lib/access.js";

const FILE = /^[\w.-]{1,80}\.(jpe?g|png|webp)$/i, POS = /^\d{1,3}% \d{1,3}%$/;
const SRC = /^\/(assets\/photos|media)\/([\w.-]{1,80}\.(jpe?g|png|webp))$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/, LINK = /^https?:\/\/[^\s"'<>]{1,300}$/i;
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : null);
const obj = (v) => !!v && typeof v === "object";
const place = (r) => (obj(r) && str(r.name, 120) ? { name: str(r.name, 120), location: str(r.location, 120) } : null);

// Keep only the fields the site understands, with sane types and lengths.
function clean(b) {
  const out = {};
  if (arr(b.heroPhotos, 50)) out.heroPhotos = b.heroPhotos.filter((f) => typeof f === "string" && FILE.test(f)).slice(0, 50);
  if (obj(b.focal)) out.focal = Object.fromEntries(Object.entries(b.focal).filter(([k, v]) => FILE.test(k) && POS.test(v)).slice(0, 200));
  if (arr(b.photos, 100))
    out.photos = arr(b.photos, 100).filter((p) => obj(p) && SRC.test(p.src))
      .map((p) => ({ src: p.src, title: str(p.title, 120), where: str(p.where, 120), ring: p.ring !== false }));
  if (arr(b.genres, 80))
    out.genres = arr(b.genres, 80).filter((g) => obj(g) && str(g.name, 40)).map((g) => ({ name: str(g.name, 40), solid: g.solid === true }));
  for (const k of ["residencies", "venues", "specialEvents"]) if (arr(b[k], 100)) out[k] = arr(b[k], 100).map(place).filter(Boolean);
  if (arr(b.upcoming, 60))
    out.upcoming = arr(b.upcoming, 60).filter((e) => obj(e) && DATE.test(e.date) && str(e.name, 120))
      .map((e) => ({ date: e.date, name: str(e.name, 120), location: str(e.location, 120), note: str(e.note, 160), link: LINK.test(e.link || "") ? e.link : "" }));
  if (obj(b.currentResidency)) {
    const r = b.currentResidency;
    out.currentResidency = { show: r.show === true, name: str(r.name, 120), location: str(r.location, 120), note: str(r.note, 160) };
  }
  return out;
}

// Delete uploaded photos that the saved settings no longer use.
async function prune(env, settings) {
  if (!settings.photos) return;
  const used = new Set(settings.photos.map((p) => p.src.match(SRC)).filter((m) => m && m[1] === "media").map((m) => m[2]));
  const { keys } = await env.SETTINGS_KV.list({ prefix: "photo:" });
  await Promise.all(keys.filter((k) => !used.has(k.name.slice(6))).map((k) => env.SETTINGS_KV.delete(k.name)));
}

export async function onRequestPut({ request, env }) {
  const auth = await verifyAccess(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Body must be JSON." }, 400); }
  if (!obj(body)) return json({ error: "Body must be a JSON object." }, 400);
  const settings = clean(body);
  await env.SETTINGS_KV.put("settings", JSON.stringify(settings));
  await prune(env, settings).catch(() => {});
  return json({ ok: true, settings });
}

export async function onRequestDelete({ request, env }) {   // "Reset to defaults" (uploaded photos are removed too)
  const auth = await verifyAccess(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  await env.SETTINGS_KV.delete("settings");
  await prune(env, { photos: [] }).catch(() => {});
  return json({ ok: true });
}
