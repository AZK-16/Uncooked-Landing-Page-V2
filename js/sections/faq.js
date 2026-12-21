/* ============================================================
   faqs — copied from wireframes.html. one panel open at a time.
   ============================================================ */

/* ---- faqs: one panel open at a time ---- */
(() => {
  const list = document.getElementById('faq-list');
  if (!list) return;

  list.addEventListener('click', e => {
    const btn = e.target.closest('.faq-q');
    if (!btn) return;
    const item = btn.parentElement;
    const open = item.classList.contains('is-open');

    list.querySelectorAll('.faq-item.is-open').forEach(el => {
      el.classList.remove('is-open');
      el.querySelector('.faq-q').setAttribute('aria-expanded', 'false');
    });

    if (!open) {
      item.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
    }
  });
})();
