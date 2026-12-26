// Collects every T('…') source string into src/i18n/source.json ({key: turkish}) and reports
// which keys each language is missing.
//   node scripts/i18n-extract.mjs            write source.json + print coverage
//   node scripts/i18n-extract.mjs --missing en   print the missing strings for one language as JSON
import ts from 'typescript';
import fs from 'fs';
import path from 'path';

export function key(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.ts') && !/\/i18n\//.test(p)) files.push(p);
  }
})('src');

const src = {};
const where = {};
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  if (!/from '[./]+i18n\/index'/.test(text)) continue; // a file-local T() is something else
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const v = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && (n.expression.text === 'T' || n.expression.text === 'tx') && n.arguments[0]) {
      const a = n.arguments[0];
      if (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) {
        const k = key(a.text);
        if (src[k] !== undefined && src[k] !== a.text) throw new Error(`hash collision: ${src[k]} / ${a.text}`);
        src[k] = a.text;
        (where[k] ??= new Set()).add(file.replace(/^src\//, ''));
      }
    }
    ts.forEachChild(n, v);
  };
  v(sf);
}
const sorted = Object.fromEntries(Object.entries(src).sort((a, b) => [...where[a[0]]][0].localeCompare([...where[b[0]]][0])));

const mi = process.argv.indexOf('--missing');
if (mi > 0) {
  const lang = process.argv[mi + 1];
  const d = JSON.parse(fs.readFileSync(`src/i18n/${lang}.json`, 'utf8'));
  const miss = Object.fromEntries(Object.entries(sorted).filter(([k]) => !d[k]));
  console.log(JSON.stringify(miss, null, 1));
} else {
  fs.writeFileSync('src/i18n/source.json', JSON.stringify(sorted, null, 1) + '\n');
  console.log(`${Object.keys(sorted).length} strings`);
  for (const l of ['en', 'de', 'ja', 'zh', 'ko', 'ru', 'es', 'pt']) {
    const d = JSON.parse(fs.readFileSync(`src/i18n/${l}.json`, 'utf8'));
    const have = Object.keys(sorted).filter((k) => d[k]).length;
    const stale = Object.keys(d).filter((k) => !(k in sorted)).length;
    console.log(`${l}: ${have}/${Object.keys(sorted).length}${stale ? ` (${stale} stale)` : ''}`);
  }
}
