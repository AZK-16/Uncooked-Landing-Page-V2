/* ============================================================
   how it works — the shared playback clock.

   one clock for the whole section: the controller
   (js/sections/how-it-works.js) plays it while the demo is running and
   pauses it when the visitor presses pause, the section scrolls out of
   view or the tab is hidden. every timed step in the animations
   (messages appearing, the cv turning into the passport, the passport
   handing over to the message card, the celebration starting) is
   scheduled on it instead of on setTimeout, so pausing freezes them all
   at once and resuming carries on from exactly the same moment.

     hiwClock.setTimeout(fn, ms)   like setTimeout, in playback time
     hiwClock.clearTimeout(id)
     hiwClock.onFrame(fn)          fn(now) every frame while playing; returns an unsubscribe
     hiwClock.now()                playback time in ms (only moves while playing)
     hiwClock.play() / pause() / playing

   one requestAnimationFrame loop drives it, and only while it's playing
   and something is waiting: nothing runs in the background.
   must load before the components that use it and before how-it-works.js.
   ============================================================ */

window.hiwClock = (() => {
  let playing = false;
  let base = 0;        // playback time banked before the latest play()
  let startedAt = 0;   // performance.now() at the latest play()
  let raf = 0;
  let nextId = 1;
  const timers = new Map();      // id → { at, fn }
  const listeners = new Set();   // per-frame callbacks

  const now = () => base + (playing ? performance.now() - startedAt : 0);

  function loop() {
    raf = 0;
    const t = now();
    for (const [id, timer] of timers) {
      if (timer.at > t) continue;
      timers.delete(id);
      timer.fn();
    }
    listeners.forEach(fn => fn(t));
    kick();
  }
  function kick() {
    if (playing && !raf && (timers.size || listeners.size)) raf = requestAnimationFrame(loop);
  }

  return {
    now,
    get playing() { return playing; },
    play() {
      if (playing) return;
      playing = true;
      startedAt = performance.now();
      kick();
    },
    pause() {
      if (!playing) return;
      base = now();
      playing = false;
      cancelAnimationFrame(raf);
      raf = 0;
    },
    setTimeout(fn, ms) {
      const id = nextId++;
      timers.set(id, { at: now() + Math.max(0, +ms || 0), fn });
      kick();
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    onFrame(fn) {
      listeners.add(fn);
      kick();
      return () => listeners.delete(fn);
    },
  };
})();
