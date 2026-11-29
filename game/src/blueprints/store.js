(function (S) {
  'use strict';

  const key = 'scrapline.blueprints.v1';
  let entries;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(saved)) throw new Error('Invalid blueprint library');
    entries = saved.flatMap(item => {
      try { return [S.validateBlueprint(item)]; }
      catch { return []; }
    });
  } catch {
    entries = [];
  }

  function commit(next) {
    entries = next;
    try { localStorage.setItem(key, JSON.stringify(entries)); return true; }
    catch { return false; }
  }

  S.blueprints = {
    list: () => S.copy(entries),
    save(design, name) {
      const partIds = new Set(design.parts.map(part => part.id));
      const designJoints = design.joints.filter(joint => partIds.has(joint.a) && (partIds.has(joint.b) || joint.b === 'ground'));
      const blueprint = S.validateBlueprint({ ...design, name, joints: designJoints });
      return commit([blueprint, ...entries.filter(item => item.name !== blueprint.name)].slice(0, 24));
    },
    remove(name) { return commit(entries.filter(item => item.name !== name)); },
    async import(file) {
      if (file.size > 500000) throw new Error('Blueprint exceeds the 500 KB limit.');
      const text = await file.text();
      let source;
      try { source = JSON.parse(text); }
      catch { throw new Error('Invalid JSON. Choose a blueprint exported by SCRAPLINE or correct the file syntax.'); }
      const design = S.validateBlueprint(source, { strict: true });
      return { design, persisted: S.blueprints.save(design, design.name) };
    },
    export(design) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(design, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = (design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'scrapline-rig') + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  };
})(globalThis.SCRAPLINE);
