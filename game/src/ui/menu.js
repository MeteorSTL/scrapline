(function (S) {
  'use strict';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, action, className) {
    const node = element('button', label, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  const byId = id => document.getElementById(id);
  const keys = [
    ['Mouse / Shift', 'Select, drag, or add a part to the selection'],
    ['Wheel / middle-drag', 'Zoom and pan around the yard'],
    ['1–9 / 0', 'Select a part tool or return to the pointer'],
    ['Z / X', 'Rotate the selected part or the placement preview'],
    ['Alt (hold)', 'Temporarily bypass endpoint and grid snapping'],
    ['Ctrl+Z / Ctrl+Y', 'Undo or redo a build edit'],
    ['Ctrl+D / Delete', 'Duplicate or remove selected parts and joints'],
    ['Shift+Delete', 'Clear your rig in build mode. Undo restores it.'],
    ['Tab / Space', 'Start the simulation or pause and resume it'],
    ['A / D', 'Drive the main power group'],
    ['W / S', 'Operate the extension group'],
    ['Q / E', 'Operate the auxiliary group'],
    ['F / G', 'Toggle Stress Vision or grid snapping'],
    ['R / H', 'Return to build or fit the machinery'],
    ['Shift+H', 'Fit the entire work site'],
  ];

  S.dom = { byId, element, button };
  S.createMenu = function ({ levels, sandboxes, load, openModal, onLibraryLoad, game, prefs, persistPrefs }) {
    const menu = byId('menu-dialog');
    const utility = byId('utility-dialog');
    const content = byId('utility-content');
    const cards = [];
    const previewWidth = 288;
    const previewHeight = 112;

    function openUtility(title, view) {
      byId('utility-title').textContent = title;
      content.replaceChildren();
      view();
      if (!utility.open) {
        menu.close();
        openModal(utility);
      }
    }

    function help(page = 'controls') {
      openUtility('Field manual', () => {
        const tabs = element('div', '', 'manual-tabs');
        const body = element('div', '', 'manual-page');
        const renderPage = active => {
          body.replaceChildren();
          for (const btn of tabs.children) btn.setAttribute('aria-pressed', String(btn.dataset.page === active));
          if (active === 'guide' && S.fieldGuide) {
            const { parts, joints } = S.fieldGuide.listAll();
            for (const [heading, items] of [['Structural & Active Parts (9)', parts], ['Mechanical Joints (6)', joints]]) {
              body.append(element('h3', heading, 'guide-heading'));
              const list = element('div', '', 'guide-list');
              for (const entry of items) {
                const card = element('div', '', 'guide-item');
                const top = element('div', '', 'guide-item-head');
                top.append(element('strong', entry.label), element('span', entry.keys, 'guide-meta'));
                card.append(top, element('p', entry.detail));
                list.append(card);
              }
              body.append(list);
            }
            return;
          }
          const list = element('dl', '', 'manual');
          for (const [key, action] of keys) list.append(element('dt', key), element('dd', action));
          body.append(list);
        };
        for (const [id, label] of [['controls', 'Controls'], ['guide', 'Parts & Joints']]) {
          const tabBtn = button(label, () => renderPage(id));
          tabBtn.dataset.page = id;
          tabs.append(tabBtn);
        }
        content.append(tabs, body);
        renderPage(page === 'guide' ? 'guide' : 'controls');
      });
    }

    function settings() {
      openUtility('Settings', () => {
        const mute = element('input');
        mute.type = 'checkbox';
        mute.checked = prefs.muted;
        mute.addEventListener('change', () => { prefs.muted = mute.checked; persistPrefs(); });
        const volume = element('input');
        volume.type = 'range';
        volume.min = '0';
        volume.max = '1';
        volume.step = '0.05';
        volume.value = prefs.volume;
        volume.addEventListener('input', () => { prefs.volume = Number(volume.value); persistPrefs(); });
        const musicToggle = element('input');
        musicToggle.type = 'checkbox';
        musicToggle.checked = prefs.musicEnabled !== false;
        musicToggle.addEventListener('change', () => { prefs.musicEnabled = musicToggle.checked; persistPrefs(); });
        const musicVolume = element('input');
        musicVolume.type = 'range';
        musicVolume.min = '0';
        musicVolume.max = '1';
        musicVolume.step = '0.05';
        musicVolume.value = Number.isFinite(prefs.musicVolume) ? prefs.musicVolume : 0.35;
        musicVolume.addEventListener('input', () => { prefs.musicVolume = Number(musicVolume.value); persistPrefs(); });
        for (const [label, input] of [
          ['Mute sound', mute], ['Sound volume', volume],
          ['Music', musicToggle], ['Music volume', musicVolume],
        ]) {
          const row = element('label', '', 'settings-row');
          row.append(element('span', label), input);
          content.append(row);
        }
      });
    }

    function confirmClearRig(clear) {
      openUtility('Clear rig?', () => {
        const actions = element('div', '', 'dialog-actions');
        const cancel = button('Cancel', () => utility.close());
        cancel.autofocus = true;
        actions.append(cancel, button('Clear rig', () => { utility.close(); clear(); }, 'primary-button'));
        content.append(element('p', 'Remove your parts and joints? Supplied equipment and terrain stay in place. Undo restores your rig.'), actions);
      });
    }

    function library(message = '') {
      openUtility('Blueprint library', () => {
        const form = element('form', '', 'dialog-form');
        const name = element('input');
        name.maxLength = 60;
        name.placeholder = 'Rig name';
        name.required = true;
        name.setAttribute('aria-label', 'Rig name');
        const submit = element('button', 'Save current rig');
        submit.disabled = !game.editor.design.parts.length && !game.editor.design.terrain?.length;
        form.append(name, submit);
        form.addEventListener('submit', event => {
          event.preventDefault();
          try {
            const persisted = S.blueprints.save(game.editor.design, name.value);
            library(persisted ? 'Blueprint saved on this device.' : 'Blueprint held for this session. Export it to keep a copy.');
          } catch (error) { library(error.message); }
        });
        const file = element('input');
        file.type = 'file';
        file.accept = '.json,application/json';
        file.hidden = true;
        file.addEventListener('change', async () => {
          if (!file.files[0]) return;
          try {
            const imported = await S.blueprints.import(file.files[0]);
            library(imported.persisted ? 'Blueprint imported.' : 'Blueprint imported for this session.');
          } catch (error) { library(error.message); }
        });
        const items = element('ul', '', 'library-list');
        for (const entry of S.blueprints.list()) {
          const row = element('li');
          const actions = element('div');
          actions.append(button('Load', () => {
            utility.close();
            onLibraryLoad(entry);
          }), button('Export', () => S.blueprints.export(entry)), button('Delete', () => {
            const persisted = S.blueprints.remove(entry.name);
            library(persisted ? 'Blueprint removed.' : 'Blueprint removed for this session.');
          }));
          row.append(element('span', entry.name), actions);
          items.append(row);
        }
        const info = element('p', message || 'Blueprints load in the free sandbox.');
        info.setAttribute('role', 'status');
        content.append(form, button('Import JSON', () => file.click()), file, info, items);
      });
    }

    function addMission(container, mission, illustrated = false) {
      const entry = button('', () => {
        menu.close();
        load(mission);
      }, 'contract-button');
      const description = element('span');
      description.append(element('span', mission.name, 'contract-name'), element('small', mission.subtitle));
      if (illustrated) {
        entry.classList.add('contract-card');
        const preview = element('canvas', '', 'contract-preview');
        preview.width = previewWidth;
        preview.height = previewHeight;
        preview.setAttribute('aria-hidden', 'true');
        cards.push({ mission, preview });
        entry.append(preview);
      }
      entry.append(description);
      container.append(entry);
    }

    function refreshArt() {
      const art = S.art;
      if (art?.drawLogo && art.LOGO_BOUNDS) {
        const logo = byId('dispatch-art');
        const context = logo.getContext('2d');
        if (context) {
          logo.width = art.LOGO_BOUNDS.width + 24;
          logo.height = art.LOGO_BOUNDS.height + 24;
          art.drawLogo(context, logo.width / 2, logo.height / 2, 1, 0);
          logo.hidden = false;
          byId('dispatch-title').classList.add('sr-only');
          menu.classList.add('has-brand-plate');
        }
      }
      for (const { mission, preview } of cards) {
        const context = preview.getContext('2d', { alpha: false });
        if (!context) continue;
        if (art?.drawMissionCard) {
          const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
          preview.width = Math.round(previewWidth * ratio);
          preview.height = Math.round(previewHeight * ratio);
          context.setTransform(preview.width / previewWidth, 0, 0, preview.height / previewHeight, 0, 0);
          art.drawMissionCard(context, mission.id, previewWidth, previewHeight, 0);
        } else {
          const camera = S.createCamera();
          const { view } = camera;
          view.width = previewWidth;
          view.height = previewHeight;
          camera.fit(mission);
          if (mission.camera) view.zoom = Math.min(view.zoom, previewWidth / mission.camera.w);
          const renderer = S.createRenderer(preview);
          try {
            renderer.draw({ view, mission: { ...mission, markers: [] }, design: mission.starter, mode: 'paused', grid: false });
          } finally {
            renderer.destroy();
          }
        }
      }
    }

    for (const mission of levels) addMission(byId('contract-list'), mission, true);
    for (const mission of sandboxes) addMission(byId('sandbox-list'), mission);
    refreshArt();
    const show = () => openModal(menu);
    for (const [id, action] of [
      ['dispatch', show], ['library', () => library()], ['menu-library', () => library()],
      ['settings', settings], ['menu-settings', settings], ['help', help], ['menu-help', help],
      ['close-menu', () => menu.close()], ['close-utility', () => utility.close()],
    ]) byId(id).addEventListener('click', action);
    return { show, confirmClearRig };
  };
})(globalThis.SCRAPLINE);
