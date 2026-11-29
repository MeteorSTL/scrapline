(function (S) {
  'use strict';

  S.createCamera = function () {
    const view = { width: 1, height: 1, camX: 0, camY: 0, zoom: 32 };
    const screenToWorld = (x, y) => ({
      x: view.camX + (x - view.width / 2) / view.zoom,
      y: view.camY - (y - view.height / 2) / view.zoom,
    });

    function fit(mission) {
      const { x, y, w, h } = mission.camera ?? mission.buildZone;
      const target = mission.goals.find(goal => goal.zone)?.zone;
      const left = mission.camera || !target ? x : Math.min(x, target.x);
      const right = mission.camera || !target ? x + w : Math.max(x + w, target.x + target.w);
      const low = mission.camera || !target ? y : Math.min(y, target.y);
      const high = mission.camera || !target ? y + h : Math.max(y + h, target.y + target.h);
      view.camX = (left + right) / 2;
      view.camY = (low + high) / 2 - 0.75;
      view.zoom = Math.min(58, Math.max(9, Math.min(view.width / (right - left + 3.5), view.height / (high - low + 4))));
    }

    function zoomAt(x, y, delta) {
      const previous = screenToWorld(x, y);
      view.zoom = Math.max(8, Math.min(105, view.zoom * Math.exp(-delta * 0.0015)));
      const next = screenToWorld(x, y);
      view.camX += previous.x - next.x;
      view.camY += previous.y - next.y;
    }

    return {
      view, fit, zoomAt, screenToWorld,
      pan(dx, dy) {
        view.camX -= dx / view.zoom;
        view.camY += dy / view.zoom;
      },
    };
  };
})(globalThis.SCRAPLINE);
