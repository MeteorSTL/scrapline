/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * English Field Guide for all 9 structural/active parts and 6 mechanical joints.
 *
 * Supplies detailed 2-3 sentence descriptions (purpose, attachment method,
 * control keys, and physical behavior) for:
 * - Bottom-left build status bar (#tool-guide via hud.js)
 * - Tool button hover tooltips (hud.js)
 * - Part/joint inspector description header (panels.js)
 * - Manual "Parts & Joints" reference page (menu.js)
 */

(function registerFieldGuide(root) {
  'use strict';

  const S = root.SCRAPLINE = root.SCRAPLINE || {};

  const parts = Object.freeze({
    beam: Object.freeze({
      id: 'beam',
      label: 'Steel beam',
      keys: 'Z / X rotate · Alt disables end-snap',
      summary: 'Heavy high-strength steel girder for chassis, trusses, and bridge decks.',
      detail: 'Heavy structural steel girder for vehicle frames, bridge spans, and load-bearing trusses. Attach other parts with Welds, Hinges, or Motors, and press Z/X to rotate. Ends snap to nearby beam ends and anchors (hold Alt to place freely).',
    }),
    plate: Object.freeze({
      id: 'plate',
      label: 'Metal plate',
      keys: 'Z / X rotate · Alt disables end-snap',
      summary: 'Wide armored steel deck for cargo beds, ramps, shields, and chutes.',
      detail: 'Wide steel deck ideal for cargo beds, delivery chutes, ramps, and armored ram faces. Weld it across Steel beams or ground anchors for sturdy, balanced-friction platforms. Ends snap to nearby beam ends and anchors (hold Alt to place freely).',
    }),
    wheel: Object.freeze({
      id: 'wheel',
      label: 'Tread wheel',
      keys: 'Attach Motor (A/D) or Hinge · 1 axle/wheel',
      summary: 'High-grip rubber tire for rolling transport; mount to a frame via Motor or Hinge.',
      detail: 'High-friction rubber tire built for traction over ramps, bridges, and rough wasteland ground. Connect its hub to a beam or plate with a Motor (A/D drive) or free-rolling Hinge — each wheel takes one axle and cannot motor directly to another wheel. Larger radii clear bumps easily.',
    }),
    plank: Object.freeze({
      id: 'plank',
      label: 'Salvage plank',
      keys: 'Z / X rotate · Alt disables end-snap',
      summary: 'Lightweight, inexpensive timber beam with low joint strength.',
      detail: 'Lightweight salvage timber for cheap ramps, bracing, and budget-saving extensions. Very light and high-friction, though fragile under heavy loads or hard impacts. Ends snap to nearby beam ends and anchors (hold Alt to place freely).',
    }),
    weight: Object.freeze({
      id: 'weight',
      label: 'Counterweight',
      keys: 'Adjustable mass in Inspector',
      summary: 'Ultra-dense steel ballast for crane balance, low center of gravity, and rams.',
      detail: 'Ultra-dense steel ballast block for balancing cranes, anchoring tipsy vehicles, or powering demolition rams and pendulums. Weld it to the tail of a boom or tip of a swinging arm, then tune its mass in the Inspector. Extremely heavy and tough, adding strong momentum.',
    }),
    crate: Object.freeze({
      id: 'crate',
      label: 'Freight crate',
      keys: 'Passive cargo · Weld or carry loose',
      summary: 'Medium-weight wooden cargo box for haul tests and mission payloads.',
      detail: 'Standard timber freight box used as contract payloads or test ballast in the free sandbox. Carry it inside a walled bed, hang it from a Rope, or latch it directly with a Weld. Medium weight with moderate strength — severe slams can shear weak welds.',
    }),
    thruster: Object.freeze({
      id: 'thruster',
      label: 'Vector thruster',
      keys: 'Bidirectional A/D, W/S, or Q/E · Z/X aim',
      summary: 'Bidirectional rocket thruster controllable by key group; watch weld load at high thrust.',
      detail: 'Bidirectional propulsion unit that thrusts forward or in reverse along its nozzle axis using its control group (default A/D, configurable to W/S or Q/E). Weld it directly against a chassis or crate and rotate with Z/X to aim. High force delivers rapid acceleration, though excessive thrust can rip loose weak welds.',
    }),
    balloon: Object.freeze({
      id: 'balloon',
      label: 'Lift bag',
      keys: 'Passive lift · Ceiling 14–22 m',
      summary: 'Buoyant gas bag with a 14–22 m altitude ceiling for hover rigs and gentle drops.',
      detail: 'Buoyant lift bag that applies upward lift to lighten rigs, float cargo across chasms, or cushion drops. Lift tapers linearly above 14 m and reaches zero at 22 m, letting you build stable hovering sky-cranes without drifting off the map. Tether it with a Rope or Weld and tune Lift N in the Inspector.',
    }),
    charge: Object.freeze({
      id: 'charge',
      label: 'Impulse pack',
      keys: 'Q / E (either key) or Auto on deploy',
      summary: 'One-shot blast pack triggered by either group key (Q/E) or Auto on deploy.',
      detail: 'One-shot demolition pack that fires a radial blast against the nearest point of every part in range, turning charred black once spent. Press either key in its assigned group (default Q or E) to fire, or set Auto (on deploy) in the Inspector to detonate as soon as simulation starts. Ideal for shearing stubborn joints or launching payloads.',
    }),
  });

  const joints = Object.freeze({
    weld: Object.freeze({
      id: 'weld',
      label: 'Fixed weld',
      keys: 'Touch both parts (≤0.3 m) or ground',
      summary: 'Rigid lock for touching parts (within 0.3 m) or anchoring structures to terrain.',
      detail: 'Rigid structural weld that locks two touching parts together (within 0.3 m) or anchors structures to terrain. Click terrain inside the work area to anchor to the ground. High load capacity, though sustained overload (>100% Load Index for 0.15 s) will snap it.',
    }),
    hinge: Object.freeze({
      id: 'hinge',
      label: 'Hinge',
      keys: 'Touch both parts (≤0.3 m) or ground',
      summary: 'Free-spinning pivot pin for touching parts (within 0.3 m), wheels, and levers.',
      detail: 'Free-rotating pivot pin for touching parts (within 0.3 m), wheels, and swinging arms; placing a Motor on a player wheel Hinge upgrades it in place. Click terrain inside the work area to anchor to the ground. Handles steady radial loads reliably.',
    }),
    motor: Object.freeze({
      id: 'motor',
      label: 'Rotary motor',
      keys: 'Default A/D · Touch frame (≤0.3 m)',
      summary: 'Powered rotary drive for touching wheels/arms; pick wheel first, then chassis frame.',
      detail: 'Powered drive axle that turns a wheel or arm against its touching frame (within 0.3 m) using A/D by default, or W/S and Q/E in Inspector. Pick the wheel first, then the beam or plate it mounts on — wheels cannot motor to each other. Tune speed and torque so light rigs do not wheelie or snap.',
    }),
    spring: Object.freeze({
      id: 'spring',
      label: 'Suspension spring',
      keys: 'Span across gap · Pick anchor A → B',
      summary: 'Elastic coil with adjustable stiffness and damping; spans open gaps between anchors.',
      detail: 'Elastic suspension link that spans open gaps between two anchor points to absorb shocks and store energy. Click an anchor on the first part, then a second part or terrain inside the work area, and tune rest length, frequency, and damping in the Inspector. Ideal for off-road suspension and soft landings.',
    }),
    rope: Object.freeze({
      id: 'rope',
      label: 'Tow rope',
      keys: 'Span across gap · Pick anchor A → B',
      summary: 'Tension-only cable that spans gaps and goes slack when compressed.',
      detail: 'Flexible tension-only cable that spans open gaps, tightening at its maximum length and going slack when compressed. Connect two parts or terrain inside the work area for crane hoists, slung freight, or lift-bag tethers. Lower break threshold than steel joints — avoid sudden high-speed jerks.',
    }),
    piston: Object.freeze({
      id: 'piston',
      label: 'Hydraulic piston',
      keys: 'Default W/S · Pivoting ends · Holds length',
      summary: 'Powered telescoping cylinder with free-pivoting ends; pairs with Hinges for crane jibs.',
      detail: 'Powered telescoping actuator with free-pivoting ends that extends or retracts along the line between two anchors using W/S by default (configurable to A/D or Q/E), holding its length when released. Pair it with a Hinge on the same two parts to drive excavator booms, lifting arms, or pushing rams, and tune stroke, speed, and force in the Inspector.',
    }),
  });

  const tools = Object.freeze({
    select: Object.freeze({
      id: 'select',
      label: 'Select & move',
      keys: 'Click · Drag · Shift multi-select · Z/X rotate · Del remove · Shift+Del clear',
      summary: 'Select, reposition, group-rotate, batch-edit matching parts, delete items, or Shift+Delete to clear your rig.',
      detail: 'Select any part or joint to inspect its parameters, drag to reposition, or hold Shift to multi-select matching parts for batch edits. Press Z/X to rotate around the group center with joints attached, Ctrl+D to duplicate, and Delete to remove. Shift+Delete clears your rig.',
    }),
    terrain: Object.freeze({
      id: 'terrain',
      label: 'Terrain block',
      keys: 'Click in work area (Sandbox only)',
      summary: 'Place immovable static ground blocks inside the sandbox work area.',
      detail: 'Places a fixed static terrain block inside the sandbox work area to build custom ramps, obstacles, or anchor ledges. Terrain blocks support ground welds and can be selected individually with Select to delete.',
    }),
  });

  function getEntry(kind, type) {
    if (kind === 'part') return parts[type] || null;
    if (kind === 'joint') return joints[type] || null;
    if (kind === 'select') return tools.select;
    if (kind === 'terrain') return tools.terrain;
    return null;
  }

  function getToolGuide(tool) {
    if (!tool) return tools.select.detail;
    const entry = getEntry(tool.kind, tool.type);
    return entry ? entry.detail : tools.select.detail;
  }

  function getItemGuide(item, isJoint) {
    if (!item || !item.type) return '';
    const entry = isJoint ? joints[item.type] : parts[item.type];
    return entry ? entry.detail : '';
  }

  function getTooltip(kind, type, hotkey, buttonLabel) {
    const entry = getEntry(kind, type);
    if (!entry) return '';
    const title = buttonLabel || entry.label;
    const prefix = hotkey ? `${title} (${hotkey})` : title;
    return `${prefix} — ${entry.summary}`;
  }

  function listAll() {
    return {
      parts: Object.values(parts),
      joints: Object.values(joints),
    };
  }

  S.fieldGuide = Object.freeze({
    parts,
    joints,
    tools,
    getEntry,
    getToolGuide,
    getItemGuide,
    getTooltip,
    listAll,
  });
})(globalThis);
