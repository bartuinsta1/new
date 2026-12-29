// Writes public/LICENSES.txt: the full license texts of everything shipped
// with the game (fonts and runtime libraries). Run after changing dependencies:
//   node scripts/licenses.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const parts = [
  ['Grenze (font) — SIL Open Font License 1.1', 'node_modules/@fontsource/grenze/LICENSE'],
  ['Vollkorn (font, Cyrillic) — SIL Open Font License 1.1', 'node_modules/@fontsource/vollkorn/LICENSE'],
  ['three.js — MIT License', 'node_modules/three/LICENSE'],
  ['postprocessing — Zlib License', 'node_modules/postprocessing/LICENSE.md'],
  ['Rapier (@dimforge/rapier3d-compat) — Apache License 2.0', 'node_modules/@dimforge/rapier3d-compat/LICENSE'],
];
let out = 'REELKEEP — THIRD-PARTY LICENSES\n\nThe game ships with the following open-source software and fonts.\n';
for (const [title, file] of parts) {
  out += `\n\n${'='.repeat(78)}\n${title}\n${'='.repeat(78)}\n\n${readFileSync(file, 'utf8').trim()}\n`;
}
out += `\n\n${'='.repeat(78)}\nDesktop build only: Electron (MIT License, © Electron contributors) and\nsteamworks.js (MIT License, © ceifa). Their license files are included in the\ndesktop package folders.\n`;
writeFileSync('public/LICENSES.txt', out);
console.log('public/LICENSES.txt', out.length, 'bytes');
