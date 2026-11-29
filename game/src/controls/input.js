(function (S) {
  'use strict';

  const shortcuts = {
    Space: 'pause', Tab: 'run', KeyR: 'reset', KeyF: 'stress', KeyG: 'grid', KeyH: 'fit',
    Delete: 'remove', Backspace: 'remove', KeyZ: 'rotateLeft', KeyX: 'rotateRight', Escape: 'cancel',
  };
  const motionKeys = new Set(['KeyA', 'KeyD', 'KeyS', 'KeyW', 'KeyQ', 'KeyE']);

  S.bindInput = function (canvas, camera, callbacks) {
    const keys = new Set();
    let pointer = null;
    const axis = (negative, positive) => Number(keys.has(positive)) - Number(keys.has(negative));

    const editable = element => Boolean(element?.closest('input, select, textarea, [contenteditable]'));
    window.addEventListener('keydown', event => {
      if (editable(event.target) || callbacks.blocked()) return;
      const code = event.code;
      if (motionKeys.has(code) && !event.ctrlKey && !event.metaKey && !event.altKey) keys.add(code);
      if (event.repeat || event.altKey) return;
      if ((event.ctrlKey || event.metaKey) && ['KeyZ', 'KeyY', 'KeyD'].includes(code)) {
        event.preventDefault();
        callbacks.action(code === 'KeyD' ? 'duplicate' : code === 'KeyY' || event.shiftKey ? 'redo' : 'undo');
        return;
      }
      if (event.ctrlKey || event.metaKey) return;
      const slot = /^Digit([0-9])$/.exec(code);
      if (slot) {
        event.preventDefault();
        callbacks.slot(Number(slot[1]));
      } else if (shortcuts[code] && !(code === 'Tab' && (event.shiftKey || event.target.closest('button, a, summary')))
        && !(code === 'Space' && event.target.closest('button, summary'))) {
        event.preventDefault();
        callbacks.action(code === 'KeyH' && event.shiftKey ? 'fitSite' : shortcuts[code]);
      }
    });
    window.addEventListener('keyup', event => keys.delete(event.code));

    function clearKeys() {
      keys.clear();
      if (pointer) callbacks.release();
      pointer = null;
      canvas.classList.remove('panning');
    }
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearKeys(); });

    function local(event) {
      const bounds = canvas.getBoundingClientRect();
      return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    }

    canvas.addEventListener('pointerdown', event => {
      if (pointer || event.button > 2 || callbacks.blocked()) return;
      const position = local(event);
      pointer = { id: event.pointerId, position, pan: event.button !== 0 };
      canvas.setPointerCapture(event.pointerId);
      canvas.focus({ preventScroll: true });
      if (pointer.pan) canvas.classList.add('panning');
      else callbacks.press(camera.screenToWorld(position.x, position.y), event.shiftKey);
      event.preventDefault();
    });
    canvas.addEventListener('pointermove', event => {
      if (callbacks.blocked()) return;
      const position = local(event);
      if (pointer?.pan) {
        camera.pan(position.x - pointer.position.x, position.y - pointer.position.y);
        pointer.position = position;
      } else callbacks.move(camera.screenToWorld(position.x, position.y));
    });
    function end(event) {
      if (event.pointerId !== pointer?.id) return;
      pointer = null;
      canvas.classList.remove('panning');
      callbacks.release();
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('lostpointercapture', end);
    canvas.addEventListener('pointerleave', () => { if (!pointer) callbacks.leave(); });
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    canvas.addEventListener('wheel', event => {
      if (callbacks.blocked()) return;
      event.preventDefault();
      const { x, y } = local(event);
      camera.zoomAt(x, y, event.deltaY * (event.deltaMode === 1 ? 16 : 1));
    }, { passive: false });

    return {
      clear: clearKeys,
      controls: () => ({ AD: axis('KeyA', 'KeyD'), WS: axis('KeyS', 'KeyW'), QE: axis('KeyQ', 'KeyE') }),
    };
  };
})(globalThis.SCRAPLINE);
