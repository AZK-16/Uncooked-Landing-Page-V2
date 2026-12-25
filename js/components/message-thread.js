/* ============================================================
   message thread — reveals an illustrative chat one message at a time.
   styles + colours: css/components/message-thread.css

   driven by the how it works controller (js/sections/how-it-works.js),
   which fires events from the slot that holds the thread:
     hiw:mount  → hide the messages (space stays reserved), ready to play
     hiw:play   → start from an empty card and reveal each message in turn
     hiw:pause  → stop: cancel pending messages and hide them again, so the
                  conversation replays next time its step comes round
   nothing loops; once the last message is in, everything stays.
   with reduced motion every message just shows.
   must load before js/sections/how-it-works.js.
   ============================================================ */

(() => {
  /* ---- timings (ms) ---- */
  const FIRST_DELAY   = 450;   // empty card on screen before the first message
  const PAUSE_MIN     = 800;   // pause after a message has finished appearing…
  const PAUSE_MAX     = 1200;  // …longer for longer messages, within these limits
  const PAUSE_BASE    = 400;
  const PAUSE_PER_CHAR = 6;
  /* the fade-in itself: --msg-enter-dur in the css */

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const timers = new WeakMap();

  const enterDur = thread =>
    (parseFloat(getComputedStyle(thread.querySelector('.msg') || thread).getPropertyValue('--msg-enter-dur')) || 300);

  function cancel(thread) {
    (timers.get(thread) || []).forEach(clearTimeout);
    timers.set(thread, []);
  }

  /* hidden and ready (or, with reduced motion, simply all shown) */
  function reset(thread) {
    cancel(thread);
    thread.querySelectorAll('.msg.is-shown').forEach(m => m.classList.remove('is-shown'));
    thread.classList.toggle('is-armed', !reduce.matches);
  }

  function play(thread) {
    reset(thread);
    if (reduce.matches) return;
    const enter = enterDur(thread);
    const pending = [];
    let t = FIRST_DELAY;
    thread.querySelectorAll('.msg').forEach(m => {
      pending.push(setTimeout(() => m.classList.add('is-shown'), t));
      const pause = Math.min(Math.max(PAUSE_BASE + m.textContent.trim().length * PAUSE_PER_CHAR, PAUSE_MIN), PAUSE_MAX);
      t += enter + pause;
    });
    timers.set(thread, pending);
  }

  const threadsIn = e => e.target.querySelectorAll ? e.target.querySelectorAll('[data-message-thread]') : [];
  document.addEventListener('hiw:mount', e => threadsIn(e).forEach(reset));
  document.addEventListener('hiw:play',  e => threadsIn(e).forEach(play));
  document.addEventListener('hiw:pause', e => threadsIn(e).forEach(reset));

  /* switching reduced motion on mid-way: show everything */
  reduce.addEventListener('change', () => document.querySelectorAll('[data-message-thread]').forEach(reset));
})();
