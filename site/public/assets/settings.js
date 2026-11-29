// Editable site settings (controlled from /admin). Stored in Cloudflare KV, served by /api/settings.
// Anything not saved yet falls back to the copy in content.js.
(function () {
  const S = window.SITE;
  const file = (src) => src.split("/").pop();
  const pairs = (rows) => rows.map(([name, location]) => ({ name, location }));
  const DEFAULTS = {
    heroPhotos: ["Priv_Austin.jpg", "Olympia_Conv.jpg", "Bungalow.jpg", "Prov_StGeorge.jpg", "Myst_LV.jpg", "Lululemon.jpg"],
    // focal point per photo (object-position), so faces stay in frame on any screen shape
    focal: {
      "Beginning1996.jpg": "45% 45%", "Bungalow.jpg": "38% 38%", "FlyBallLA.jpg": "60% 55%",
      "Lululemon.jpg": "24% 40%", "Magic_Convention.jpg": "46% 28%", "Myst_LV.jpg": "52% 50%",
      "Olympia_Conv.jpg": "72% 35%", "Priv_Austin.jpg": "40% 35%", "Prov_StGeorge.jpg": "72% 45%"
    },
    // every photo, in photo-scroller order; ring = shown in the scroller
    photos: S.photos.map((p) => ({ src: "/" + p.src.replace(/^\//, ""), title: p.title, where: p.where, ring: true })),
    // ticker order; solid = white fill, otherwise outline
    genres: S.genres.map((name, i) => ({ name, solid: i % 3 === 2 })),
    currentResidency: { show: true, name: "Eight Nine Eight Cigar Lounge", location: "Washington, MO", note: "" },
    residencies: pairs(S.residencies),
    venues: pairs(S.venues),
    specialEvents: pairs(S.specialEvents),
    upcoming: []   // { date: "YYYY-MM-DD", name, location, note, link }
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const list = (v, d) => (Array.isArray(v) ? v : clone(d));
  function merge(saved) {
    saved = saved && typeof saved === "object" ? saved : {};
    const d = clone(DEFAULTS);
    // settings saved before genres were editable only stored a style per name
    const genres = Array.isArray(saved.genres) ? saved.genres
      : saved.genreStyle ? S.genres.map((name) => ({ name, solid: saved.genreStyle[name] === "solid" })) : d.genres;
    return {
      heroPhotos: Array.isArray(saved.heroPhotos) && saved.heroPhotos.length ? saved.heroPhotos : d.heroPhotos,
      focal: { ...d.focal, ...(saved.focal || {}) },
      photos: list(saved.photos, d.photos),
      genres,
      currentResidency: { ...d.currentResidency, ...(saved.currentResidency || {}) },
      residencies: list(saved.residencies, d.residencies),
      venues: list(saved.venues, d.venues),
      specialEvents: list(saved.specialEvents, d.specialEvents),
      upcoming: list(saved.upcoming, d.upcoming)
    };
  }
  // upcoming events from today on, soonest first
  const today = () => { const n = new Date(); return new Date(n.getTime() - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const upcoming = (s) => s.upcoming.filter((e) => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  const fetchSaved = () => fetch("/api/settings", { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  window.SETTINGS = {
    DEFAULTS, file, merge, upcoming, today,
    defaults: () => merge({}),
    ready: fetchSaved().then(merge),                       // resolves to the live settings (defaults if none saved)
    reload: () => fetchSaved().then(merge),
    save: (s) => fetch("/api/admin/settings", {
      method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(s)
    }),
    reset: () => fetch("/api/admin/settings", { method: "DELETE", credentials: "same-origin" }),
    upload: (blob) => fetch("/api/admin/photos", { method: "POST", headers: { "Content-Type": blob.type }, credentials: "same-origin", body: blob }),
    focalFor: (s, src) => s.focal[file(src)] || "50% 50%"
  };
})();
