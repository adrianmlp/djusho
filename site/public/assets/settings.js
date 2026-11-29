// Editable site settings (controlled from /admin). Stored in Cloudflare KV, served by /api/settings.
(function () {
  const genres = window.SITE.genres;
  const DEFAULTS = {
    heroPhotos: ["Priv_Austin.jpg", "Olympia_Conv.jpg", "Bungalow.jpg", "Prov_StGeorge.jpg", "Myst_LV.jpg", "Lululemon.jpg"],
    // focal point per photo (object-position), so faces stay in frame on any screen shape
    focal: {
      "Beginning1996.jpg": "45% 45%", "Bungalow.jpg": "38% 38%", "FlyBallLA.jpg": "60% 55%",
      "Lululemon.jpg": "24% 40%", "Magic_Convention.jpg": "46% 28%", "Myst_LV.jpg": "52% 50%",
      "Olympia_Conv.jpg": "72% 35%", "Priv_Austin.jpg": "40% 35%", "Prov_StGeorge.jpg": "72% 45%"
    },
    // "solid" = white fill, "outline" = stroke only
    genreStyle: Object.fromEntries(genres.map((g, i) => [g, i % 3 === 2 ? "solid" : "outline"])),
    currentResidency: { show: true, name: "Eight Nine Eight Cigar Lounge", location: "Washington, MO", note: "" }
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const file = (src) => src.split("/").pop();
  function merge(saved) {
    saved = saved && typeof saved === "object" ? saved : {};
    return {
      ...clone(DEFAULTS), ...saved,
      heroPhotos: Array.isArray(saved.heroPhotos) && saved.heroPhotos.length ? saved.heroPhotos : clone(DEFAULTS.heroPhotos),
      focal: { ...DEFAULTS.focal, ...(saved.focal || {}) },
      genreStyle: { ...DEFAULTS.genreStyle, ...(saved.genreStyle || {}) },
      currentResidency: { ...DEFAULTS.currentResidency, ...(saved.currentResidency || {}) }
    };
  }
  const fetchSaved = () => fetch("/api/settings", { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  window.SETTINGS = {
    DEFAULTS, file, merge,
    defaults: () => merge({}),
    ready: fetchSaved().then(merge),                       // resolves to the live settings (defaults if none saved)
    reload: () => fetchSaved().then(merge),
    save: (s) => fetch("/api/admin/settings", {
      method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(s)
    }),
    reset: () => fetch("/api/admin/settings", { method: "DELETE", credentials: "same-origin" }),
    focalFor: (s, src) => s.focal[file(src)] || "50% 50%"
  };
})();
