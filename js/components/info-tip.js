/* ============================================================
   info tip — the phrase + (i) that opens a small explanation.
   markup + styles: css/components/info-tip.css (used in the hero on "partner role")

   opening and closing:
   - mouse / pen: shows while the pointer is on the phrase or the box; a click
     keeps it open (until clicked again, a click outside, or Escape)
   - touch: a tap toggles it; a tap outside closes it (no hover involved)
   - keyboard: shows when the phrase is tabbed to; Enter / Space toggles;
     Escape closes; tabbing away closes it
   placement: below-right of the (i), a plain box (no pointer); shifted left to
   stay on screen, flipped above when there's no room underneath.
   ============================================================ */

(() => {
'use strict';

const FADE_MS = 200;       // a little over the fade (--tip-fade): when to take the closed box out of the layout
const CLOSE_DELAY = 140;   // ms after the pointer leaves before it closes (time to cross onto the box)

document.querySelectorAll('.info-tip').forEach(tip => {
  const trigger = tip.querySelector('.info-tip__trigger');
  const pop = tip.querySelector('.info-tip__pop');
  const icon = tip.querySelector('.info-tip__icon') || trigger;   // the box points at the (i) (or the phrase's centre without one)
  if (!trigger || !pop) return;

  let pinned = false;        // opened by a click / tap / Enter / Space: hover leaving doesn't close it
  let hovered = false;       // the pointer (mouse / pen) is on the phrase or the box
  let closeTimer = 0;
  let quietUntilLeave = false;   // Escape while hovering: stay shut until the pointer leaves
  let hideTimer = 0;

  const isOpen = () => pop.classList.contains('is-open');

  /* ---- placement: from the (i)'s actual position ---- */
  function place() {
    const css = getComputedStyle(tip);
    const gap = parseFloat(css.getPropertyValue('--tip-gap')) || 8;
    const edge = parseFloat(css.getPropertyValue('--tip-edge')) || 16;
    // the visible area: the visual viewport where there is one (right on phones and when pinch-zoomed)
    const vv = window.visualViewport;
    const vx = vv ? vv.offsetLeft : 0, vy = vv ? vv.offsetTop : 0;
    const vw = vv ? vv.width : document.documentElement.clientWidth;
    const vh = vv ? vv.height : document.documentElement.clientHeight;
    const box = tip.getBoundingClientRect();
    const i = icon.getBoundingClientRect();
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const anchorX = i.left + i.width / 2;

    // below-right: the box's left edge starts 18px before the (i)'s centre
    const inset = 18;
    const left = Math.max(vx + edge, Math.min(anchorX - inset, vx + vw - edge - w));

    // underneath unless it won't fit there and does fit above
    // (the space above stops at the fixed navbar: --nav-h, tokens.css)
    const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0;
    const above = i.bottom + gap + h > vy + vh - edge && i.top - gap - h >= vy + Math.max(edge, navH);
    const top = above ? i.top - gap - h : i.bottom + gap;

    pop.classList.toggle('is-above', above);
    pop.style.left = `${left - box.left}px`;
    pop.style.top = `${top - box.top}px`;
  }

  function open() {
    clearTimeout(closeTimer);
    if (isOpen()) return;
    clearTimeout(hideTimer);
    pop.hidden = false;        // back in the layout (it's display: none while closed)…
    place();
    void pop.offsetWidth;      // …laid out at opacity 0 first, so it fades in
    pop.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  }
  function close() {
    clearTimeout(closeTimer);
    pinned = false;
    if (!isOpen()) return;
    pop.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    // once faded out, out of the layout again
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (!isOpen()) pop.hidden = true; }, FADE_MS);
  }

  /* ---- mouse / pen hover (touch is left to the tap below) ---- */
  const enter = e => {
    if (e.pointerType === 'touch') return;
    hovered = true;
    if (!quietUntilLeave) open();
  };
  const leave = e => {
    if (e.pointerType === 'touch') return;
    hovered = false;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (hovered) return;
      quietUntilLeave = false;
      // stays if a click pinned it, or the phrase has keyboard focus
      if (!pinned && !trigger.matches(':focus-visible')) close();
    }, CLOSE_DELAY);
  };
  [trigger, pop].forEach(el => {
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
  });

  /* ---- click / tap / Enter / Space ---- */
  trigger.addEventListener('click', () => {
    quietUntilLeave = false;
    if (isOpen() && !pinned && hovered) { pinned = true; return; }   // shown by hover: the click keeps it
    if (isOpen()) close();
    else { open(); pinned = true; }
  });

  /* ---- keyboard focus shows it; leaving the tip closes it ---- */
  trigger.addEventListener('focus', () => {
    if (trigger.matches(':focus-visible')) open();
  });
  tip.addEventListener('focusout', e => {
    if (!tip.contains(e.relatedTarget) && !hovered) close();
  });

  /* ---- Escape, and a click / tap anywhere else ---- */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !isOpen()) return;
    if (hovered) quietUntilLeave = true;
    close();
    if (tip.contains(document.activeElement)) trigger.focus();
  });
  document.addEventListener('click', e => {
    if (isOpen() && !tip.contains(e.target)) close();
  });

  /* ---- keep it beside the (i) if the layout changes while it's open ---- */
  const replace = () => { if (isOpen()) place(); };
  window.addEventListener('resize', replace);
  window.visualViewport?.addEventListener('resize', replace);
});
})();
