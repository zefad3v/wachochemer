const holdDelay = 400;
const repeatInterval = 150;
const touchSlop = 10;

export function bindStepper({minus, plus, value, change, min, max, step, output, format}) {
  const doc = minus.ownerDocument;
  const win = doc.defaultView;
  const buttons = [minus, plus];
  let press, timer, suppressClick;
  const observer = new win.MutationObserver(() => {
    if (press && !available(press.button)) stop(true);
  });

  function available(button) {
    return button.isConnected && !button.disabled && button.getAttribute('aria-disabled') !== 'true' &&
      !button.closest('[hidden],dialog:not([open])');
  }

  function stop(suppress = false) {
    if (!press) return;
    if (suppress || press.repeated) suppressClick = press.button;
    win.clearTimeout(timer);
    press.button.removeAttribute('data-pressed');
    press = null;
    observer.disconnect();
  }

  function refresh() {
    const current = value();
    minus.setAttribute('aria-disabled', String(current <= min));
    plus.setAttribute('aria-disabled', String(current >= max));
    if (output) output.textContent = format(current);
    if (press && !available(press.button)) stop(true);
  }

  function increment(direction) {
    const current = value();
    const next = Math.max(min, Math.min(max, current + direction * step));
    if (next !== current) change(next);
    refresh();
  }

  function repeat() {
    if (!press || !available(press.button)) {
      stop(true);
      return;
    }
    press.repeated = true;
    increment(press.direction);
    if (press) timer = win.setTimeout(repeat, repeatInterval);
  }

  buttons.forEach((button, index) => {
    const direction = index === 0 ? -1 : 1;
    button.addEventListener('pointerdown', event => {
      if (event.isPrimary === false || event.button !== 0) return;
      stop(true);
      suppressClick = null;
      if (!available(button)) return;
      press = {button, direction, id: event.pointerId, type: event.pointerType,
        x: event.clientX, y: event.clientY, repeated: false};
      button.setAttribute('data-pressed', '');
      observer.observe(doc.documentElement, {attributes: true, subtree: true, childList: true,
        attributeFilter: ['disabled', 'aria-disabled', 'hidden', 'open']});
      timer = win.setTimeout(repeat, holdDelay);
    });
    button.addEventListener('pointerleave', event => {
      if (press?.id === event.pointerId) stop(true);
    });
    button.addEventListener('lostpointercapture', event => {
      if (press?.id === event.pointerId) stop(true);
    });
    button.addEventListener('blur', () => {
      if (press?.button === button) stop(true);
    });
    button.addEventListener('contextmenu', event => event.preventDefault());
    button.addEventListener('click', event => {
      const suppressed = event.detail !== 0 && suppressClick === button;
      suppressClick = null;
      if (!suppressed && available(button)) increment(direction);
    });
  });

  doc.addEventListener('pointerdown', event => {
    if (press && press.id !== event.pointerId) stop(true);
  }, true);
  doc.addEventListener('pointermove', event => {
    if (press?.id !== event.pointerId) return;
    const box = press.button.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom;
    const touchDrag = press.type !== 'mouse' &&
      Math.hypot(event.clientX - press.x, event.clientY - press.y) > touchSlop;
    if (outside || touchDrag) stop(true);
  }, true);
  doc.addEventListener('pointerup', event => {
    if (press?.id === event.pointerId) stop();
  }, true);
  doc.addEventListener('pointercancel', event => {
    if (press?.id === event.pointerId) stop(true);
  }, true);
  doc.addEventListener('scroll', () => stop(true), {capture: true, passive: true});
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(true); });
  win.addEventListener('blur', () => stop(true));
  win.addEventListener('pagehide', () => stop(true));
  return refresh;
}
