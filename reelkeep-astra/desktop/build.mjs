// Builds the desktop packages Steam uploads.
//   node build.mjs full|demo [win] [linux] [mac]     (default: full, win linux)
// → desktop/dist/<full|demo>/{win-unpacked,linux-unpacked,mac*}
// macOS packages can only be made on a Mac (electron-builder's own limit).
import { execSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const [edition = 'full', ...rest] = process.argv.slice(2);
if (!['full', 'demo'].includes(edition)) throw new Error('usage: node build.mjs full|demo [win] [linux] [mac]');
const targets = rest.length ? rest : ['win', 'linux'];
const demo = edition === 'demo';
const env = { ...process.env, ...(demo ? { VITE_DEMO: '1' } : {}) };
const sh = (cmd, cwd = '.') => execSync(cmd, { cwd, env, stdio: 'inherit' });

const id = readFileSync(demo ? 'steam_appid_demo.txt' : 'steam_appid.txt', 'utf8').trim();
if (id === '480') console.warn('! App ID is still 480 (Valve test app): put the real one in steam_appid*.txt before uploading');

sh(`npx tsc --noEmit && npx vite build --outDir desktop/app-${edition} --emptyOutDir`, '..');
rmSync('app', { recursive: true, force: true });
cpSync(`app-${edition}`, 'app', { recursive: true });
rmSync(`app-${edition}`, { recursive: true, force: true });
const name = demo ? 'Reelkeep Demo' : 'Reelkeep';
// the "build" block of package.json, with this edition's names
const base = JSON.parse(readFileSync('package.json', 'utf8')).build;
const config = {
  ...base, productName: name, appId: `com.reelkeep.${demo ? 'demo' : 'game'}`,
  directories: { output: `dist/${edition}` },
  extraMetadata: { name: demo ? 'reelkeep-demo' : 'reelkeep' },
  linux: { ...base.linux, executableName: demo ? 'reelkeep-demo' : 'reelkeep' },
  extraFiles: [{ from: demo ? 'steam_appid_demo.txt' : 'steam_appid.txt', to: 'steam_appid.txt' }],
};
writeFileSync('.builder.json', JSON.stringify(config));
try { sh(`npx electron-builder --dir --config .builder.json ${targets.map((t) => `--${t}`).join(' ')}`); } finally { rmSync('.builder.json', { force: true }); }
