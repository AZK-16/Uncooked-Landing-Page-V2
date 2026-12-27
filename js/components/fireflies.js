/* ============================================================
   fireflies — scatters warm glowing points round the laptop in a
   horizon scene. looks + motion speed: css/components/fireflies.css

   fills every [data-fireflies] element. positions are seeded, so the
   pattern is the same on every visit, and they're in laptop units
   (see the css), so nothing needs recalculating on resize. they keep
   clear of the laptop itself: beside the lid and the base, in the sky
   either side of it, on the ground below the grass line (never on the
   grass's edge, where a glow would look cut off), and a few small ones in
   the grass under its base. denser near the laptop, thinning outwards.

   a count of its own: <div class="scene-fireflies" data-fireflies data-count="16">
   ============================================================ */

(() => {
  /* ---- settings ---- */
  const COUNT  = 22;               // how many (data-count on the element overrides it; was 28)
  const LEFT   = .5;               // share on the laptop's left, exactly (.5 = half each side: 11 / 11; was a .42 chance each)
  const SEED   = 11;               // change for a different scatter
  /* the three sizes: share of the count, glow diameter (px at the full-size laptop, 680px wide;
     smaller laptops scale them down), brightness at its peak (0–1) */
  const TIERS = [
    { name: 'lg', share: .14, size: [44, 62], bright: [.7, .92] },   // a few large, soft, out-of-focus glows (bright was .55–.8)
    { name: 'md', share: .36, size: [19, 31], bright: [.7, 1] },     // medium (was 22–36)
    { name: 'sm', share: .5,  size: [11, 16], bright: [.5, .95] },   // small, fine points (was 13–19)
  ];
  const DRIFT_X   = [3, 8];        // px each one wanders sideways (each way)…
  const DRIFT_Y   = [5, 12];       // …and up and down
  const DRIFT_S   = [9, 16];       // seconds for one drift loop
  const PULSE_S   = [3.5, 7.5];    // seconds for one breath of brightness
  const PULSE_LOW = [.35, .8];     // how dim a breath gets (share of its peak; higher = subtler)
  const SPACING   = .055;          // least distance between two, in laptop widths
  const EVENNESS  = 4;             // spots each one tries before taking the one furthest from the rest
                                   // (1 = the first that fits: clumpier; higher = more even)

  /* where they go, in laptop units (x: widths from the centre, y: heights from the laptop's top).
     each zone: its share, its height band, and whether it's beside the laptop or under it */
  const ZONES = [
    { share: .18, y: [-.1, .22] },              // the sky either side of the lid
    { share: .5,  y: [.47, .75] },              // the ground beside the laptop, just under the grass
    { share: .22, y: [.75, 1.05] },             // low, beside the base
    { share: .1,  y: [1.03, 1.09], under: 1 },  // in the grass under the base (small ones only)
  ];
  const LID_EDGE  = .4;            // the lid's sides (laptop widths from the centre)…
  const BASE_EDGE = .52;           // …and the base's, which is wider
  const BASE_TOP  = .64;           // where the base starts (laptop heights)
  const REACH     = .42;           // how far out from the laptop they spread (laptop widths; was .5)
  /* the back grass's edge (laptop heights): kept clear, glow included, so no glow meets the
     silhouette's edge and looks cut off */
  const GRASS_EDGE = [.2, .47];
  const LAPTOP_W  = 680, RATIO = .71087;

  /* small seeded random number generator (mulberry32) */
  const rng = seed => () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  function build(el) {
    const count = +el.dataset.count || COUNT;
    const rand = rng(SEED);
    const span = ([lo, hi]) => lo + rand() * (hi - lo);
    const pick = list => { let r = rand() * list.reduce((n, z) => n + z.share, 0); return list.find(z => (r -= z.share) < 0) || list[0]; };
    const placed = [];
    let html = '';

    const tiers = [];
    TIERS.forEach((t, k) => { for (let n = k === TIERS.length - 1 ? count - tiers.length : Math.round(count * t.share); n > 0; n--) tiers.push(t); });

    tiers.forEach((t, k) => {
      const side = Math.floor((k + 1) * LEFT) > Math.floor(k * LEFT) ? -1 : 1;   // spreads the left share evenly through every size
      const d = span(t.size), s = d / LAPTOP_W, r = s / 2;
      let best = null;
      for (let tries = 0, found = 0; tries < 200 && found < EVENNESS; tries++) {
        const zone = pick(t.name === 'sm' ? ZONES : ZONES.filter(z => !z.under));
        let y = span(zone.y);
        if (t.name === 'lg') y = Math.max(y, .12);                // large glows stay clear of the scene's top edge
        let x;
        if (zone.under) x = rand() * .42 * side;
        else {
          const edge = (y < BASE_TOP ? LID_EDGE : BASE_EDGE) + r + .02;   // clear of the laptop, halo included
          x = (edge + REACH * Math.pow(rand(), 1.5)) * side;        // denser near the laptop
        }
        const rh = r / RATIO;                                     // its radius in laptop heights
        if (y + rh > GRASS_EDGE[0] && y - rh < GRASS_EDGE[1]) continue;
        const gap = placed.reduce((g, p) => Math.min(g, Math.hypot(p.x - x, (p.y - y) * RATIO) - p.r - r), Infinity);
        if (gap < SPACING) continue;
        found++;
        if (!best || gap > best.gap) best = { x, y, gap };
      }
      if (best) {
        const { x, y } = best;
        placed.push({ x, y, r });
        const sign = () => (rand() < .5 ? -1 : 1);
        html += `<i class="ff ff--${t.name}" style="`
          + `--ff-x:${x.toFixed(3)};--ff-y:${y.toFixed(3)};--ff-s:${s.toFixed(4)};--ff-a:${span(t.bright).toFixed(2)};`
          + `--ff-dx:${(span(DRIFT_X) * sign()).toFixed(1)}px;--ff-dy:${(span(DRIFT_Y) * sign()).toFixed(1)}px;`
          + `--ff-dur:${span(DRIFT_S).toFixed(1)}s;--ff-delay:-${span(DRIFT_S).toFixed(1)}s;`
          + `--ff-pdur:${span(PULSE_S).toFixed(1)}s;--ff-pdelay:-${span(PULSE_S).toFixed(1)}s;--ff-low:${span(PULSE_LOW).toFixed(2)}"></i>`;
      }
    });
    el.innerHTML = html;
  }

  /* off screen: hold them still */
  const onScreen = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('is-offscreen', !e.isIntersecting)))
    : null;

  document.querySelectorAll('[data-fireflies]').forEach(el => {
    build(el);
    if (onScreen) onScreen.observe(el);
  });
})();
