/**
 * SCRAPLINE — ES module wrapper for the procedural SCRAPLINE vector logo.
 * Single source of truth lives in ./classic.js so offline and hosted modes stay identical.
 */

import './classic.js';

export const { LOGO_BOUNDS, drawLogo, drawStampBadge } = globalThis.SCRAPLINE.art;
