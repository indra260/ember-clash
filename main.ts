// Ember Clash — main.ts
// The entrypoint: it hands the game in. It copies game/ and screenshots/
// from this repository into the output directory and writes dossier.json
// with buildDossier from the kit's library, exactly as the kit requires.
// It runs on Node 22 with the standard library only, no network, no build
// step, and it writes the same bytes on every run.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
if (!existsSync(gameDir)) throw new Error('main.ts: game/ is missing from the repository');
if (!existsSync(shotsDir)) throw new Error('main.ts: screenshots/ is missing from the repository');

mkdirSync(outDir, { recursive: true });
mkdirSync(join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });

// Copy the game in, file by file, so nothing extra rides along.
cpSync(gameDir, join(outDir, 'game'), { recursive: true });

// Copy the screenshots in, in name order, so the cover stays first.
const shots = readdirSync(shotsDir)
  .filter((name) => !name.startsWith('.'))
  .sort();
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`main.ts: screenshots/ must hold 3 or 4 images, found ${shots.length}`);
}
for (const name of shots) {
  cpSync(join(shotsDir, name), join(outDir, 'screenshots', name));
}

// The dossier is the library's own writing from what was just copied, so the
// gate reads the same bytes the scorer rebuilds.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Ember Clash: wrote ${shots.length} screenshots and dossier.json (${dossier.length} bytes) to ${outDir}`);
