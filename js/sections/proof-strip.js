/* ============================================================
   proof strip — the endless row of university logo cards.
   markup: index.html <section class="proof" id="proof-strip">
   styles: css/sections/proof-strip.css · cards: js/components/logo-card.js
   logos:  js/content/universities.js

   - builds one set of cards from the list (a logo, or the name where there's no
     logo to show; empty placeholders if the list is empty), then copies
     it as often as needed to fill the screen, so the loop never shows a gap.
     the whole moving row is hidden from screen readers; the names are listed
     once, in a visually hidden list, so they're read once and never move.
   - one controller moves it (a transform, one animation frame at a time): a
     velocity that eases towards a target, so every change of speed or direction
     is gradual and the row never jumps or resets. the target comes from:
       autoplay      right → left at SPEED px a second (the same on every screen)
       hover         mouse / trackpad only: the outer HOVER_ZONE of each side.
                     towards the right edge it speeds up, up to HOVER_MAX × SPEED
                     at the very edge; towards the left edge it slows, stops and
                     runs back, up to the same speed. elsewhere: autoplay
       swipe         touch / pen: the row follows the finger sideways (vertical
                     swipes stay the page's: touch-action pan-y) and glides on
                     after a flick. autoplay waits until RESUME_MS after it ends
       trackpad      a sideways two-finger swipe (or shift + wheel) moves it the
                     same way; up / down scrolling is left to the page
       keyboard      two buttons, shown only when focused from the keyboard, step
                     one card back or forward
     the position wraps both ways by exactly one set, which looks identical.
   - pause wins: it stops the row at once, and neither autoplay nor hover moves
     it until play is pressed (a pause stays, even after scrolling away and
     back, and after swiping). swiping and the step buttons still work.
   - stops while the strip is off screen or the tab is hidden, and when there's
     nothing to move (paused and still).
   - reduced motion: no autoplay, no hover speed-up, no glide, no pause button;
     swiping and the step buttons still work (the buttons jump a card at once).
   ============================================================ */

(() => {
'use strict';

/* ---- settings ---- */
const SPEED      = 32;     // autoplay, px per second: calm and easy to follow
const HOVER_ZONE = .15;    // each side's hover zone, as a share of the strip's width
const HOVER_MAX  = 3;      // speed at the very edge of a zone, × SPEED (backwards on the left)
const EASE_MS    = 700;    // how long a change of speed or direction takes (to ~95%)
const RESUME_MS  = 3000;   // autoplay resumes this long after a swipe, trackpad swipe or step ends
const GLIDE_MS   = 325;    // after a flick: how quickly the glide dies away (its time constant)
const STEP_MS    = 420;    // a step button's move: how long it takes (to ~95%)
const LABEL_PAUSE  = 'Pause university logo carousel';
const LABEL_RESUME = 'Resume university logo carousel';

const section = document.getElementById('proof-strip');
const marquee = section?.querySelector('.proof-marquee');
const track   = section?.querySelector('.proof-track');
const button  = section?.querySelector('.proof-play');
const steps   = section?.querySelector('.proof-steps');
const names   = section?.querySelector('.proof-names');
if (!section || !marquee || !track || !window.LogoCard) return;

/* ---- the cards ---- */
const data = window.UNCOOKED_CONTENT?.universities || {};
/* an entry's logo is a file name in the list's logoDir, or a full path (anything with a slash) */
const logoPath = logo => (logo && !logo.includes('/') ? (data.logoDir || '') + logo : logo);
const list = (Array.isArray(data.list) ? data.list.filter(u => u && u.name) : [])
  .map(u => (data.showLogos === false ? { name: u.name } : { ...u, logo: logoPath(u.logo) }));   // names only: every card a name card
const entries = list.length ? list : Array.from({ length: data.placeholders || 8 }, () => ({}));

const set = document.createDocumentFragment();
entries.forEach(entry => set.append(window.LogoCard.create(entry)));
track.append(set);
const perSet = entries.length;

// the names, once, for screen readers (only real, confirmed entries)
if (names && list.length) {
  list.forEach(u => {
    const li = document.createElement('li');
    li.textContent = u.name;
    names.append(li);
  });
  names.hidden = false;
}

/* copies: enough to cover the row's width plus one set, so there's never a gap */
let setWidth = 0;
let stepWidth = 0;
function fill() {
  const first = track.children[0];
  // with only one set there's nothing to measure the step from: add one copy first
  if (track.children.length < perSet * 2) copy();
  setWidth = track.children[perSet].offsetLeft - first.offsetLeft;
  if (!setWidth) return;
  stepWidth = setWidth / perSet;                 // one card and its gap
  const needed = Math.ceil(marquee.clientWidth / setWidth) + 1;
  while (track.children.length / perSet < needed) copy();
}
function copy() {
  for (let i = 0; i < perSet; i++) track.append(track.children[i].cloneNode(true));
}

/* ---- movement: one controller ---- */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const fine   = window.matchMedia('(hover: hover) and (pointer: fine)');   // a mouse or trackpad that can hover
let offset = 0;          // how far the row has moved left, kept within 0 → setWidth
let velocity = 0;        // px per second, + = right → left (autoplay's way)
let hover = 1;           // the hover zones' multiplier of SPEED (1 = plain autoplay)
let stepLeft = 0;        // px still to move for the step buttons
let manualUntil = 0;     // autoplay waits until this time (swipes, trackpad, steps)
let dragging = false;    // a finger is on the row
let last = 0;            // the previous frame's time
let frame = 0;
let userPaused = false;  // the visitor pressed pause
let inView = false;
let tabShown = !document.hidden;

function draw() { track.style.transform = `translate3d(${-offset}px, 0, 0)`; }
function wrap() { if (setWidth) offset = ((offset % setWidth) + setWidth) % setWidth; }

/* where autoplay and hover want it to go: nothing while paused, under reduced
   motion, or while a swipe / step is still in charge */
function target(now) {
  if (userPaused || reduce.matches || dragging || now < manualUntil) return 0;
  return SPEED * hover;
}

function tick(now) {
  const dt = Math.min((now - last) / 1000, .1);   // a long gap (a stalled frame) never lurches it forward
  last = now;
  if (!dragging) {
    if (now < manualUntil) velocity *= Math.exp(-dt * 1000 / GLIDE_MS);            // a flick's glide dying away
    else velocity += (target(now) - velocity) * (1 - Math.exp(-dt * 3000 / EASE_MS));   // ease towards the target
    if (stepLeft) {
      const move = Math.abs(stepLeft) < .5 ? stepLeft : stepLeft * (1 - Math.exp(-dt * 3000 / STEP_MS));
      offset += move; stepLeft -= move;
    }
    offset += velocity * dt;
  }
  wrap();
  draw();
  frame = 0;
  apply(now);
}

/* run the loop only while there's something to show: on screen, tab visible,
   and moving (or about to) */
function apply(now = performance.now()) {
  const busy = dragging || stepLeft !== 0 || Math.abs(velocity) > .5 || target(now) !== 0;
  const run = inView && tabShown && setWidth > 0 && busy;
  if (run && !frame) {
    if (!last || now - last > 100) last = now;
    frame = requestAnimationFrame(tick);
  } else if (!run && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  if (!run) { last = 0; if (!dragging && !stepLeft && Math.abs(velocity) <= .5) velocity = 0; }
}
/* after a manual move: autoplay waits RESUME_MS, then eases back in (unless
   paused). one timer wakes the loop then; nothing runs while it waits */
let resumeTimer = 0;
function manual(ms = RESUME_MS) {
  manualUntil = performance.now() + ms;
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => apply(), ms + 20);
  apply();
}

/* ---- pause / play ---- */
function setPaused(paused) {
  userPaused = paused;
  if (paused) velocity = 0;                   // stop at once, where it is
  else manualUntil = 0;                       // play: start now, not after a swipe's or step's wait
  button.classList.toggle('is-paused', paused);
  button.setAttribute('aria-label', paused ? LABEL_RESUME : LABEL_PAUSE);
  apply();
}
if (button) button.addEventListener('click', () => setPaused(!userPaused));   // focus stays on the button

/* ---- hover: mouse / trackpad, the outer zones ---- */
let box = null;          // the strip's left edge and width: read once (again after a resize), not on every move
function zone(x) {
  const t = (d) => { const v = Math.min(1, Math.max(0, d)); return v * v * (3 - 2 * v); };   // smooth start and end
  const w = box.width, z = w * HOVER_ZONE;
  if (x > w - z) return 1 + (HOVER_MAX - 1) * t((x - (w - z)) / z);   // right: 1 → HOVER_MAX
  if (x < z)     return 1 - (1 + HOVER_MAX) * t((z - x) / z);         // left: 1 → 0 → −HOVER_MAX
  return 1;
}
marquee.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !fine.matches) return;
  if (!box) { const r = marquee.getBoundingClientRect(); box = { left: r.left, width: r.width }; }
  const next = zone(e.clientX - box.left);
  if (next !== hover) { hover = next; apply(); }
});
marquee.addEventListener('pointerleave', e => {
  if (e.pointerType !== 'mouse') return;
  if (hover !== 1) { hover = 1; apply(); }
});

/* ---- swipe: touch / pen (the page keeps vertical swipes: touch-action pan-y in the css) ----
   a touch only takes the row once it moves sideways: a tap, or a vertical scroll
   that starts on the strip (the browser cancels it), leaves autoplay alone */
let pointerId = null, lastX = 0, lastT = 0, fling = 0;
marquee.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || pointerId !== null) return;
  pointerId = e.pointerId; lastX = e.clientX; lastT = e.timeStamp; fling = 0;
  if (performance.now() < manualUntil && Math.abs(velocity) > .5) { velocity = 0; manual(); }   // a touch stops a glide, as native scrolling does
});
marquee.addEventListener('pointermove', e => {
  if (e.pointerId !== pointerId) return;
  const dx = e.clientX - lastX, dt = Math.max(1, e.timeStamp - lastT);
  if (!dx) return;
  if (!dragging) { dragging = true; velocity = 0; stepLeft = 0; apply(); }   // it's a swipe: autoplay steps aside
  offset -= dx;                                             // finger left → the row left
  fling = .8 * (-dx / dt * 1000) + .2 * fling;              // recent speed, px per second
  lastX = e.clientX; lastT = e.timeStamp;
});
function endSwipe(e, glide) {
  if (e.pointerId !== pointerId) return;
  pointerId = null;
  if (!dragging) return;                                    // a tap or a vertical scroll: nothing to hand back
  dragging = false;
  const still = e.timeStamp - lastT > 80;                   // held still before letting go: no flick
  velocity = glide && !still && !reduce.matches ? Math.max(-3000, Math.min(3000, fling)) : 0;
  manual();
}
marquee.addEventListener('pointerup', e => endSwipe(e, true));
marquee.addEventListener('pointercancel', e => endSwipe(e, false));   // the browser took it (a vertical scroll)

/* ---- trackpad: sideways two-finger swipes, shift + wheel ---- */
marquee.addEventListener('wheel', e => {
  const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
  if (!dx || Math.abs(dx) < Math.abs(e.shiftKey ? 0 : e.deltaY)) return;   // up / down: the page's
  e.preventDefault();
  offset += dx * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? marquee.clientWidth : 1);
  velocity = 0; stepLeft = 0;
  manual();
  if (!frame) { wrap(); draw(); }
}, { passive: false });

/* ---- keyboard: step one card back / forward ---- */
function step(dir) {
  if (!stepWidth) return;
  velocity = 0;
  if (reduce.matches) { offset += dir * stepWidth; wrap(); draw(); manual(); return; }   // at once
  stepLeft += dir * stepWidth;
  manual(RESUME_MS + STEP_MS);
}
if (steps && list.length) {
  steps.hidden = false;
  steps.querySelector('.proof-step--prev')?.addEventListener('click', () => step(-1));
  steps.querySelector('.proof-step--next')?.addEventListener('click', () => step(1));
}

/* ---- reduced motion: still, no pause button (the row stays where it is) ---- */
function setMotion() {
  if (button) button.hidden = reduce.matches;
  if (reduce.matches) { velocity = 0; stepLeft = 0; }
  apply();
}
reduce.addEventListener('change', setMotion);

/* ---- only while on screen and the tab is showing ---- */
new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; apply(); }).observe(section);
document.addEventListener('visibilitychange', () => { tabShown = !document.hidden; apply(); });

/* ---- sizes change with the screen: re-measure, keep the same place in the loop ---- */
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const progress = setWidth ? offset / setWidth : 0;
    fill();
    offset = progress * setWidth;
    box = null;                                  // the hover zones re-measure on the next visit
    draw();
    apply();
  }, 100);
});

fill();
setPaused(false);
setMotion();
})();
