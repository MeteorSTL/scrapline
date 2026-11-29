# SCRAPLINE — Art Direction & Integration Guide

**Owner:** Gemini (Art & Creative)  
**Scope:** `game/src/art/classic.js`, `game/src/art/palette.js`, `game/src/art/backdrop.js`, `game/src/art/logo.js`, `game/src/art/mission-cards.js`, `game/styles/theme.css`, `docs/ART.md`

### Loading Entry Points (Single Source of Truth)
- **Classic script (`file://` and `http://` offline-safe):** Include `<script defer src="src/art/classic.js"></script>` before `src/render/renderer.js`, `src/ui/menu.js`, and `src/main.js`. It registers all art exports synchronously onto `globalThis.SCRAPLINE.art` (`PALETTE`, `getStressColor`, `getThemePalette`, `THEME_IDS`, `drawBackdrop`, `LOGO_BOUNDS`, `drawLogo`, `drawStampBadge`, `MISSION_CARD_IDS`, `drawMissionCard`).
- **ES modules (`http://` / Node tooling):** `palette.js`, `backdrop.js`, `logo.js`, and `mission-cards.js` re-export directly from `./classic.js` with zero duplicated code.

---

## 1. Visual Identity

- **Theme:** Wasteland Industrial × Vintage Engineering Console × Mechanical Blueprint.
- **Core Rule (Figure–Ground Separation):**  
  Backdrops use desaturated atmospheric perspective and soft horizon haze so they never compete with playable terrain or player-built machinery. Foreground parts and joints must always carry stronger contrast, crisp dark outlines (`1.5–2px`), and readable mechanical details (rivets, tire treads, motor fins, hazard stripes).
- **Offline Guarantee:** 100% procedural Canvas 2D and pure CSS. Zero external images, zero remote fonts, zero network requests.

---

## 2. Master Color Palette (`game/src/art/palette.js`)

Import `PALETTE`, `getStressColor(load)`, and `getThemePalette(themeId)` from `../art/palette.js`.

| Pillar | Tokens | Usage |
|---|---|---|
| **Graphite Console** | `bgDeep #111518`, `bgPanel #191f24`, `bgElevated #232b32`, `border #34404a` | HUD frames, sidebars, recessed readouts |
| **Oxidized Metal** | `steelLight #85929c`, `steelMid #5a6670`, `rustMid #964a28`, `copper #c4814b` | Steel beams, plates, motors, rivets |
| **Wasteland Dust** | `sandLight #cfb084`, `sandMid #a07d56`, `rockTop #786d61`, `rockMid #463f38` | Terrain surfaces, desert/canyon earth |
| **Industrial Amber** | `amberBright #f7ca48`, `amber #e5a324`, `hazardYellow #e8b32a` | Primary action buttons, hazard stripes, brand accent |
| **Industrial Teal** | `tealBright #58ebd0`, `teal #3fd0b4`, `blueprintLine` | Blueprint grid, active telemetry, build zones |

### STRESS VISION Scale (Matches `docs/CONTRACT.md` §4)
Use `getStressColor(load)`:
- `< 0.50`: `#3fd0b4` (Safe / Stable)
- `0.50 – 0.74`: `#f2c14e` (Noticeable Load)
- `0.75 – 0.89`: `#f08a3c` (Near Limit)
- `>= 0.90`: `#e5483b` (Imminent Failure)

---

## 3. Parallax Backdrops (`game/src/art/backdrop.js`)

```js
import { drawBackdrop } from '../art/backdrop.js';

// Call first in renderer.js before drawing world grid, terrain, and parts
drawBackdrop(ctx, view, mission.theme, elapsedSec);
```

Supported `themeId` values (`THEME_IDS`):
1. `proving_ground` — Slate dawn sky, gantry trusses, radar domes, subtle telemetry horizon rule (ideal for *FIRST SHIFT* and flat sandbox).
2. `desert` — Warm ochre dust sky, layered dunes, slow-turning broken wind turbines, nodding oil pumpjacks.
3. `canyon` — Dusk terracotta sky, stepped flat-top mesas, severed suspension bridge towers (ideal for *CANYON TRANSIT* and *THE LAST BRIDGE*).
4. `industrial` — Smoked slate & rust sky, hyperbolic cooling towers with subtle vapor plumes, shipyard gantry cranes with slow red aviation beacons.
5. `ruins` — Ash-ochre overcast sky, tilted ruined high-rise frames, broken overpass piers, leaning radio masts (ideal for *DEMOLITION ORDER* and *HIGH RISE RECOVERY*).

> **Safety Note:** `drawBackdrop` always wraps itself in `ctx.save()` / `ctx.restore()`, handles missing `view` fields gracefully, and draws purely non-interactive background layers.

---

## 4. Brand Logo & Stamp (`game/src/art/logo.js`)

```js
import { drawLogo, drawStampBadge, LOGO_BOUNDS } from '../art/logo.js';

// Main menu header (centered at width / 2, y = 110)
drawLogo(ctx, canvas.width / 2, 110, 1.0, timeSec);

// Compact variant for results / watermark
drawLogo(ctx, canvas.width / 2, 72, 0.65, timeSec);

// Optional results stamp
drawStampBadge(ctx, x, y, 'CERTIFIED', PALETTE.teal, 1.0);
```

- Uses custom geometric vector stencil paths for **SCRAPLINE** (consistent across all OS/browsers without font dependencies) plus dual meshed gears rotating proportionally with `timeSec`.
- Nominal bounds at `scale = 1`: `540 × 148 px` (`LOGO_BOUNDS`).

---

## 4.1 Mission Thumbnail Cards (`game/src/art/mission-cards.js`)

```js
import { drawMissionCard, MISSION_CARD_IDS } from '../art/mission-cards.js';

// Render a 220x104 contract preview into a mission card canvas
drawMissionCard(ctx, mission.id, canvas.width, canvas.height, timeSec);
```

Supported mission IDs:
1. `first_shift` — Proving ground flat yard, field cart with rear motor mount highlight, east loading bay.
2. `canyon_transit` — Dual terracotta cliffs over deep chasm, ghost blueprint bridge span & pier anchors.
3. `demolition_order` — Ruins pump house with pulsing critical stress joint markers and wrecking pendulum arc.
4. `high_rise_recovery` — Industrial 5.4 m upper deck crate with curved descent crane trajectory to ground bay.
5. `last_bridge` (also accepts `the_last_bridge`) — Deep canyon truss bridge shaded with live STRESS VISION load gradient and crossing inspection cart.
6. `salvage_run` — Rolling desert wash terrain, dual marked salvage crates, and overland dotted route to east depot.

---

## 5. Procedural Part & Terrain Styling Guide (For Codex)

To keep `draw-parts.js` and `draw-terrain.js` visually unified with backdrops and UI:
- **Beams (`beam`):** Fill `PALETTE.parts.beamFill`, dark outline `PALETTE.parts.beamStroke`, inner metallic highlight along top edge, rivet dots every `0.5m` along the centerline.
- **Plates (`plate`):** Oxidized steel `PALETTE.parts.plateFill` with subtle diagonal cross-bracing lines and corner bolts.
- **Planks (`plank`):** Warm wood `PALETTE.parts.plankFill` with 2–3 thin grain lines in `PALETTE.parts.plankGrain` and nail heads near ends.
- **Wheels (`wheel`):** Dark rubber tire `PALETTE.parts.wheelTire`, notched tread blocks around circumference, amber metallic rim `PALETTE.parts.wheelRim`, and 4–5 spokes so rotation is unmistakable in screenshots!
- **Motors / Hinges / Joints:** Draw distinct silhouettes—motor housing with cooling fins and orange/amber coil accent; weld as square gusset + yellow bolt; hinge as teal concentric pin; spring as crisp zigzag coil; piston as cylinder + bright chrome rod.
- **Cargo Crates (`crate`):** Wooden/steel shipping crate (`crateFill` + `crateFrame`) with diagonal braces and a bold amber hazard badge so the mission objective pops immediately in screenshots.
- **Terrain (`draw-terrain.js`):** Fill body with `PALETTE.rockMid`→`PALETTE.rockDeep` gradient, draw a bright weathered crust strip (`PALETTE.rockTop`, `4–6px`) along top edges, and dark outline `PALETTE.rockOutline`.
- **Zones:** Use `buildZoneFill`/`buildZoneStroke` (dashed teal) and `goalZoneFill`/`goalZoneStroke` (amber chevrons/dashed border).

---

## 6. Console Stylesheet Reference (`game/styles/theme.css`)

Link `<link rel="stylesheet" href="styles/theme.css">` in `game/index.html`.

Key layout & component classes:
- **Shell:** `.app-shell`, `#game-canvas`, `.ui-overlay` (pointer-events pass-through on container, enabled on direct children)
- **Top HUD:** `.hud-topbar`, `.hud-brand`, `.hud-title`, `.hud-mission`, `.hud-stats`, `.hud-stat`, `.hud-mode-pill` (`.simulating`, `.paused`)
- **Side Panels:** `.panel`, `.panel-header`, `.panel-header-dot`, `.panel-body`, `.panel-left`, `.panel-right`, `.panel-collapsed`, `.panel-toggle`
- **Bottom Toolbar:** `.hud-toolbar`, `.tool-group`, `.tool-separator`, `.part-btn` (`.active`, `.part-cost`), `.sim-controls`, `.speed-group`
- **Buttons & Keys:** `.btn`, `.btn-primary` / `.btn-simulate`, `.btn-accent`, `.btn-danger`, `.btn-ghost`, `.btn-active`, `.btn-sm`, `.btn-lg`, `.kbd`, `.key-hint`
- **Inspector & Stress:** `.prop-section`, `.prop-row`, `.prop-label`, `.prop-value`, `.range-input`, `.text-input`, `.select-input`, `.group-selector`, `.group-chip.active`, `.stress-bar`, `.stress-fill`, `.stress-safe` / `.stress-warn` / `.stress-high` / `.stress-crit`, `.stress-legend`
- **Menus & Modals:** `.menu-overlay`, `.menu-card`, `.menu-actions`, `.mission-grid`, `.mission-card`, `.star-rating`, `.star-filled`, `.star-empty`, `.modal-backdrop`, `.modal-panel`, `.result-banner` (`.result-pass`, `.result-fail`), `.diag-list`, `.diag-row`, `.modal-footer`, `.hint-banner`, `.toast`
- **Textures:** `.hazard-strip`, `.blueprint-grid-bg`

---

## 7. Screenshot Quality Checklist

Before capturing competition screenshots:
1. Ensure the player's machine stands out cleanly against the horizon haze.
2. Verify wheels, joints, and STRESS VISION colors remain crisp at `1280×720`.
3. Confirm side panels do not cover active machinery or mission drop zones.
4. Confirm main menu logo is centered cleanly above menu controls without clipping.
