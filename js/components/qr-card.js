/* ============================================================
   qr card — close / reopen for the "see what's cooking" card.
   styles: css/components/qr-card.css · the code: assets/qr-code.png

   it starts closed: just the launcher (without javascript the card
   shows, as the launcher can't open it). close tucks the card away and
   shows the launcher; the launcher brings it back. focus follows, and whichever is tucked away is inert
   (out of the tab order and hidden from screen readers).
   ============================================================ */

(() => {
  /* ---- close / reopen ---- */
  const card = document.getElementById('qr-card');
  const reopen = document.getElementById('qr-reopen');
  const close = card && card.querySelector('[data-qr-close]');
  if (!card || !reopen || !close) return;

  const show = (open, moveFocus) => {
    card.hidden = !open;
    reopen.hidden = open;
    card.inert = !open;
    reopen.inert = open;
    if (moveFocus) (open ? close : reopen).focus({ preventScroll: true });
  };
  show(false, false);   // closed to start with
  close.addEventListener('click', () => show(false, true));
  reopen.addEventListener('click', () => show(true, true));
})();
