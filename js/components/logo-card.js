/* ============================================================
   logo card — a rounded square with a university's logo, or its name,
   centred inside it.
   styles: css/components/logo-card.css

   window.LogoCard.create({ name, logo, ratio, scale, max })  → a logo card
   window.LogoCard.create({ name, useName: true })       → a name card (plain text)
   window.LogoCard.create({ name })                      → a name card (no logo yet)
   window.LogoCard.create()                              → an empty placeholder card

   a name card is for any university whose logo can't be shown (no file, or
   no permission yet): the same card, with the name set in type instead.

   logos are sized by area rather than simply fitted, so wide wordmarks and
   near-square crests look about as heavy as each other (logo-card.css). that
   needs each logo's proportions: `ratio` (the file's width ÷ height) if given,
   otherwise measured once the image has loaded.

   the card is decorative: the logo's alt is empty, because the name is given
   to screen readers once, separately (see js/sections/proof-strip.js), and
   the moving row (with its copies) is hidden from them.
   ============================================================ */

window.LogoCard = {
  create(entry = {}) {
    const card = document.createElement('div');
    card.className = 'logo-card';
    card.setAttribute('aria-hidden', 'true');

    if (entry.logo && !entry.useName) {
      const img = document.createElement('img');
      img.className = 'logo-card__img';
      img.src = entry.logo;
      img.alt = '';
      img.loading = 'lazy';         // fetched as it nears the screen: the strip's far end, and the copies, wait (a copy reuses the same file)
      img.decoding = 'async';
      img.draggable = false;
      if (entry.ratio > 0) card.style.setProperty('--logo-ratio', entry.ratio);
      if (entry.scale && entry.scale !== 1) card.style.setProperty('--logo-scale', entry.scale);
      if (entry.max > 1) card.style.setProperty('--logo-max', entry.max);
      card.append(img);
      return card;
    }

    if (entry.name) {
      card.classList.add('logo-card--name');
      const name = document.createElement('span');
      name.className = 'logo-card__name';
      name.textContent = entry.name;
      card.append(name);
      return card;
    }

    card.classList.add('logo-card--empty');
    return card;
  },
};

/* a logo without a `ratio`: measure it once it loads (copies of a card load too, so
   each is set). load doesn't bubble, so this listens on the way down */
document.addEventListener('load', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains('logo-card__img')) return;
  const card = img.parentElement;
  if (!card || card.style.getPropertyValue('--logo-ratio') || !img.naturalWidth || !img.naturalHeight) return;
  card.style.setProperty('--logo-ratio', img.naturalWidth / img.naturalHeight);
}, true);
