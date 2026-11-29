// SCRAPLINE — Wasteland Engineering Bureau: make.fun hand-in program (Node 22, standard library only).
// Copies the static game (game/) and its screenshots (screenshots/) to the output directory and writes
// dossier.json with the kit's unchanged buildDossier. Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: more than 4 screenshots, a screenshot over 256 KiB, more than 993 game entries,
// over 48 MiB of game files or a game path over 1000 bytes is refused.
const SCRAPLINE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDeliverables(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shots = join(repoDir, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
}

function writeDossier(): void {
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, SCRAPLINE_CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

copyDeliverables();
writeDossier();
