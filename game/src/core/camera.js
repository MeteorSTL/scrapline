(function (S) {
  'use strict';

  const maxZoom = 150;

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

    function fitRig(parts) {
      let left = Infinity;
      let right = -Infinity;
      let low = Infinity;
      let high = -Infinity;
      for (const part of parts) {
        const spec = S.partSpec(part);
        if (!spec || !Number.isFinite(part.x) || !Number.isFinite(part.y)) continue;
        const c = Math.abs(Math.cos(part.angle || 0));
        const s = Math.abs(Math.sin(part.angle || 0));
        const halfWidth = spec.r || (c * spec.w + s * spec.h) / 2;
        const halfHeight = spec.r || (s * spec.w + c * spec.h) / 2;
        left = Math.min(left, part.x - halfWidth);
        right = Math.max(right, part.x + halfWidth);
        low = Math.min(low, part.y - halfHeight);
        high = Math.max(high, part.y + halfHeight);
      }
      if (!Number.isFinite(left)) return false;
      view.camX = (left + right) / 2;
      view.camY = (low + high) / 2;
      const target = 0.64 * Math.min(view.width / (right - left), view.height / (high - low));
      view.zoom = Math.min(maxZoom, Math.max(3, target));
      return true;
    }

    function zoomAt(x, y, delta) {
      const previous = screenToWorld(x, y);
      view.zoom = Math.max(3, Math.min(maxZoom, view.zoom * Math.exp(-delta * 0.0015)));
      const next = screenToWorld(x, y);
      view.camX += previous.x - next.x;
      view.camY += previous.y - next.y;
    }

    return {
      view, fit, fitRig, zoomAt, screenToWorld,
      pan(dx, dy) {
        view.camX -= dx / view.zoom;
        view.camY += dy / view.zoom;
      },
    };
  };
})(globalThis.SCRAPLINE);
