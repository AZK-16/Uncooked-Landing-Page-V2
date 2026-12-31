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
   - moves right → left at SPEED px a second (the same on every screen) with a
     transform, one animation frame at a time. when it has moved one whole set it
     steps back by exactly that much, which looks identical: no jump.
   - pause freezes it where it is; play carries on from there. a pause stays
     until play is pressed, even after scrolling away and back.
   - stops while the strip is off screen or the tab is hidden.
   - reduced motion: a still row, no button.
   ============================================================ */

(() => {
'use strict';

/* ---- settings ---- */
const SPEED = 32;   // px per second: calm and easy to follow
const LABEL_PAUSE  = 'Pause university logo carousel';
const LABEL_RESUME = 'Resume university logo carousel';

const section = document.getElementById('proof-strip');
const marquee = section?.querySelector('.proof-marquee');
const track   = section?.querySelector('.proof-track');
const button  = section?.querySelector('.proof-play');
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
function fill() {
  const first = track.children[0];
  // with only one set there's nothing to measure the step from: add one copy first
  if (track.children.length < perSet * 2) copy();
  setWidth = track.children[perSet].offsetLeft - first.offsetLeft;
  if (!setWidth) return;
  const needed = Math.ceil(marquee.clientWidth / setWidth) + 1;
  while (track.children.length / perSet < needed) copy();
}
function copy() {
  for (let i = 0; i < perSet; i++) track.append(track.children[i].cloneNode(true));
}

/* ---- movement ---- */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let offset = 0;          // how far the row has moved left, 0 → setWidth
let last = 0;            // the previous frame's time
let frame = 0;
let userPaused = false;  // the visitor pressed pause
let inView = false;
let tabShown = !document.hidden;

function draw() { track.style.transform = `translate3d(${-offset}px, 0, 0)`; }

function tick(now) {
  const dt = Math.min((now - last) / 1000, .1);   // a long gap (a stalled frame) never lurches it forward
  last = now;
  offset += SPEED * dt;
  if (setWidth && offset >= setWidth) offset -= setWidth;
  draw();
  frame = requestAnimationFrame(tick);
}

function apply() {
  const run = !reduce.matches && !userPaused && inView && tabShown && setWidth > 0;
  if (run && !frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  } else if (!run && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
}

/* ---- pause / play ---- */
function setPaused(paused) {
  userPaused = paused;
  button.classList.toggle('is-paused', paused);
  button.setAttribute('aria-label', paused ? LABEL_RESUME : LABEL_PAUSE);
  apply();
}
if (button) button.addEventListener('click', () => setPaused(!userPaused));   // focus stays on the button

/* ---- reduced motion: still, no button ---- */
function setMotion() {
  if (button) button.hidden = reduce.matches;
  if (reduce.matches) { offset = 0; draw(); }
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
    draw();
    apply();
  }, 100);
});

fill();
setPaused(false);
setMotion();
})();
