/* ============================================================
   screen slideshow — photos taking turns on a screen (the mission laptop).
   markup: a [data-slideshow="<list name>"] box holding the first photo's <img>,
   plus a pause / play button with data-slideshow-for="<that box's id>".
   the photos, their order, crops and timing: js/content/<list>.js
   (window.UNCOOKED_CONTENT.<list name>). styles: css/components/horizon-scene.css

   - the first photo is already in the page, so it shows as soon as it loads;
     the others are only fetched one step ahead (while the one before is up),
     and each is fully decoded before it fades in: no blank frames.
   - crossfade: the next photo fades in on top of the current one, which stays
     fully lit underneath until it's covered, so the screen never dims or goes
     black between photos. after the last comes the first again, the same way.
   - the hold and the fade are both web animations, so pausing freezes either
     exactly where it is and play carries on from there. only one runs at a time.
   - pause stays until play is pressed (even after scrolling away and back).
     it also rests while the screen is off screen or the tab is hidden.
   - reduced motion: the first photo stays up, still, and there's no button.
   ============================================================ */

(() => {
'use strict';

const LABEL_PAUSE  = 'Pause the photo slideshow';
const LABEL_RESUME = 'Play the photo slideshow';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('[data-slideshow]').forEach(screen => {
  const data = window.UNCOOKED_CONTENT?.[screen.dataset.slideshow] || {};
  const list = (Array.isArray(data.slides) ? data.slides : []).filter(s => s && s.src);
  if (list.length < 2 || !screen.animate) return;

  const HOLD = Math.max(1, Number(data.hold) || 5.5) * 1000;
  const FADE = Math.max(.2, Number(data.fade) || 1.1) * 1000;
  const button = screen.id ? document.querySelector(`[data-slideshow-for="${screen.id}"]`) : null;

  /* ---- the photos: the first is the <img> already there; the rest start empty ---- */
  const first = screen.querySelector('img');
  const slides = list.map((s, i) => {
    let img = i === 0 ? first : null;
    if (!img) {
      img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      if (s.width && s.height) { img.width = s.width; img.height = s.height; }
      screen.append(img);
    }
    img.classList.add('screen-slide');
    img.style.setProperty('--slide-pos', s.position || '50% 50%');
    return { img, src: s.src, ready: null };
  });
  slides[0].img.classList.add('is-current');

  // fetch + decode a photo (once); resolves when it can be shown without a flash
  const prepare = i => {
    const s = slides[i];
    if (!s.ready) {
      if (!s.img.getAttribute('src')) s.img.src = s.src;
      s.ready = s.img.decode().catch(() => {});
    }
    return s.ready;
  };

  /* ---- playing ---- */
  let index = 0;          // the photo on show
  let step = null;        // the one running animation: a hold, or a fade
  let waiting = null;     // a fade due while paused: starts on play
  let userPaused = false, inView = false, tabShown = !document.hidden;

  const shouldRun = () => !reduce.matches && !userPaused && inView && tabShown;

  // keep the current photo up for HOLD, then fade to the next (once it's ready)
  function hold() {
    const next = (index + 1) % slides.length;
    prepare(next);
    const mine = step = slides[index].img.animate(null, { duration: HOLD });
    mine.finished
      .then(() => step === mine && slides[next].ready)
      .then(() => {
        if (step !== mine) return;
        if (shouldRun()) fade(next); else waiting = next;
      })
      .catch(() => {});
  }

  // the next photo fades in over the current one; then the old one steps aside
  function fade(next) {
    const out = slides[index].img, inc = slides[next].img;
    out.classList.add('is-leaving');
    out.classList.remove('is-current');
    inc.classList.add('is-current');
    const mine = step = inc.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE, easing: 'ease-in-out' });
    mine.finished
      .then(() => {
        if (step !== mine) return;
        out.classList.remove('is-leaving');
        index = next;
        hold();
      })
      .catch(() => {});
  }

  function apply() {
    if (!shouldRun()) { if (step && step.playState === 'running') step.pause(); return; }
    if (waiting !== null) { const n = waiting; waiting = null; fade(n); return; }
    if (!step) { prepare(0).then(() => { if (!step && shouldRun()) hold(); }); return; }
    if (step.playState === 'paused') step.play();
  }

  /* ---- pause / play ---- */
  function setPaused(paused) {
    userPaused = paused;
    if (button) {
      button.classList.toggle('is-paused', paused);
      button.setAttribute('aria-label', paused ? LABEL_RESUME : LABEL_PAUSE);
    }
    apply();
  }
  if (button) {
    button.setAttribute('aria-label', LABEL_PAUSE);
    button.addEventListener('click', () => setPaused(!userPaused));
  }

  /* ---- reduced motion: still, no button ---- */
  const setMotion = () => {
    if (button) button.hidden = reduce.matches;
    apply();
  };
  reduce.addEventListener('change', setMotion);
  setMotion();

  /* ---- rest while off screen or the tab is hidden ---- */
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; apply(); }).observe(screen);
  document.addEventListener('visibilitychange', () => { tabShown = !document.hidden; apply(); });
});
})();
