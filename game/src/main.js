(function (S) {
  'use strict';

  const { byId, button, element } = S.dom;
  const canvas = byId('yard');
  const camera = S.createCamera();
  const renderer = S.createRenderer(canvas);
  const audio = S.createAudio();
  const music = S.createMusic?.();
  const levels = S.levels.filter(level => level.available !== false);
  const sandboxes = S.sandboxMissions;
  const prefs = { muted: false, volume: 0.65, musicEnabled: true, musicVolume: 0.35, grid: true };
  try {
    const saved = JSON.parse(localStorage.getItem('scrapline.settings.v1'));
    if (typeof saved?.muted === 'boolean') prefs.muted = saved.muted;
    if (typeof saved?.musicEnabled === 'boolean') prefs.musicEnabled = saved.musicEnabled;
    if (typeof saved?.grid === 'boolean') prefs.grid = saved.grid;
    if (Number.isFinite(saved?.volume)) prefs.volume = Math.min(1, Math.max(0, saved.volume));
    if (Number.isFinite(saved?.musicVolume)) prefs.musicVolume = Math.min(1, Math.max(0, saved.musicVolume));
  } catch {}
  let stress = false;
  let noticeTimer;
  let hud;
  let input;
  let liveId = 0;
  let lastReadout = 0;

  const notify = message => {
    clearTimeout(noticeTimer);
    const node = byId('notice');
    node.textContent = message;
    node.hidden = false;
    noticeTimer = setTimeout(() => { node.hidden = true; }, 3100);
  };

  const game = S.createGame(() => hud?.update(), notify);
  const editor = game.editor;
  const focus = () => canvas.focus({ preventScroll: true });
  const blocked = () => Boolean(document.querySelector('dialog[open]'));
  const livePlacement = () => game.mode !== 'build' && game.mission.sandbox && editor.tool.kind === 'part';

  function persistPrefs() {
    audio.setMuted(prefs.muted);
    audio.setVolume(prefs.volume);
    music?.setEnabled(prefs.musicEnabled);
    music?.setMuted(prefs.muted);
    music?.setVolume(prefs.musicVolume);
    try { localStorage.setItem('scrapline.settings.v1', JSON.stringify(prefs)); } catch {}
  }

  function openModal(dialog) {
    if (dialog.open) return;
    game.pause();
    input?.clear();
    dialog.showModal();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    camera.view.width = Math.max(1, width);
    camera.view.height = Math.max(1, height);
  }

  function load(mission, design) {
    input.clear();
    game.load(mission, design);
    resize();
    camera.fit(mission);
    byId('objectives').open = camera.view.width > 680;
    byId('notice').hidden = true;
    focus();
  }

  function reset() {
    game.reset();
    input.clear();
    focus();
  }

  function fitCurrentRig() {
    const parts = game.physics
      ? [...game.physics.bodies.values()].map(body => {
        const { x, y } = body.getPosition();
        return { ...body.getUserData(), x, y, angle: body.getAngle() };
      })
      : [...game.mission.props, ...editor.design.parts];
    if (!camera.fitRig(parts)) camera.fit(game.mission);
  }

  function action(name) {
    if (name === 'run' || name === 'pause') {
      if (name === 'pause' && game.mode === 'build') return;
      if (game.mode === 'simulate') game.pause();
      else game.run();
      return;
    }
    if (name === 'reset') return reset();
    if (name === 'clear-rig') {
      if (game.mode === 'build' && editor.canClearRig) menu.confirmClearRig(() => { editor.clearRig(); focus(); });
      return;
    }
    if (name === 'fit') return fitCurrentRig();
    if (name === 'fitSite') return camera.fit(game.mission);
    if (name === 'stress') stress = !stress;
    if (name === 'grid') {
      prefs.grid = !prefs.grid;
      persistPrefs();
    }
    if (game.mode === 'build') {
      if (name === 'rotateLeft') editor.rotate(Math.PI / 12);
      if (name === 'rotateRight') editor.rotate(-Math.PI / 12);
      if (['remove', 'undo', 'redo', 'duplicate', 'cancel'].includes(name)) editor[name]();
    }
    hud.update();
  }

  function selectTool(kind, type) {
    if (game.mode === 'build' || game.mission.sandbox && ['select', 'part'].includes(kind)) editor.setTool(kind, type);
  }

  function listDemos() {
    const dialog = byId('utility-dialog');
    const area = byId('utility-content');
    byId('utility-title').textContent = 'Yard demo rigs';
    area.replaceChildren(element('p', 'Load a rig to run it, take it apart, or rebuild it.'));
    const list = element('div', '', 'sandbox-list');
    for (const demo of S.demos) {
      list.append(button(demo.name + ' · ' + demo.description, () => {
        dialog.close();
        stress = demo.stress ?? stress;
        const range = sandboxes.find(mission => mission.id === demo.missionId) ?? sandboxes[0];
        load({ ...range, name: demo.name, subtitle: demo.description }, demo.design);
        if (demo.fitRig) fitCurrentRig();
        notify(demo.controls || demo.hint || 'Use the field manual to check the control groups.');
      }, 'contract-button'));
    }
    area.append(list);
    openModal(dialog);
  }

  const menu = S.createMenu({ levels, sandboxes, load, openModal, game, prefs, persistPrefs,
    onLibraryLoad: design => load(sandboxes[0], design) });
  const showResult = S.createResults(openModal, reset, load);
  hud = S.createHud({
    game, action, selectTool, listDemos, grid: () => prefs.grid, stress: () => stress, place: livePlacement,
    inputFocus: focus,
  });

  const pointerRadius = () => 8 / camera.view.zoom;
  const liveParts = () => Array.from(game.physics.bodies.values(), body => {
      const part = body.getUserData();
      const position = body.getPosition();
      return { ...part, x: position.x, y: position.y, angle: body.getAngle() };
  });

  input = S.bindInput(canvas, camera, {
    blocked, action,
    slot(key) {
      hud.showParts();
      if (key === 0) selectTool('select');
      else if (S.partTools[key - 1]) selectTool('part', S.partTools[key - 1][0]);
    },
    press(point, shift, free) {
      if (game.mode === 'build') {
        if (editor.tool.kind !== 'terrain') return editor.press(point, { snap: prefs.grid, shift, free, radius: pointerRadius() });
        if ((editor.design.terrain?.length ?? 0) >= 60) return notify('The yard has reached its terrain block limit.');
        if (!S.geometry.inside(point, game.mission.buildZone)) return notify('Place terrain inside the marked work area.');
        return editor.addTerrain({ kind: 'box', ...S.geometry.gridPoint(point, prefs.grid), w: 2.5, h: 0.65, angle: 0 });
      }
      if (!game.mission.sandbox) return;
      if (livePlacement()) {
        if (game.physics.bodies.size >= 180) return notify('The yard is full. Remove parts to keep the simulation responsive.');
        const obstacles = liveParts();
        const part = editor.makePart(point, prefs.grid, free, obstacles);
        const issue = editor.placementIssue(part, obstacles);
        if (issue) return notify(issue);
        part.id = 'live-' + ++liveId;
        game.physics.addPart(part);
        editor.resetPlacement();
        S.emit('part:placed', { part });
      } else if (game.mode === 'simulate') {
        const part = S.geometry.hitPart(point, liveParts());
        if (part) game.physics.startDrag(part.id, point);
      }
    },
    move(point, free) {
      if (game.mode === 'build') editor.move(point, prefs.grid, pointerRadius(), undefined, free);
      else if (livePlacement()) editor.move(point, prefs.grid, pointerRadius(), liveParts(), free);
      else if (game.mission.sandbox) game.physics.moveDrag(point);
    },
    release() { editor.release(); game.physics?.endDrag(); },
    leave() { editor.leave(); },
  });

  function unlockAudio() {
    audio.enable();
    music?.enable();
    persistPrefs();
  }
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('keydown', unlockAudio, { once: true });
  document.addEventListener('click', event => {
    if (event.target.closest('button') && !event.target.closest('#tool-list')) S.emit('ui:click');
  });

  const resizeObserver = new ResizeObserver(() => {
    const ratio = camera.view.width / camera.view.height;
    resize();
    const nextRatio = camera.view.width / camera.view.height;
    if (game.mission && Math.abs(ratio - nextRatio) > 0.25) camera.fit(game.mission);
  });
  resizeObserver.observe(canvas);
  load(levels[0] || sandboxes[0]);
  menu.show();

  S.startLoop(() => game.mode === 'simulate' ? game.speed : 0, dt => {
    game.step(dt, input.controls());
  }, (time, alpha) => {
    const controls = input.controls();
    const building = game.mode === 'build';
    renderer.draw({
      view: camera.view, mission: game.scene, design: editor.design, physics: game.physics,
      selection: building ? editor.selection : null, hover: building ? editor.hover : null,
      ghost: building || livePlacement() ? editor.ghost : null, jointDraft: building ? editor.jointDraft : null,
      snapTargets: building || livePlacement() ? editor.snapTargets : [],
      selectedJoint: building ? editor.selectedJoint : null, selectedTerrain: building ? editor.selectedTerrain : null, tool: editor.tool,
      stress, time, mode: game.mode, controls, grid: prefs.grid, showMass: building && stress,
      poses: game.interpolate(alpha), goalProgress: game.judge?.result ? null : game.judge?.progress,
    });
    const powered = game.physics && ([...game.physics.drive.values()].some(Boolean) ||
      [...game.physics.joints.values()].some(entry => ['motor', 'piston'].includes(entry.data.type) &&
        (entry.data.params?.autorun || Math.abs(controls[entry.data.group]) > 0)));
    audio.update({ running: game.mode === 'simulate', power: powered ? 1 : 0 });
    if (time - lastReadout >= 0.12 && !building) {
      lastReadout = time;
      hud.updateReadouts();
    }
  });

  function finish({ result }) {
    const following = levels[levels.indexOf(game.mission) + 1];
    showResult(game.mission, result, following);
  }
  S.on('mission:complete', finish);
  S.on('mission:failed', finish);
})(globalThis.SCRAPLINE);
