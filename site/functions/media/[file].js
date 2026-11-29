// GET /media/<file> — serve a photo uploaded from /admin (stored in KV).
export async function onRequestGet({ params, env }) {
  const file = String(params.file || "");
  if (!/^[\w.-]{1,80}\.(jpe?g|png|webp)$/i.test(file)) return new Response("Not found", { status: 404 });
  const { value, metadata } = await env.SETTINGS_KV.getWithMetadata("photo:" + file, { type: "stream", cacheTtl: 86400 });
  if (!value) return new Response("Not found", { status: 404 });
  return new Response(value, {
    headers: { "Content-Type": metadata?.type || "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" }
  });
}
