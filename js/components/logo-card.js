/* ============================================================
   logo card — a rounded square with a logo centred inside it.
   styles: css/components/logo-card.css

   window.LogoCard.create({ name, logo, scale })  → the card element
   window.LogoCard.create()                        → an empty placeholder card

   the card is decorative: the logo's alt is empty, because the name is given
   to screen readers once, separately (see js/sections/proof-strip.js), and
   the moving row (with its copies) is hidden from them.
   ============================================================ */

window.LogoCard = {
  create(entry = {}) {
    const card = document.createElement('div');
    card.className = 'logo-card';
    card.setAttribute('aria-hidden', 'true');

    if (!entry.logo) {
      card.classList.add('logo-card--empty');
      return card;
    }

    const img = document.createElement('img');
    img.className = 'logo-card__img';
    img.src = entry.logo;
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    if (entry.scale && entry.scale !== 1) card.style.setProperty('--logo-scale', entry.scale);
    card.append(img);
    return card;
  },
};
