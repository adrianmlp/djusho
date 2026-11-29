// POST /api/admin/photos — upload one photo (raw image bytes in the body). Admin only.
// Photos are stored in KV as "photo:<file>" and served from /media/<file>.
// They become part of the site once the admin saves settings that list them; unused uploads are pruned on save.
import { verifyAccess, json } from "../../../lib/access.js";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 8 * 1024 * 1024;

export async function onRequestPost({ request, env }) {
  const auth = await verifyAccess(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES[type]) return json({ error: "Upload a JPEG, PNG or WebP image." }, 415);
  const data = await request.arrayBuffer();
  if (!data.byteLength) return json({ error: "Empty upload." }, 400);
  if (data.byteLength > MAX) return json({ error: "Photo is too large (8 MB max)." }, 413);
  const rand = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const file = `${Date.now().toString(36)}-${rand}.${TYPES[type]}`;
  await env.SETTINGS_KV.put("photo:" + file, data, { metadata: { type } });
  return json({ ok: true, file, src: "/media/" + file });
}
