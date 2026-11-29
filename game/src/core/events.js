(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};
  const listeners = new Map();

  S.on = function (name, callback) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(callback);
    return () => listeners.get(name)?.delete(callback);
  };

  S.emit = function (name, event = {}) {
    for (const callback of listeners.get(name) || []) callback(event);
  };
})();
