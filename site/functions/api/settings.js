// GET /api/settings — public, read-only copy of the site settings saved from /admin.
export async function onRequestGet({ env }) {
  const saved = (await env.SETTINGS_KV.get("settings", "json")) || {};
  return Response.json(saved, { headers: { "Cache-Control": "public, max-age=15" } });
}
