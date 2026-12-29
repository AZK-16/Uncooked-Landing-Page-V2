/* =========================================================================
   photo planet — the travelling glow on a planet's ring, and resting the
   planets' animations (the glow and the gentle float) while they can't be seen
   (css/components/photo-planet.css, which holds every setting: --glint-*, --float-*).

   for each .photo-planet--glow, this puts two small svgs into both halves of
   its ring (the back half behind the photo, the front half over it): a blurred
   halo and a crisp core, each tracing the ring's own ellipse. the light is a
   stack of dashes along that ellipse — longest and faintest first, shortest and
   strongest last — so it fades in and out softly instead of ending sharply.
   the css slides the dashes round (one shared offset, so the light passes
   behind the photo and out again as one orbit); nothing here runs per frame.

   the lengths and strengths are read from the css once, when the page loads.
   both the glow and the float (.photo-planet--float) pause when the planet is off
   screen or the tab is hidden. without this script the ring is simply drawn plain
   (and a floating planet floats all the time).
   ========================================================================= */
(() => {
  const planets = document.querySelectorAll('.photo-planet--glow');

  const NS = 'http://www.w3.org/2000/svg';
  const STEPS = { core: 6, halo: 4 };   // dashes per highlight: more = a smoother fade

  const num = (style, name, fallback) => {
    const v = parseFloat(style.getPropertyValue(name));
    return Number.isFinite(v) ? v : fallback;
  };

  // how bright the light is at x (0 = its middle, 1 = its ends): a soft bell
  const fade = x => (Math.cos(Math.PI * x) + 1) / 2;

  // the dashes for one highlight. lengths are % of the way round (the ellipse
  // has pathLength 100). each dash's opacity is chosen so that, stacked, they
  // follow the bell: band k is covered by dashes 0..k.
  const highlight = (steps, length, centre, peak) => {
    const dashes = [];
    let below = 0;                                   // what the longer dashes already add up to
    for (let k = 0; k < steps; k++) {
      const outer = 1 - k / steps, inner = 1 - (k + 1) / steps;
      const want = Math.min(.97, peak * fade((outer + inner) / 2));
      const opacity = 1 - (1 - want) / (1 - below);
      below = want;
      const len = length * outer;
      const lead = centre - len / 2;                 // gap before the dash, so every dash shares a middle
      dashes.push({ opacity, pattern: [0, lead, len, 100 - lead - len] });
    }
    return dashes;
  };

  const svgFor = (kind, lights) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', `photo-planet__glint photo-planet__glint--${kind}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const run = document.createElementNS(NS, 'g');
    run.setAttribute('class', 'photo-planet__glint-run');
    for (const { opacity, pattern } of lights) {
      if (opacity <= 0) continue;
      const e = document.createElementNS(NS, 'ellipse');
      e.setAttribute('cx', '50%');
      e.setAttribute('cy', '50%');
      e.setAttribute('rx', '50%');
      e.setAttribute('ry', '50%');
      e.setAttribute('pathLength', '100');
      e.setAttribute('stroke-dasharray', pattern.map(n => +n.toFixed(3)).join(' '));
      e.setAttribute('stroke-opacity', opacity.toFixed(3));
      run.append(e);
    }
    svg.append(run);
    return svg;
  };

  planets.forEach(planet => {
    const rings = planet.querySelectorAll('.photo-planet__ring');
    if (!rings.length) return;

    const css = getComputedStyle(planet);
    const length = Math.min(45, Math.max(2, num(css, '--glint-length', 24)));
    const second = Math.min(1, Math.max(0, num(css, '--glint-second', .45)));
    const secondLength = Math.min(45, Math.max(2, num(css, '--glint-second-length', 15)));

    const lightsFor = steps => [
      ...highlight(steps, length, length / 2, 1),
      ...(second > 0 ? highlight(steps, secondLength, length / 2 + 50, second) : []),
    ];

    // both halves get the same svgs, built in the same moment, so they stay in step
    rings.forEach(ring => {
      ring.append(svgFor('halo', lightsFor(STEPS.halo)), svgFor('core', lightsFor(STEPS.core)));
    });
  });

  // rest while off screen or the tab is hidden: the glow and the float alike
  document.querySelectorAll('.photo-planet--glow, .photo-planet--float').forEach(planet => {
    let onScreen = true;
    const update = () => planet.classList.toggle('is-paused', !onScreen || document.hidden);
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); }).observe(planet);
    document.addEventListener('visibilitychange', update);
  });
})();
