// main.ts — EMBERROOT R2 hand-in program.
//
// Copies the game and its screenshots into the output directory and writes
// dossier.json with the kit's buildDossier, so the grader sees exactly what
// was built here. Run: MAKEFUN_OUTPUT_DIR=out node main.ts
// (default output directory is /output).
//
// Authored fresh in this session for the best-gardening-game-20261201-2200
// rebuild: 12 crops, 24 beds, 7 contracts, 4 seasons, 3-day forecast.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

// The bounty caps from the kit rules (RULES.txt / competition.yaml):
// dossier text 160 KiB, 3-4 screenshots of at most 256 KiB each,
// game/ at most 993 entries and 48 MiB, paths at most 1000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const ROOT = resolve(import.meta.dirname);
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function fail(message: string): never {
  throw new Error(`main.ts: ${message}`);
}

const gameDir = join(ROOT, 'game');
if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
  fail('no game/ directory next to main.ts');
}
const shotsDir = join(ROOT, 'screenshots');
if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
  fail('no screenshots/ directory next to main.ts');
}
const shots = readdirSync(shotsDir)
  .filter((name) => /\.(png|jpe?g)$/i.test(name))
  .sort();
if (shots.length < 3 || shots.length > 4) {
  fail(`screenshots/ holds ${shots.length} images, need 3 or 4`);
}

// Fresh output directory: remove any stale files first.
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
cpSync(gameDir, join(OUT, 'game'), { recursive: true });
mkdirSync(join(OUT, 'screenshots'), { recursive: true });
for (const name of shots) {
  cpSync(join(shotsDir, name), join(OUT, 'screenshots', name));
}

// The dossier must be byte-identical to what buildDossier writes.
const dossier = buildDossier(OUT, CAPS);
writeFileSync(join(OUT, 'dossier.json'), dossier);
console.log(`main.ts: wrote ${OUT} (game/ + ${shots.length} screenshots + dossier.json, ${dossier.length} bytes)`);
