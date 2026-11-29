(function (S) {
  'use strict';

  S.copy = value => structuredClone(value);
  S.createHistory = function () {
    const past = [];
    const future = [];
    return {
      get canUndo() { return past.length > 0; },
      get canRedo() { return future.length > 0; },
      record(design) {
        past.push(S.copy(design));
        if (past.length > 60) past.shift();
        future.length = 0;
      },
      undo(design) {
        if (!past.length) return design;
        future.push(S.copy(design));
        return past.pop();
      },
      redo(design) {
        if (!future.length) return design;
        past.push(S.copy(design));
        return future.pop();
      },
      clear() {
        past.length = 0;
        future.length = 0;
      },
    };
  };
})(globalThis.SCRAPLINE);
