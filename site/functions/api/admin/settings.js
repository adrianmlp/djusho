// PUT /api/admin/settings — save site settings. Only accepts requests carrying a valid
// Cloudflare Access token for this app (fails closed if Access isn't configured yet).
//
// Required environment variables (Pages project → Settings → Variables):
//   ACCESS_TEAM_DOMAIN  e.g. https://yourteam.cloudflareaccess.com
//   ACCESS_AUD          the "Application Audience (AUD) Tag" of the Access app protecting /admin and /api/admin
//   ADMIN_EMAILS        comma-separated list of emails allowed to save (optional extra check)

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const json = (obj, status = 200) => Response.json(obj, { status });

async function verifyAccess(request, env) {
  const team = (env.ACCESS_TEAM_DOMAIN || "").replace(/\/$/, ""), aud = env.ACCESS_AUD;
  if (!team || !aud) return { ok: false, status: 503, error: "Admin login is not set up yet (Cloudflare Access)." };
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return { ok: false, status: 401, error: "Not signed in." };
  const [h, p, sig] = token.split(".");
  if (!h || !p || !sig) return { ok: false, status: 401, error: "Bad token." };
  const header = JSON.parse(new TextDecoder().decode(b64url(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64url(p)));
  const { keys } = await (await fetch(`${team}/cdn-cgi/access/certs`, { cf: { cacheTtl: 3600 } })).json();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk || header.alg !== "RS256") return { ok: false, status: 401, error: "Unknown signing key." };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(sig), new TextEncoder().encode(`${h}.${p}`));
  const now = Date.now() / 1000;
  const audOk = Array.isArray(payload.aud) ? payload.aud.includes(aud) : payload.aud === aud;
  if (!valid || !audOk || payload.iss !== team || !(payload.exp > now)) return { ok: false, status: 401, error: "Invalid or expired sign-in." };
  const allow = (env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (allow.length && !allow.includes(String(payload.email || "").toLowerCase())) return { ok: false, status: 403, error: "This account can't edit the site." };
  return { ok: true };
}

// Keep only the fields the site understands, with sane types and lengths.
function clean(body) {
  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const fileRe = /^[\w.-]{1,80}\.(jpe?g|png|webp)$/i, posRe = /^\d{1,3}% \d{1,3}%$/;
  const out = {};
  if (Array.isArray(body.heroPhotos)) out.heroPhotos = body.heroPhotos.filter((f) => typeof f === "string" && fileRe.test(f)).slice(0, 50);
  if (body.focal && typeof body.focal === "object")
    out.focal = Object.fromEntries(Object.entries(body.focal).filter(([k, v]) => fileRe.test(k) && posRe.test(v)).slice(0, 100));
  if (body.genreStyle && typeof body.genreStyle === "object")
    out.genreStyle = Object.fromEntries(Object.entries(body.genreStyle).filter(([k, v]) => k.length <= 40 && (v === "solid" || v === "outline")).slice(0, 100));
  if (body.currentResidency && typeof body.currentResidency === "object") {
    const r = body.currentResidency;
    out.currentResidency = { show: r.show === true, name: str(r.name, 120), location: str(r.location, 120), note: str(r.note, 160) };
  }
  return out;
}

export async function onRequestPut({ request, env }) {
  const auth = await verifyAccess(request, env).catch(() => ({ ok: false, status: 401, error: "Sign-in check failed." }));
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Body must be JSON." }, 400); }
  const settings = clean(body);
  await env.SETTINGS_KV.put("settings", JSON.stringify(settings));
  return json({ ok: true, settings });
}

export async function onRequestDelete({ request, env }) {   // "Reset to defaults"
  const auth = await verifyAccess(request, env).catch(() => ({ ok: false, status: 401, error: "Sign-in check failed." }));
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  await env.SETTINGS_KV.delete("settings");
  return json({ ok: true });
}
