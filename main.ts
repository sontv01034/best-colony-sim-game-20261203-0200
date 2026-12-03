// Mossvale — the hand-in program for make.fun.
// It copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts, exactly as the bounty requires.
//
// Runs on Node 22 with the standard library only, no network, no install.
// It runs twice in the grader and both runs must write the same bytes, so
// everything here is deterministic: files are copied in sorted order and
// the dossier is rebuilt from the copied files, never from timestamps.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function clearContents(dir) {
  // Clear only the directory's contents, never the directory itself:
  // the grader runs as a user that does not own /output, so removing
  // the directory would fail with EPERM.
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function copyTree(src, dest) {
  mkdirSync(dest, { recursive: true });
  const names = readdirSync(src, { withFileTypes: true })
    .map((entry) => entry.name)
    .sort();
  for (const name of names) {
    cpSync(join(src, name), join(dest, name), { recursive: true });
  }
}

clearContents(outDir);
copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
}

// The gate requires game/index.html to exist; fail loudly here rather
// than writing a dossier for a broken hand-in.
if (!existsSync(join(outDir, 'game', 'index.html'))) {
  throw new Error('game/index.html missing after copy — refusing to write a dossier');
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('Mossvale dossier written to ' + join(outDir, 'dossier.json'));
console.log('Dossier bytes: ' + dossier.length);
