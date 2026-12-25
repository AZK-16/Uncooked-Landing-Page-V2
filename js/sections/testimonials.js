/* ============================================================
   testimonials — duplicate the run of cards so the drift loops
   seamlessly (the copies are hidden from screen readers).
   styles: css/sections/testimonials.css
   ============================================================ */

(() => {
  const track = document.getElementById('tm-track');
  if (!track) return;
  [...track.children].forEach(card => {
    const copy = card.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    track.appendChild(copy);
  });
})();
