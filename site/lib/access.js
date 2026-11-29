// Shared admin check for Pages Functions: only requests carrying a valid Cloudflare Access
// token for this app get through (fails closed if Access isn't configured).
//
// Environment (wrangler.toml [vars] + Pages secret):
//   ACCESS_TEAM_DOMAIN  e.g. https://yourteam.cloudflareaccess.com
//   ACCESS_AUD          the "Application Audience (AUD) Tag" of the Access app protecting /admin and /api/admin
//   ADMIN_EMAILS        comma-separated list of emails allowed to save (optional extra check)
//   DEV_NO_AUTH         "1" in .dev.vars skips the check, and only for requests to localhost

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
export const json = (obj, status = 200) => Response.json(obj, { status });

async function check(request, env) {
  const host = new URL(request.url).hostname;
  if (env.DEV_NO_AUTH === "1" && (host === "localhost" || host === "127.0.0.1")) return { ok: true };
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

export const verifyAccess = (request, env) => check(request, env).catch(() => ({ ok: false, status: 401, error: "Sign-in check failed." }));
