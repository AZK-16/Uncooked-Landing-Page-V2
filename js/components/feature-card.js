/* ============================================================
   feature card — builds every card from plain data, so the card markup
   lives here and nowhere else. styles: css/components/feature-card.css

   a list is any element with data-feature-cards="<name>". its cards come
   from window.UNCOOKED_CONTENT[<name>] (see js/content/*.js), rendered in order.

   card fields
     title    required   heading text
     text     required   body copy: a string, or an array of paragraphs
     image    optional   { src, alt, position, zoom, split }
                         alt: what the image shows, or "" if purely decorative
                         position: which part shows, e.g. "50% 20%" (default centre)
                         zoom: 1 = just fills the box (default); 1.3 = 30% closer
                         split: { position, zoom } — overrides for the side-by-side
                                layout (tablet: text left, image right)
                         no image → the grey X placeholder
     tone     optional   "light" (default) | "mid" | "pale" | "dark"
     link     optional   { label, href } — a text link under the copy
     id       optional   id on the card, for deep links

   list options (data attributes on the list element)
     data-heading-level  heading level of the card titles, 2–6 (default 3)

   decorative effects for every card image, e.g. a pixel-dither edge:
     FeatureCards.addMediaEffect((mediaEl, card) => { … })
   runs once for each card's .feature-card__media box: the ones already on
   the page and any rendered later.
   ============================================================ */

(() => {
  const TONES = ['light', 'mid', 'pale', 'dark'];
  const effects = [];
  const cardOf = new WeakMap();   // media box → its card data

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };

  /* one card → one <article> */
  function create(card, { headingLevel = 3 } = {}) {
    const level = Math.min(6, Math.max(2, Math.round(headingLevel) || 3));
    const tone  = TONES.includes(card.tone) ? card.tone : 'light';

    const root = make('article', `feature-card feature-card--${tone}`);
    if (card.id) root.id = card.id;

    const copy = make('div', 'feature-card__copy');
    copy.append(make(`h${level}`, 'feature-card__title', card.title));
    [].concat(card.text).forEach(t => copy.append(make('p', 'feature-card__text', t)));

    if (card.link && card.link.href) {
      const a = make('a', 'feature-card__link', card.link.label || card.link.href);
      a.href = card.link.href;
      if (/^https?:\/\//.test(card.link.href) && new URL(card.link.href).origin !== location.origin) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      copy.append(a);
    }

    const media = make('div', 'feature-card__media');
    if (card.image && card.image.src) {
      const img = make('img', 'feature-card__img');
      img.src = card.image.src;
      img.alt = card.image.alt == null ? '' : card.image.alt;
      img.loading = 'lazy';
      img.decoding = 'async';
      /* framing, per layout — resolved in feature-card.css, read by the dither too */
      const frame = (pos, zoom, suffix) => {
        if (pos) img.style.setProperty(`--fc-img-pos${suffix}`, pos);
        if (zoom) img.style.setProperty(`--fc-img-zoom${suffix}`, zoom);
      };
      frame(card.image.position, card.image.zoom, '');
      if (card.image.split) frame(card.image.split.position, card.image.split.zoom, '-split');
      media.append(img);
    } else {
      media.classList.add('feature-card__media--placeholder');
      media.setAttribute('aria-hidden', 'true');
    }

    root.append(copy, media);
    cardOf.set(media, card);
    return root;
  }

  const isValid = (card, i, name) => {
    const ok = card && typeof card.title === 'string' && card.title.trim() && card.text != null;
    if (!ok) console.warn(`feature cards "${name}": card ${i + 1} needs a title and text, skipped`);
    return ok;
  };

  /* fill a list element with cards (replaces whatever is in it) */
  function render(list, cards, options = {}) {
    const name  = options.name || list.dataset.featureCards || '';
    const nodes = cards.filter((c, i) => isValid(c, i, name)).map(c => create(c, options));
    list.classList.add('feature-cards');
    list.style.setProperty('--fc-count', Math.max(1, nodes.length));
    list.replaceChildren(...nodes);
    nodes.forEach(node => {
      const media = node.querySelector('.feature-card__media');
      effects.forEach(fn => fn(media, cardOf.get(media)));
    });
    return nodes;
  }

  /* render every [data-feature-cards] list on the page from its content */
  function mountAll(root = document) {
    root.querySelectorAll('[data-feature-cards]').forEach(list => {
      const name  = list.dataset.featureCards;
      const cards = (window.UNCOOKED_CONTENT || {})[name];
      if (!Array.isArray(cards)) {
        console.warn(`feature cards: no content called "${name}" (load js/content/… before this script)`);
        return;
      }
      render(list, cards, { name, headingLevel: Number(list.dataset.headingLevel) || 3 });
    });
  }

  /* apply an effect to every card image, now and on later renders */
  function addMediaEffect(fn) {
    effects.push(fn);
    document.querySelectorAll('.feature-card__media').forEach(media => {
      if (cardOf.has(media)) fn(media, cardOf.get(media));
    });
  }

  window.FeatureCards = { create, render, mountAll, addMediaEffect };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountAll());
  } else {
    mountAll();
  }
})();
