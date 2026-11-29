/**
 * SCRAPLINE — ES module wrapper for the master palette.
 * Single source of truth lives in ./classic.js so offline and hosted modes stay identical.
 */

import './classic.js';

export const { PALETTE, getStressColor, getThemePalette } = globalThis.SCRAPLINE.art;
