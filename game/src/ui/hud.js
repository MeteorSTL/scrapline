(function (S) {
  'use strict';

  const { byId, button, element } = S.dom;
  const glyphs = { select: '⌖', weld: '⊞', hinge: '⊚', motor: '↻', spring: '⟿', rope: '⋈',
    piston: '⇥', thruster: '▲', charge: '◆', terrain: '▰', demo: '▣' };

  function toolButton(label, icon, key, selected, action) {
    const control = button('', action, 'tool');
    const graphic = element('span', glyphs[icon], 'tool-icon ' + icon);
    graphic.setAttribute('aria-hidden', 'true');
    control.append(graphic, element('span', label));
    if (key) control.append(element('kbd', key));
    control.setAttribute('aria-pressed', String(selected));
    control.title = key ? label + ' (' + key + ')' : label;
    return control;
  }

  S.createHud = function ({ game, action, selectTool, listDemos, grid, stress, place, inputFocus }) {
    const editor = game.editor;
    let tab = 'parts';
    let hint = -1;
    let lastMission = null;
    let toolSignature = '';
    let inspectorSignature = '';
    const controls = ['undo', 'redo', 'clear-rig', 'grid', 'reset', 'run', 'stress', 'fit'];
    for (const id of controls) byId(id).addEventListener('click', event => {
      action(id === 'fit' && event.shiftKey ? 'fitSite' : id);
      inputFocus();
    });
    byId('speed').addEventListener('change', event => { game.speed = Number(event.target.value); inputFocus(); });
    byId('hint').addEventListener('click', () => {
      hint = (hint + 1) % (game.mission.hints.length + 1);
      updateHint();
    });
    for (const control of document.querySelectorAll('[data-tool-tab]')) control.addEventListener('click', () => {
      tab = control.dataset.toolTab;
      updateTools();
    });

    function updateHint() {
      const hints = game.mission.hints;
      byId('hint').hidden = !hints?.length;
      byId('hint-copy').hidden = !hints?.[hint];
      byId('hint-copy').textContent = hints?.[hint] || '';
      byId('hint').textContent = hints?.[hint] && hints.length > 1 ? 'Next field note' : 'Field note';
    }

    function updateTools() {
      if (tab === 'yard' && !game.mission.sandbox) tab = 'parts';
      const activeTool = editor.tool;
      const editable = game.mode === 'build';
      const canPlace = editable || game.mission.sandbox;
      const signature = [game.mission.id, tab, activeTool.kind, activeTool.type, game.mode, game.gravity].join('/');
      if (signature === toolSignature) return;
      toolSignature = signature;
      byId('tab-yard').hidden = !game.mission.sandbox;
      for (const control of document.querySelectorAll('[data-tool-tab]')) {
        control.setAttribute('aria-pressed', String(control.dataset.toolTab === tab));
      }
      const list = byId('tool-list');
      list.replaceChildren();
      const select = (kind, type) => () => { selectTool(kind, type); inputFocus(); };
      const addTool = (kind, id, label, icon, hotkey, enabled) => {
        const control = toolButton(label, icon, hotkey, activeTool.kind === kind && activeTool.type === id, select(kind, id));
        const tip = S.fieldGuide?.getTooltip(kind, id, hotkey, label);
        if (tip) control.title = tip;
        control.disabled = !enabled;
        list.append(control);
      };
      addTool('select', undefined, 'Select', 'select', '0', canPlace);
      if (tab === 'parts') for (const [id, label, icon, key] of S.partTools) addTool('part', id, label, icon, key, canPlace);
      if (tab === 'joints') for (const [id, label, icon] of S.jointTools) addTool('joint', id, label, icon, null, editable);
      if (tab === 'yard') {
        addTool('terrain', undefined, 'Terrain', 'terrain', null, editable);
        const demo = toolButton('Demos', 'demo', null, false, listDemos);
        demo.disabled = !S.demos.length;
        const label = element('label', '', 'yard-gravity');
        const value = element('select');
        value.setAttribute('aria-label', 'Sandbox gravity');
        for (const [gravity, name] of [[-10, 'Standard'], [-5, 'Half'], [-1.6, 'Lunar'], [0, 'Zero'], [-18, 'Heavy']]) {
          const option = element('option', name);
          option.value = gravity;
          value.append(option);
        }
        value.value = game.gravity;
        value.addEventListener('change', () => { game.gravity = Number(value.value); inputFocus(); });
        label.append(element('span', 'Gravity'), value);
        list.append(demo, label);
      }
    }

    function update() {
      const { mission, mode } = game;
      if (mission !== lastMission) {
        hint = mission.id === 'first_shift' ? 0 : -1;
        updateHint();
        lastMission = mission;
        byId('shift-kind').textContent = mission.sandbox ? 'FREE SANDBOX' : 'FIELD CONTRACT';
        byId('shift-name').textContent = mission.name;
        byId('objective-description').textContent = mission.subtitle;
      }
      byId('mode-label').textContent = { build: 'BUILD', simulate: 'SIMULATE', paused: 'PAUSED' }[mode];
      byId('mode-label').dataset.mode = mode;
      byId('reset').disabled = mode === 'build';
      byId('undo').disabled = mode !== 'build' || !editor.canUndo;
      byId('redo').disabled = mode !== 'build' || !editor.canRedo;
      byId('clear-rig').disabled = mode !== 'build' || !editor.canClearRig;
      byId('grid').setAttribute('aria-pressed', String(grid()));
      byId('stress').setAttribute('aria-pressed', String(stress()));
      byId('stress-key').hidden = !stress();
      const labels = { build: '▶ Simulate', simulate: 'Ⅱ Pause', paused: '▶ Resume' };
      byId('run').textContent = labels[mode];
      byId('time-label').hidden = mode === 'build';
      const status = S.fieldGuide?.getToolGuide(editor.tool) || S.toolHelp[editor.tool.kind];
      byId('tool-guide').textContent = mode === 'build'
        ? editor.jointDraft ? 'Choose the second anchor · Esc cancels' : status || 'Click to place a fixed terrain block'
        : place() ? 'Click to spawn · A/D drive · W/S extend · Q/E auxiliary' : mission.sandbox
          ? 'Drag a moving part · A/D drive · W/S extend · Q/E auxiliary' : 'A/D drive · W/S extend · Q/E auxiliary · R return to build';
      byId('yard').style.cursor = (editor.tool.kind !== 'select' && mode === 'build') || place() ? 'crosshair' : 'default';
      const signature = JSON.stringify([mode, editor.selectedItem, editor.selectedJoint, [...editor.selection]]);
      if (inspectorSignature !== signature) {
        inspectorSignature = signature;
        S.updateInspector(editor, mode);
      }
      updateTools();
      updateReadouts();
    }

    function updateReadouts() {
      const { mission, judge, physics, mode } = game;
      const metrics = byId('metrics');
      const goals = byId('goal-list');
      const progress = judge?.progress;
      goals.replaceChildren();
      for (const [index, goal] of mission.goals.entries()) {
        const row = element('div', '', 'goal-line');
        const step = progress?.[index];
        if (goal.kind === 'demolish') {
          row.append(element('span', S.demolitionLabel(mission, goal, step)), element('span', step?.complete ? '✓' : '', 'goal-value'));
          goals.append(row);
          continue;
        }
        let status = '';
        if (step?.complete) status = '✓';
        else if (step?.kind === 'deliver') {
          const inZone = step.inZone ?? 0;
          if (inZone >= step.required) status = S.holdTimeLeft(step) + ' s left';
          else if (step.required > 1) status = inZone + '/' + step.required;
        } else if (step?.hold > 0) status = step.hold.toFixed(1) + ' s';
        else if (step?.required > 1) status = step.current + '/' + step.required;
        row.append(element('span', goal.label), element('span', status, 'goal-value'));
        goals.append(row);
      }
      metrics.replaceChildren();
      const { cost: budget } = S.measureBuild(mission, editor.design);
      const mass = editor.design.parts.reduce((total, part) => total + S.partSpec(part).mass, 0);
      metrics.append(element('div', editor.design.parts.length + ' PARTS · ' + editor.design.joints.length + ' JOINTS'),
        element('div', mass.toFixed(1) + ' KG'));
      if (!mission.sandbox) metrics.append(element('div', budget + ' / ' + mission.budget + ' CR', budget > mission.budget ? 'metric-alert' : ''));
      if (mode !== 'build') {
        byId('time-label').textContent = game.clock.toFixed(1) + ' S';
        const broken = physics?.broken.length ?? 0;
        metrics.append(element('div', broken + ' FAILED JOINT' + (broken === 1 ? '' : 'S'), broken ? 'metric-alert' : ''));
      }
    }

    return {
      update, updateReadouts,
      showParts() { tab = 'parts'; updateTools(); },
    };
  };
})(globalThis.SCRAPLINE);
