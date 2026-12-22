// One-off codemod: wraps player-facing Turkish string literals in T().
//   node scripts/i18n-wrap.mjs --dry   lists what would be wrapped / skipped
//   node scripts/i18n-wrap.mjs         rewrites the files
// Template literals become T('… {0} …', a, b). Literals in type positions, imports,
// comparisons, case labels and property keys are never touched.
import ts from 'typescript';
import fs from 'fs';
import path from 'path';

const DRY = process.argv.includes('--dry');
const ROOT = 'src';
const SKIP_FILES = [/sprites\.ts$/, /\/dev\//, /\/i18n\//, /assets\.d\.ts$/];
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.ts') && !SKIP_FILES.some((r) => r.test(p))) files.push(p);
  }
})(ROOT);

const TR = /[çğıöşüÇĞİÖŞÜâÂ]/;
const KEYNAMES = new Set(['Enter', 'Escape', 'Space', 'Backspace', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Grenze', 'Georgia', 'Reelkeep', 'REELKEEP']);
/** Does this text read like something a player sees? */
function natural(s) {
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(s)) return false;
  if (/\d+px|rgba?\(|#[0-9a-f]{3}|^[a-z]+\.[a-z.]+$|^[a-z0-9_.-]+$/i.test(s) && !TR.test(s) && !/^[A-ZÇĞİÖŞÜ]/.test(s)) return false;
  if (/\d+px/.test(s)) return false;
  if (KEYNAMES.has(s.trim())) return false;
  if (/#include|gl_|\bvec[234]\b/.test(s)) return false;
  if (TR.test(s)) return true;
  const s2 = s.replace(/^[^A-Za-zÇĞİÖŞÜçğıöşü]+/, '');
  if (/^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+/.test(s2) || /^[A-ZÇĞİÖŞÜ]{2,}/.test(s2)) return true;
  if (/\s/.test(s) && /[a-zçğıöşü]{3,}/i.test(s)) return true;
  if (/^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+/.test(s)) return true; // Capitalised word
  if (/^[A-ZÇĞİÖŞÜ]{2,}/.test(s)) return true; // ALL CAPS label
  if (/[a-z]{2,} [a-z]{2,}/i.test(s)) return true; // two words
  return false;
}

function skipByContext(node) {
  const p = node.parent;
  if (!p) return true;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p)) return true;
  if (ts.isLiteralTypeNode(p)) return true;
  if (ts.isCaseClause(p)) return true;
  if (ts.isPropertyAssignment(p) && p.name === node) return true;
  if (ts.isPropertySignature(p) || ts.isPropertyDeclaration(p)) return p.name === node;
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
  if (ts.isCallExpression(p)) {
    const callee = p.expression.getText();
    if (callee === 'T' || /^(console\.|require|import|document\.|localStorage|load|save|fonts|getElementById|querySelector|addEventListener|setItem|getItem)/.test(callee) || /\.(load|getItem|setItem|includes|startsWith|endsWith|split|indexOf|replace|has|get|set|delete|emit|on|addEventListener|getContext|createElement|setAttribute|play|cue)$/.test(callee)) return true;
  }
  if (ts.isNewExpression(p) && /Error|RegExp|Map|Set/.test(p.expression.getText())) return true;
  return false;
}

let total = 0;
const report = [];
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const edits = [];
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const s = node.text;
      if (natural(s) && !skipByContext(node)) {
        edits.push({ start: node.getStart(), end: node.getEnd(), text: `T(${quote(s)})` });
        report.push(`+ ${file}: ${s}`);
      } else if (/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(s) && (TR.test(s) || / /.test(s))) report.push(`- ${file}: ${s}`);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((sp) => sp.literal.text)];
      const joined = parts.join('');
      if (natural(joined) && !skipByContext(node)) {
        let fmt = node.head.text;
        const args = [];
        node.templateSpans.forEach((sp, i) => { fmt += `{${i}}` + sp.literal.text; args.push(sp.expression); });
        // nested literals inside ${} still need wrapping: recurse into them first
        const inner = [];
        for (const a of args) {
          const sub = [];
          const v = (n) => { if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) { const before = edits.length; visit(n); sub.push(...edits.splice(before)); return; } ts.forEachChild(n, v); };
          v(a);
          let t = src.slice(a.getStart(), a.getEnd());
          for (const e of sub.sort((x, y) => y.start - x.start)) t = t.slice(0, e.start - a.getStart()) + e.text + t.slice(e.end - a.getStart());
          inner.push(t);
        }
        edits.push({ start: node.getStart(), end: node.getEnd(), text: `T(${quote(fmt)}${inner.map((t) => ', ' + t).join('')})` });
        report.push(`+ ${file}: ${fmt}`);
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  if (!edits.length) continue;
  total += edits.length;
  if (DRY) continue;
  let out = src;
  for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  const rel = path.relative(path.dirname(file), 'src/i18n/index').replace(/\\/g, '/');
  const imp = `import { T } from '${rel.startsWith('.') ? rel : './' + rel}';\n`;
  if (!/import \{ T \} from/.test(out)) {
    // after the last import line
    const lines = out.split('\n');
    let last = -1;
    for (let i = 0; i < lines.length; i++) if (/^import /.test(lines[i])) { last = i; while (!/;\s*$/.test(lines[last])) last++; }
    lines.splice(last + 1, 0, imp.trimEnd());
    out = lines.join('\n');
  }
  fs.writeFileSync(file, out);
}

function findLit(sf, pos) {
  let hit = null;
  const v = (n) => { if (n.getStart() === pos && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))) hit = n; else if (n.getStart() <= pos && pos < n.getEnd()) ts.forEachChild(n, v); };
  v(sf);
  return hit;
}
function quote(s) {
  return "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
}

fs.writeFileSync('/tmp/claude-0/-home-user-new/92375077-8061-5be0-9ce0-c3b05914e4ab/scratchpad/i18n-report.txt', report.join('\n'));
console.log(`${DRY ? 'would wrap' : 'wrapped'} ${total} literals in ${files.length} files; report in /tmp/claude-0/-home-user-new/92375077-8061-5be0-9ce0-c3b05914e4ab/scratchpad/i18n-report.txt`);
