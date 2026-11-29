(function (S) {
  'use strict';

  S.partTools = [
    ['beam', 'Beam', 'beam', '1'], ['plate', 'Plate', 'plate', '2'],
    ['wheel', 'Wheel', 'wheel', '3'], ['plank', 'Plank', 'plank', '4'],
    ['weight', 'Weight', 'weight', '5'], ['crate', 'Crate', 'crate', '6'],
    ['thruster', 'Thruster', 'thruster', '7'], ['balloon', 'Lift bag', 'balloon', '8'],
    ['charge', 'Impulse cell', 'charge', '9'],
  ];

  S.jointTools = [
    ['weld', 'Weld', 'weld'], ['hinge', 'Hinge', 'hinge'], ['motor', 'Motor', 'motor'],
    ['spring', 'Spring', 'spring'], ['rope', 'Rope', 'rope'], ['piston', 'Piston', 'piston'],
  ];

  S.toolHelp = {
    select: 'Click to select · drag to move · Shift adds to selection',
    part: 'Click inside the work area to place · Z / X rotate',
    joint: 'Pick the first part, then a different part or terrain anchor',
  };
})(globalThis.SCRAPLINE);
