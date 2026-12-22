/* ============================================================
   navbar — link destinations + the phone menu.
   markup: index.html <header class="site-header">; styles: css/components/navbar.css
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
})();
