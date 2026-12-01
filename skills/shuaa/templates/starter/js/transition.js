// transition.js: the laser-sweep cut between screens. A graphite curtain follows a laser line across the screen in
// the reading direction (right to left in Arabic), the screen swaps underneath, and a second pass uncovers the new
// screen in the same direction, like an item passing the scanner. Pure CSS clip-path: works with or without WebGL.
// Reduced motion: a plain swap. METAPHOR HOOK: the curtain color, the line, the timings.
(function () {
  'use strict';
  const IWD = window.IWD, env = IWD.env;
  const wipe = document.getElementById('wipe'), line = wipe.querySelector('i');
  const E = 'cubic-bezier(.65,0,.35,1)'; // in-out: the line accelerates off the edge and brakes at the far one
  // Clip-path insets (top right bottom left). RTL: cover grows from the right edge; LTR mirrors it.
  const R = env.rtl;
  const coverFrom = R ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
  const full = 'inset(0 0 0 0)';
  const revealTo = R ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)';
  const lineKF = R ? [{ left: '100%' }, { left: '0%' }] : [{ left: '0%' }, { left: '100%' }];

  let busy = false;
  IWD.transition = async function (swap) {
    if (busy) return false;
    if (env.RM) { swap(); return true; }
    busy = true;
    try {
      IWD.sound.beep();
      wipe.style.visibility = 'visible';
      const a1 = wipe.animate([{ clipPath: coverFrom }, { clipPath: full }], { duration: 300, easing: E, fill: 'forwards' });
      line.animate(lineKF, { duration: 300, easing: E, fill: 'forwards' });
      await a1.finished;
      swap();
      await new Promise((r) => setTimeout(r, 30));
      const a2 = wipe.animate([{ clipPath: full }, { clipPath: revealTo }], { duration: 340, easing: E, fill: 'forwards' });
      line.animate(lineKF, { duration: 340, easing: E, fill: 'forwards' });
      await a2.finished;
    } finally {
      wipe.getAnimations().forEach((x) => x.cancel()); line.getAnimations().forEach((x) => x.cancel());
      wipe.style.visibility = 'hidden';
      busy = false;
    }
    return true;
  };
})();
