/* ============================================================
   navbar — link destinations, the phone menu, and the bar's two states:
     expanded / compact   from how far the page is scrolled (COMPACT_AFTER below)
     dark / light         from the section under the bar: its data-nav-theme in
                          index.html ("dark"; none = light). a section can name a
                          second theme for when it has the class is-flipped
                          (data-nav-theme-flipped: the belief section's light phase).
   both are attributes on .site-header (data-nav-state, data-nav-theme); every
   size, colour and timing is in css/components/navbar.css.
   markup: index.html <header class="site-header">
   ============================================================ */

(() => {
'use strict';

/* ---- link destinations: the one place to set them ----
   null = no page yet: the item stays a plain, non-interactive placeholder
   (no dummy link). give it a url and it becomes a real link on every page. */
const NAV_LINKS = {
  jobs:     'index.html',
  tracker:  null,
  events:   null,
  labs:     null,
  startups: null,   // the "for startups" button
};

/* expanded at the very top; compact once scrolled past COMPACT_AFTER px, and
   expanded again only back above EXPAND_BELOW px (the gap stops it fluttering) */
const COMPACT_AFTER = 24;
const EXPAND_BELOW = 8;

/* must match the phone breakpoint in navbar.css */
const PHONE = window.matchMedia('(max-width: 720px)');

const nav = document.querySelector('.navbar');
if (!nav) return;
const toggle = nav.querySelector('.navbar__toggle');
const list = nav.querySelector('.navbar__links');

/* placeholders with a configured url become links */
nav.querySelectorAll('span[data-nav]').forEach(el => {
  const href = NAV_LINKS[el.dataset.nav];
  if (!href) return;
  const a = document.createElement('a');
  a.className = el.className;
  a.href = href;
  a.dataset.nav = el.dataset.nav;
  a.innerHTML = el.innerHTML;
  a.querySelector('.navbar__soon')?.remove();   // drop the "coming soon" note
  el.replaceWith(a);
});

/* ---- phone menu ---- */
const isOpen = () => nav.classList.contains('is-open');
function setOpen(open, { focusToggle = false } = {}) {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  if (focusToggle) toggle.focus();
}

toggle.addEventListener('click', () => setOpen(!isOpen()));

/* escape closes and hands focus back to the button */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && isOpen()) setOpen(false, { focusToggle: true });
});

/* a click outside the bar, or on a link in the panel, closes it */
document.addEventListener('click', e => { if (isOpen() && !nav.contains(e.target)) setOpen(false); });
list.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });

/* tabbing out of the bar closes it (focus carries on where it was going) */
nav.addEventListener('focusout', e => {
  if (isOpen() && e.relatedTarget && !nav.contains(e.relatedTarget)) setOpen(false);
});

/* growing past phone width closes it */
PHONE.addEventListener('change', e => { if (!e.matches && isOpen()) setOpen(false); });

/* ---- expanded ↔ compact, and the dark / light theme ---- */
const header = nav.closest('.site-header');
if (!header) return;
const root = document.documentElement;

/* the sections the bar can sit over, top to bottom */
const sections = [...document.querySelectorAll('main > section, body > footer')];

let compact = null;
function setCompact(next) {
  if (next === compact) return;
  compact = next;
  header.dataset.navState = next ? 'compact' : 'expanded';
  watchTheme();                                   /* the bar's middle moves with it */
}
function readScroll() {
  const y = window.scrollY;
  if (compact === null) setCompact(y > COMPACT_AFTER);
  else if (!compact && y > COMPACT_AFTER) setCompact(true);
  else if (compact && y < EXPAND_BELOW) setCompact(false);
}

/* the theme comes from whichever section is under a one-pixel line through the
   middle of the bar (where it will sit: the line moves when the bar does). one
   IntersectionObserver watches that line; it's only rebuilt when the line moves. */
const themeOf = el =>
  (el.dataset.navThemeFlipped && el.classList.contains('is-flipped'))
    ? el.dataset.navThemeFlipped
    : (el.dataset.navTheme || 'light');

const under = new Set();
function pickTheme() {
  const el = sections.filter(s => under.has(s)).pop();   /* (two only ever meet on the line's exact pixel) */
  if (!el) return;                                       /* between sections: keep the theme it has */
  const theme = themeOf(el);
  if (header.dataset.navTheme !== theme) header.dataset.navTheme = theme;
}

let observer = null, lineAt = -1, viewH = -1, barH = 0;
function watchTheme() {
  const css = getComputedStyle(root);
  if (!nav.classList.contains('is-open')) barH = nav.offsetHeight;   /* the bar's own height, not the open menu's */
  const navH = parseFloat(css.getPropertyValue('--nav-h')) || 96;
  const navTop = parseFloat(css.getPropertyValue('--nav-top')) || 38;
  const y = Math.round(compact ? navTop + barH / 2 : navH / 2);
  if (observer && y === lineAt && innerHeight === viewH) return;
  lineAt = y; viewH = innerHeight;
  observer?.disconnect();
  under.clear();
  observer = new IntersectionObserver(entries => {
    for (const e of entries) e.isIntersecting ? under.add(e.target) : under.delete(e.target);
    pickTheme();
    markReady();
  }, { rootMargin: `${-y}px 0px ${-(viewH - y - 1)}px 0px` });
  sections.forEach(s => observer.observe(s));
}

/* a section that changes theme in place (the belief section flipping) */
const flips = new MutationObserver(pickTheme);
sections.filter(s => s.dataset.navThemeFlipped).forEach(s => flips.observe(s, { attributes: true, attributeFilter: ['class'] }));

/* scroll + resize: at most once a frame */
let queued = false;
const queue = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; readScroll(); watchTheme(); });
};
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);

/* animate only once the right state is showing: after the page has loaded (and
   a refresh part-way down has been scrolled back to its place) */
let ready = false;
function markReady() {
  if (ready || document.readyState !== 'complete') return;
  ready = true;
  requestAnimationFrame(() => requestAnimationFrame(() => header.classList.add('is-ready')));
}
addEventListener('load', () => { readScroll(); watchTheme(); setTimeout(markReady, 50); });

readScroll();
watchTheme();
})();
