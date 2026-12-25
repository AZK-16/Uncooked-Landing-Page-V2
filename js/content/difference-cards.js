/* ============================================================
   our difference — the cards, in the order they appear.
   add, remove or reorder entries here; nothing else needs to change.
   fields (title, text, image, tone, link, id): see js/components/feature-card.js

   image example:
     image: { src: 'assets/our difference/startup roles.webp', alt: 'a list of startup roles' },
   framing (optional): position '50% 50%', zoom 1 (= just fills the box), and
   split: { position, zoom } for the tablet layout (text left, image right).
   lower x in position = the photo slides right; higher zoom = closer in.
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.difference = [
  {
    title: 'every startup role in one place.',
    text:  '6,000+ tracker roles, open to everyone, live today. you apply to those direct.',
    image: { src: 'assets/our difference/startup roles.webp', alt: 'two people talking at a startup stand at a careers fair', position: '35% 50%',
             split: { position: '15% 45%', zoom: 1.25 } },   /* tablet: closer in, people shifted right, clear of the dither */
    tone:  'dark',
  },
  {
    title: 'you never repeat the work.',
    text:  '2 honest hours, once. your proof travels with every application after that. no rewriting your story 140 times.',
    image: { src: 'assets/our difference/never repeat.webp', alt: 'an engineer adjusting a humanoid robot at a tech showcase' },
    tone:  'dark',
  },
  {
    title: 'judged on your work.',
    text:  'no keyword filters. startups see what you\'ve made before the first call. shortlisted? a real person at the startup takes it from there.',
    image: { src: 'assets/our difference/response rule.webp', alt: 'a founder chatting with students at a networking event', position: '55% 50%' },
    tone:  'dark',
  },
  {
    title: 'you always know where you stand.',
    text:  'every shortlisted partner application gets an answer within 7 days. if it\'s a no, you\'ll know why.',
    image: { src: 'assets/our difference/human reviews.webp', alt: 'a mentor talking with a small group of students',
             split: { position: '22% 50%' } },              /* tablet: people shifted right, clear of the dither */
    tone:  'dark',
  },
];
