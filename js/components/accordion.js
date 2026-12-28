/* ============================================================
   accordion — shared behaviour for every [data-accordion] list.
   styles: css/components/accordion.css

   the content lives in the HTML as plain items:
     <div class="accordion__item">
       <button class="accordion__trigger" type="button">question</button>
       <div class="accordion__panel"><p>answer</p></div>
     </div>
   this script wires each one up, so items can be added, removed or
   reordered without touching ids or aria attributes:
     - trigger: id, aria-expanded, aria-controls
     - panel:   id, role="region", aria-labelledby, and an inner
                .accordion__body wrapper (needed for the open/close animation)
   data-accordion="single" keeps one panel open at a time; any other value
   lets several stay open. add class="is-open" to an item to start it open.
   add data-accordion-numbered to number the questions 01, 02, 03… from their
   position in the list (so adding, removing or reordering renumbers them):
     <button class="accordion__trigger">
       <span class="accordion__num" aria-hidden="true">01</span>
       <span class="accordion__text"><span class="sr-only">1. </span>question</span>
     </button>
   the visible number is hidden from screen readers and the sr-only "1. " stands
   in for it, so the number is in the button's name once.
   ============================================================ */
(() => {
  document.querySelectorAll('[data-accordion]').forEach((root, r) => {
    const single = root.dataset.accordion === 'single';
    const base   = root.id || `accordion-${r + 1}`;
    const numbered = root.hasAttribute('data-accordion-numbered');
    const items  = [...root.querySelectorAll(':scope > .accordion__item')];

    items.forEach((item, i) => {
      const trigger = item.querySelector('.accordion__trigger');
      const panel   = item.querySelector('.accordion__panel');
      if (!trigger || !panel) return;

      if (!panel.querySelector(':scope > .accordion__body')) {
        const body = document.createElement('div');
        body.className = 'accordion__body';
        body.append(...panel.childNodes);
        panel.append(body);
      }

      if (numbered) number(trigger, i + 1);

      trigger.id = trigger.id || `${base}-q-${i + 1}`;
      panel.id   = panel.id   || `${base}-a-${i + 1}`;
      trigger.setAttribute('aria-controls', panel.id);
      trigger.setAttribute('aria-expanded', String(item.classList.contains('is-open')));
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', trigger.id);
    });

    function number(trigger, n) {
      let num  = trigger.querySelector(':scope > .accordion__num');
      let text = trigger.querySelector(':scope > .accordion__text');
      if (!text) {                                   // first run: wrap the question
        text = document.createElement('span');
        text.className = 'accordion__text';
        text.append(...trigger.childNodes);
        trigger.append(text);
      }
      if (!num) {
        num = document.createElement('span');
        num.className = 'accordion__num';
        num.setAttribute('aria-hidden', 'true');
        trigger.prepend(num);
      }
      num.textContent = String(n).padStart(2, '0');
      let sr = text.querySelector(':scope > .accordion__sr-num');
      if (!sr) {
        sr = document.createElement('span');
        sr.className = 'sr-only accordion__sr-num';
        text.prepend(sr);
      }
      sr.textContent = `${n}. `;
    }

    const setOpen = (item, open) => {
      item.classList.toggle('is-open', open);
      item.querySelector('.accordion__trigger')?.setAttribute('aria-expanded', String(open));
    };

    root.addEventListener('click', e => {
      const trigger = e.target.closest('.accordion__trigger');
      if (!trigger || !root.contains(trigger)) return;
      const item = trigger.closest('.accordion__item');
      const open = !item.classList.contains('is-open');
      if (single) items.forEach(other => { if (other !== item) setOpen(other, false); });
      setOpen(item, open);
    });
  });
})();
