// Hold to buy: keep a finger (or the mouse) on a button and it keeps firing, faster and faster.
// A normal tap still fires once through the button's own onclick.
const MOVE_CANCEL = 10; // px: a finger that moves this far is scrolling, not holding

export function holdRepeat(el, fire) {
  let timer = 0, held = false, x0 = 0, y0 = 0;
  const stop = () => { clearTimeout(timer); timer = 0; };
  el.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    held = false; x0 = e.clientX; y0 = e.clientY;
    let wait = 170;
    const step = () => {
      held = true;
      if (!fire()) { stop(); return; } // stop once it can't be bought any more
      wait = Math.max(45, wait * 0.85);
      timer = setTimeout(step, wait);
    };
    timer = setTimeout(step, 380);
  });
  el.addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - x0, e.clientY - y0) > MOVE_CANCEL) stop(); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(t, stop);
  // the click that ends a hold must not buy one more
  el.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}
