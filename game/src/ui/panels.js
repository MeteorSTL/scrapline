(function (S) {
  'use strict';

  const { byId, button, element } = S.dom;
  const keyGroups = [['', 'None'], ['AD', 'A / D'], ['WS', 'W / S'], ['QE', 'Q / E']];
  const active = new Set(['motor', 'piston', 'thruster', 'charge']);

  function field(label, control) {
    const row = element('label', '', 'inspector-label');
    row.append(element('span', label), control);
    return row;
  }

  function numeric(value, spec, callback) {
    const control = element('input');
    control.type = 'number';
    control.min = spec.min;
    control.max = spec.max;
    control.step = spec.step;
    control.value = value;
    control.addEventListener('change', () => {
      const next = control.valueAsNumber;
      if (!Number.isFinite(next)) {
        control.value = value;
        return;
      }
      const clamped = Math.max(spec.min, Math.min(spec.max, next));
      control.value = clamped;
      if (callback(clamped, next) === false) control.value = value;
    });
    return control;
  }

  function controlGroup(item, editor) {
    const select = element('select');
    for (const [group, label] of keyGroups) {
      const option = element('option', !group && item.type === 'charge' ? 'Auto (on deploy)' : label);
      option.value = group;
      select.append(option);
    }
    select.value = item.group ?? '';
    select.addEventListener('change', () => editor.edit('group', select.value || null));
    const invert = element('input');
    invert.type = 'checkbox';
    invert.checked = item.invert;
    invert.addEventListener('change', () => editor.edit('invert', invert.checked));
    const fields = [field('Control group', select)];
    if (item.type !== 'charge') fields.push(field('Invert input', invert));
    return fields;
  }

  function parameterValue(item, key, spec) {
    if (item.params?.[key] != null) return item.params[key];
    if (key === 'mass') return Number(S.partSpec(item).mass.toFixed(2));
    if (key === 'length' && (item.type === 'spring' || item.type === 'rope')) {
      return Math.max(0.1, Number(Math.hypot(item.ax - item.bx, item.ay - item.by).toFixed(2)));
    }
    return spec.value;
  }

  S.updateInspector = function (editor, mode) {
    const panel = byId('inspector');
    const root = byId('inspector-fields');
    const item = editor.selectedItem;
    panel.hidden = mode !== 'build' || !item;
    if (panel.hidden) return;
    if (editor.selectedTerrain) {
      const heading = element('p');
      heading.append(element('strong', 'Terrain block'));
      const actions = element('div', '', 'inspection-actions');
      actions.append(button('Remove', editor.remove));
      root.replaceChildren(heading, element('p', `${item.w} × ${item.h} m · Fixed terrain`), actions);
      return;
    }
    const joint = Boolean(editor.selectedJoint);
    const spec = joint ? S.jointCatalog[item.type] : S.partSpec(item);
    const heading = element('p');
    heading.append(element('strong', spec.label));
    root.replaceChildren(heading);
    const guideText = S.fieldGuide?.getItemGuide(item, joint);
    if (guideText) root.append(element('p', guideText, 'inspector-guide'));
    if (!joint) root.append(element('p', spec.mass.toFixed(1) + ' kg · ' + spec.cost + ' cr'));
    if (item.locked) {
      root.append(element('p', 'Supplied by this contract.'));
      return;
    }
    if (editor.selection.size > 1) root.append(element('p', editor.selection.size + ' parts selected.'));
    const all = joint ? S.jointParameters : S.partParameters;
    for (const [key, parameter] of Object.entries(all[item.type] || {})) {
      root.append(field(parameter.label, numeric(parameterValue(item, key, parameter), parameter, value => editor.edit(key, value, true))));
    }
    if (active.has(item.type)) root.append(...controlGroup(item, editor));
    if (joint) {
      const max = editor.loadLimit(item);
      const threshold = numeric(item.strength ?? '', { min: 1, max, step: 'any' }, (_clamped, raw) => editor.edit('strength', raw));
      threshold.placeholder = 'Auto';
      threshold.title = `Maximum adjustable load limit: ${Number(max.toFixed(2))} N.`;
      root.append(field('Load limit / N', threshold));
      root.append(button('Use material limit', () => editor.edit('strength', null), 'text-button'));
    }
    const actions = element('div', '', 'inspection-actions');
    if (!joint) actions.append(button('↺ Rotate', () => editor.rotate(Math.PI / 12, false)),
      button('↻ Rotate', () => editor.rotate(-Math.PI / 12, false)), button('Duplicate', editor.duplicate));
    actions.append(button('Remove', editor.remove));
    root.append(actions);
  };
})(globalThis.SCRAPLINE);
