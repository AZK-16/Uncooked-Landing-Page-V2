/* ============================================================
   mission — copied from wireframes.html.
   scroll draws the wave behind the copy and carries the marker down it;
   each paragraph finishes fading in as the marker lands on it.
   ============================================================ */

/* ---- mission: scroll draws the wave and carries the marker down it ---- */
(() => {
  const flow  = document.getElementById('mission-flow');
  const svg   = document.getElementById('mission-spine');
  const track = document.getElementById('spine-track');
  const fill  = document.getElementById('spine-fill');
  const dot   = document.getElementById('mission-dot');
  if (!flow || !svg || !track || !fill || !dot) return;

  const paras = [...flow.querySelectorAll('.mission-p')];
  const last  = paras[paras.length - 1];
  let len = 0, stops = [];

  /* walk the path for the length that sits at a given y (the curve only descends) */
  function lengthAtY(y) {
    let lo = 0, hi = len;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (track.getPointAtLength(mid).y < y) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* the path is rebuilt in pixel space, so nothing is distorted by scaling */
  function build() {
    const w = flow.clientWidth;
    const h = flow.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const cx   = w / 2;
    const stay = paras.slice(0, -1);

    /* keep every vertical run inside the gutter, clear of the measured text */
    const PAD = 26;
    let amp = Math.min(120, w * 0.13);
    stay.forEach(el => {
      const right = el.classList.contains('is-right');
      amp = Math.min(amp, right
        ? el.offsetLeft - PAD - cx                       /* line stays left of it */
        : cx - (el.offsetLeft + el.offsetWidth + PAD));  /* line stays right of it */
    });
    amp = Math.max(22, amp);

    /* one vertical run per paragraph, joined by squared-off jogs */
    const endY = last.offsetTop - 38;
    const xs    = stay.map(el => cx + (el.classList.contains('is-right') ? 1 : -1) * amp);
    const nodes = [[xs[0], 0]];
    stay.forEach((el, i) => nodes.push([xs[i], el.offsetTop + el.offsetHeight / 2]));
    nodes.push([cx, endY]);

    const f = n => n.toFixed(1);
    let d = `M ${f(nodes[0][0])} ${f(nodes[0][1])}`;
    for (let i = 1; i < nodes.length; i++) {
      const [x0, y0] = nodes[i - 1];
      const [x1, y1] = nodes[i];
      if (Math.abs(x1 - x0) < 1) { d += ` V ${f(y1)}`; continue; }

      const dir  = x1 > x0 ? 1 : -1;
      const ymid = (y0 + y1) / 2;
      const r    = Math.max(2, Math.min(34, Math.abs(x1 - x0) / 2, (y1 - y0) / 2));

      d += ` V ${f(ymid - r)}` +                                   /* straight down */
           ` Q ${f(x0)} ${f(ymid)} ${f(x0 + dir * r)} ${f(ymid)}` + /* rounded corner */
           ` H ${f(x1 - dir * r)}` +                               /* across */
           ` Q ${f(x1)} ${f(ymid)} ${f(x1)} ${f(ymid + r)}` +      /* rounded corner */
           ` V ${f(y1)}`;                                          /* straight down */
    }

    track.setAttribute('d', d);
    fill.setAttribute('d', d);
    len = track.getTotalLength();
    fill.style.strokeDasharray = len;

    /* where the marker rests: the start, each paragraph's middle, then the end */
    stops = [0, ...stay.map(el => lengthAtY(el.offsetTop + el.offsetHeight / 2)), len];
    update();
  }

  const TRAVEL = 0.82;                            /* of each leg spent moving... */
  const smooth = t => t * t * (3 - 2 * t);        /* ...the rest is a pause */
  const narrow = matchMedia('(max-width: 720px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');   /* statements stay fully visible */

  function update() {
    if (!len) return;
    const r     = flow.getBoundingClientRect();
    const enter = innerHeight * 0.88;             /* wave starts drawing here */
    const exit  = innerHeight * 0.16;             /* and is finished here */
    const span  = r.height + (enter - exit);
    const p     = Math.min(Math.max((enter - r.top) / span, 0), 1);

    /* step the marker from stop to stop: move, hold, move, hold */
    const legs  = stops.length - 1;
    const leg   = Math.min(Math.floor(p * legs), legs - 1);
    const local = Math.min((p * legs - leg) / TRAVEL, 1);
    const at    = stops[leg] + (stops[leg + 1] - stops[leg]) * smooth(local);

    fill.style.strokeDashoffset = len - at;

    const pt = track.getPointAtLength(at);
    dot.style.transform = `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`;
    dot.style.opacity = '1';

    /* each paragraph finishes fading exactly as the marker lands on it */
    paras.forEach((el, i) => {
      if (narrow.matches || reduce.matches) { el.style.opacity = ''; return; }
      const t = i < leg ? 1 : i > leg ? 0 : smooth(local);
      el.style.opacity = (0.28 + 0.72 * t).toFixed(3);
    });
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { update(); ticking = false; });
  };

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', build);
  addEventListener('load', build);
  build();
})();
