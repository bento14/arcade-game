// Ember Harvest — the make.fun entrypoint (Node 22, standard library only).
//
// The grader wants a staged copy of the entry plus a dossier describing
// it. This script does the staging: it copies game/ and the pre-rendered
// screenshots/ into the output directory, then asks the vendored make.fun
// library to assemble dossier.json from whatever landed there. Inside the
// grader's container the output lives at /output; on a dev machine,
// MAKEFUN_OUTPUT_DIR points at a local stand-in instead:
//
//   mkdir -p out; MAKEFUN_OUTPUT_DIR=out node main.ts

import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The folder holding this file, and the folder the staged entry goes to.
const entryRoot = import.meta.dirname;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own budgets, exactly as the kit states them. The text
// budget shapes how many dossier bytes the scorer accepts; the rest
// reject an entry the scorer would reject outright: no more than four
// screenshots, none bigger than 256 KiB; no more than 993 files under
// game/, totalling no more than 48 MiB; no game/ path longer than a
// thousand bytes.
const TEXT_BUDGET_BYTES = 163840;
const MAX_SCREENSHOTS = 4;
const MAX_SHOT_BYTES = 262144;
const MAX_GAME_FILES = 993;
const MAX_GAME_BYTES = 50331648;
const MAX_GAME_PATH_BYTES = 1000;

function scorerCaps(): DossierCaps {
  return {
    text_max_bytes: TEXT_BUDGET_BYTES,
    screenshots: { max: MAX_SCREENSHOTS, max_bytes: MAX_SHOT_BYTES },
    game_max_files: MAX_GAME_FILES,
    game_max_bytes: MAX_GAME_BYTES,
    game_path_max_bytes: MAX_GAME_PATH_BYTES,
  };
}

// Copy one directory tree into the output folder, creating the target
// first so the copy always has somewhere to land.
function stageTree(sourceDir: string, targetDir: string): void {
  fs.mkdirSync(targetDir, { recursive: true });
  fs.cpSync(sourceDir, targetDir, { recursive: true });
}

// Lay out the entry: the game itself, then the screenshots if this
// checkout has any (the screenshots folder is always created, even
// when there is nothing to put in it yet).
function stageEntry(): void {
  fs.mkdirSync(outputDir, { recursive: true });
  stageTree(path.join(entryRoot, 'game'), path.join(outputDir, 'game'));
  const shotsOut = path.join(outputDir, 'screenshots');
  fs.mkdirSync(shotsOut, { recursive: true });
  const shotsIn = path.join(entryRoot, 'screenshots');
  if (fs.existsSync(shotsIn)) {
    fs.cpSync(shotsIn, shotsOut, { recursive: true });
  }
}

// Build the dossier from the staged files and write it next to them.
// A DossierError means the entry itself is invalid, so report it and
// fail the run; any other error is a real bug and should crash loudly.
function writeDossier(): void {
  const dossierPath = path.join(outputDir, 'dossier.json');
  try {
    const dossier = buildDossier(outputDir, scorerCaps());
    fs.writeFileSync(dossierPath, dossier);
    console.log(`Ember Harvest: dossier written to ${dossierPath}`);
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`main.ts: could not write a dossier: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

stageEntry();
writeDossier();
