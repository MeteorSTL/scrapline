/**
 * SCRAPLINE — ES module wrapper for the six mission thumbnail cards.
 * Single source of truth lives in ./classic.js so offline and hosted modes stay identical.
 */

import './classic.js';

export const { MISSION_CARD_IDS, drawMissionCard } = globalThis.SCRAPLINE.art;
