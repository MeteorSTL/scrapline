(function (S) {
  'use strict';

  const step = 1 / 60;
  const maxSteps = 5;

  S.startLoop = function (getSpeed, update, render) {
    let last = null;
    let accumulator = 0;
    let frame;

    function tick(now) {
      const elapsed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
      last = now;
      const speed = getSpeed();
      accumulator = speed ? Math.min(accumulator + elapsed * speed, maxSteps * step) : 0;
      while (accumulator + 1e-9 >= step && getSpeed()) {
        update(step);
        accumulator -= step;
      }
      render(now / 1000, speed ? Math.max(0, accumulator / step) : 1);
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  };
})(globalThis.SCRAPLINE);
