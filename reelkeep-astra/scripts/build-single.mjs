// Packs the web build into ONE self-contained HTML file (script, styles and
// fonts inlined) for sharing the prototype as a single page.
// Usage: npm run build:single  →  dist-single/reelkeep.html
//        npm run build:demo    →  dist-single/reelkeep-demo.html (first act only)
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';

const dir = 'dist/assets';
const files = readdirSync(dir);
const read = (pre, ext) => readFileSync(join(dir, files.find((f) => f.startsWith(pre) && f.endsWith(ext))), 'utf8');
const js = read('index-', '.js');
let css = read('index-', '.css');
css = css.replace(/url\(([^)]+\.(woff2?))\)/g, (_m, url, ext) => {
  const data = readFileSync(join(dir, basename(url))).toString('base64');
  return `url(data:font/${ext};base64,${data})`;
});
if (js.includes('</script') || css.includes('</style')) throw new Error('cannot inline: closing tag inside asset');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${process.env.VITE_DEMO === '1' ? 'Reelkeep Demo' : 'Reelkeep Prototip'}</title>
<meta name="claude:search" content="Reelkeep: a medieval slot-machine, auto-battler and castle-defense roguelite in a 3D storybook castle. Spin the wheel by day to recruit soldiers, place them on the walls, and watch them hold the gate at night. Playable in nine languages.">
<style>
${css}
:root{color-scheme:dark}
html,body{margin:0;height:100%;background:#0e0b14}
body{display:grid;place-items:center;overflow:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
#stage{max-width:100vw!important;height:auto!important;aspect-ratio:480/270}
#game{display:block;cursor:pointer;touch-action:manipulation}
</style>
</head>
<body>
<canvas id="game"></canvas>
<script src="ses.js"></script>
<script type="module">
${js}
</script>
</body>
</html>
`;
mkdirSync('dist-single', { recursive: true });
const out = `dist-single/${process.env.VITE_DEMO === '1' ? 'reelkeep-demo' : 'reelkeep'}.html`;
writeFileSync(out, html);
console.log(`${out} (${(html.length / 1024).toFixed(0)} KB)`);
