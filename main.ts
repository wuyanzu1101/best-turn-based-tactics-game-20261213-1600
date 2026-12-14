// Emberfall Tactics — entry hand-in (Node 22, standard library only).
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser, or run `node serve.ts` and visit http://localhost:8080).
// This program copies game/ and screenshots/ into the output directory and
// writes dossier.json there with the vendored make.fun library, so the
// judge sees the same summary the gate rebuilds. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: four screenshots of at most 256 KiB each, a game tree of
// at most 993 entries / 48 MiB, and dossier text trimmed to 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, caps);
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('Emberfall Tactics handed in: game/, screenshots/ and dossier.json (' + dossier.length + ' bytes) are in ' + outDir);
