// Shared helpers: logo mounting, strobe-ring generator, scroll reveal, templating.
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

  // Inject the real logo SVG and give each strobe dot a stagger index (center-out).
  function mountLogo(el) {
    el.innerHTML = window.LOGO_SVG;
    const dots = [...el.querySelectorAll(".logo-dots circle")];
    dots.forEach((c) => {
      const dx = Math.abs(parseFloat(c.getAttribute("cx")) - 545);
      c.style.setProperty("--d", (dx / 470).toFixed(3)); // 0 center → 1 edge
      c.style.transformOrigin = `${c.getAttribute("cx")}px ${c.getAttribute("cy")}px`;
    });
    return { svg: el.querySelector("svg"), dots };
  }

  // Build a full turntable strobe ring: 4 concentric rows of dots, each row offset.
  // Returns an <svg> string. size = viewBox width.
  function strobeRing({ size = 1000, rows = 4, count = 90, inner = 0.72, gap = 0.055, dot = 0.011, cls = "" } = {}) {
    const c = size / 2;
    let out = `<svg class="strobe-ring ${cls}" viewBox="0 0 ${size} ${size}" aria-hidden="true">`;
    for (let r = 0; r < rows; r++) {
      const radius = c * (inner + r * gap);
      const n = count + r * 4;
      const off = r % 2 ? Math.PI / n : 0;
      const rad = size * dot * (0.8 + r * 0.12);
      out += `<g class="row row-${r}">`;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + off;
        out += `<circle cx="${(c + Math.cos(a) * radius).toFixed(1)}" cy="${(c + Math.sin(a) * radius).toFixed(1)}" r="${rad.toFixed(1)}" style="--i:${i};--n:${n}"/>`;
      }
      out += `</g>`;
    }
    return out + `</svg>`;
  }

  // Add .in to [data-reveal] elements as they enter the viewport.
  function reveal(root = document) {
    const els = root.querySelectorAll("[data-reveal]");
    if (reduce || !("IntersectionObserver" in window)) return els.forEach((e) => e.classList.add("in"));
    const io = new IntersectionObserver((ents) => ents.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    els.forEach((e) => io.observe(e));
  }

  // Per-frame scroll callback with page progress + element progress helper.
  function onScroll(fn) {
    let ticking = false;
    const run = () => { ticking = false; fn(scrollY, document.documentElement.scrollHeight - innerHeight); };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    addEventListener("resize", run);
    run();
  }
  // 0 when el's top hits viewport bottom, 1 when its bottom leaves viewport top.
  function progress(el) {
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
  }

  const S = () => window.SITE;
  const tpl = {
    bio: () => S().bio.map((p) => `<p data-reveal>${esc(p)}</p>`).join(""),
    list: (rows, cls = "") => `<ul class="vlist ${cls}">${rows.map(([n, l]) => `<li data-reveal><span>${esc(n)}</span><span class="loc">${esc(l)}</span></li>`).join("")}</ul>`,
    genres: (cls = "chip") => S().genres.map((g, i) => `<span class="${cls}" style="--i:${i}">${esc(g)}</span>`).join(""),
    form: () => `
      <form class="book-form" action="${S().booking.formAction}" method="POST">
        <input type="hidden" name="_subject" value="New booking request from DJ U-Sho website">
        <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">
        <div class="f"><label for="name">Name</label><input id="name" name="name" required></div>
        <div class="f"><label for="email">Email</label><input id="email" type="email" name="email" required></div>
        <div class="row2">
          <div class="f"><label for="eventDate">Event date</label><input id="eventDate" type="date" name="eventDate"></div>
          <div class="f"><label for="eventType">Event type</label><select id="eventType" name="eventType"><option value="">Select one</option><option>Wedding</option><option>Club night</option><option>Private party</option><option>Corporate</option><option>Other</option></select></div>
        </div>
        <div class="f"><label for="location">Location</label><input id="location" name="location" placeholder="City, venue, or address"></div>
        <div class="f"><label for="message">Message</label><textarea id="message" name="message" placeholder="Tell me about your event — vibe, crowd, must-play songs, anything that helps."></textarea></div>
        <button class="btn" type="submit">Send booking request</button>
        <p class="ok" hidden>Thanks — your message has been sent. I'll get back to you within a few days.</p>
        <p class="ok err" hidden style="color:#ff8a9e">Something went wrong sending your message. Please try again.</p>
      </form>`
  };

  window.FX = { mountLogo, strobeRing, reveal, onScroll, progress, tpl, reduce, esc };
})();
