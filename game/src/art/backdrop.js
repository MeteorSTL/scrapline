/**
 * SCRAPLINE — ES module wrapper for the five-theme parallax backdrop renderer.
 * Single source of truth lives in ./classic.js so offline and hosted modes stay identical.
 */

import './classic.js';

export const { THEME_IDS, drawBackdrop } = globalThis.SCRAPLINE.art;
