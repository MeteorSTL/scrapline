(function (S) {
  'use strict';

  S.createGame = function (changed, tell) {
    let mission;
    let physics = null;
    let judge = null;
    let snapshot = null;
    let previous = new Map();
    let mode = 'build';
    let clock = 0;
    let speed = 1;
    let gravity = -10;
    const editor = S.createEditor(() => missionWithTerrain(), changed, tell);

    function missionWithTerrain() {
      if (!editor.design?.terrain?.length) return mission;
      return { ...mission, terrain: [...mission.terrain, ...editor.design.terrain] };
    }

    function load(next, design = next.starter) {
      mission = next;
      mode = 'build';
      physics = judge = snapshot = null;
      clock = 0;
      gravity = -10;
      editor.replace(design ?? { version: 1, name: 'Untitled rig', parts: [], joints: [] });
      editor.setTool('select');
      previous.clear();
      S.emit('sim:reset');
      changed();
    }

    function run() {
      if (mode === 'build') {
        const design = S.copy(editor.design);
        physics = S.createPhysics(missionWithTerrain(), design, { gravity });
        judge = S.createJudge(mission, design);
        snapshot = design;
        previous.clear();
        clock = 0;
      }
      mode = 'simulate';
      S.emit('sim:start');
      changed();
    }

    function pause() {
      if (mode !== 'simulate') return;
      mode = 'paused';
      physics.endDrag();
      S.emit('sim:pause');
      changed();
    }

    function reset() {
      if (mode === 'build') return;
      physics.endDrag();
      mode = 'build';
      physics = judge = snapshot = null;
      previous.clear();
      editor.leave();
      clock = 0;
      S.emit('sim:reset');
      changed();
    }

    function physicsStep(dt, controls) {
      for (const [id, body] of physics.bodies) {
        const position = body.getPosition();
        previous.set(id, { x: position.x, y: position.y, angle: body.getAngle() });
      }
      physics.step(dt, controls);
      clock += dt;
      if (!judge.result) judge.update(dt, physics);
    }

    function interpolate(alpha) {
      if (!physics || mode !== 'simulate') return null;
      const poses = new Map();
      for (const [id, body] of physics.bodies) {
        const position = body.getPosition();
        const pose = { x: position.x, y: position.y, angle: body.getAngle() };
        const old = previous.get(id);
        if (old) {
          pose.x = old.x + (pose.x - old.x) * alpha;
          pose.y = old.y + (pose.y - old.y) * alpha;
          pose.angle = old.angle + (pose.angle - old.angle) * alpha;
        }
        poses.set(id, pose);
      }
      return poses;
    }

    return {
      load, run, pause, reset, editor, step: physicsStep, interpolate,
      get mission() { return mission; },
      get scene() { return missionWithTerrain(); },
      get physics() { return physics; },
      get judge() { return judge; },
      get clock() { return clock; },
      get mode() { return mode; },
      get snapshot() { return snapshot; },
      get speed() { return speed; },
      set speed(value) { speed = value; changed(); },
      get gravity() { return gravity; },
      set gravity(value) { gravity = value; physics?.setGravity(value); changed(); },
    };
  };
})(globalThis.SCRAPLINE);
