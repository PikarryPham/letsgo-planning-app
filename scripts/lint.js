#!/usr/bin/env node
// Zero-dependency lint: syntax check (node --check) + project rules.
//   node scripts/lint.js               all checks
//   node scripts/lint.js --syntax-only syntax only (used as "typecheck")
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const DIRS = ['server', 'web', 'scripts', 'tests'];
const syntaxOnly = process.argv.includes('--syntax-only');

const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'shots'].includes(e.name)) walk(f); } else if (/\.(m?js)$/.test(e.name)) files.push(f);
  }
};
DIRS.forEach((d) => fs.existsSync(path.join(ROOT, d)) && walk(path.join(ROOT, d)));

const problems = [];
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const isModule = rel.startsWith('web/') || f.endsWith('.mjs');
  try {
    execFileSync(process.execPath, isModule ? ['--input-type=module', '--check'] : ['--check', f], isModule ? { input: fs.readFileSync(f) , stdio: ['pipe', 'pipe', 'pipe'] } : { stdio: 'pipe' });
  } catch (e) {
    problems.push(`${rel}: syntax error\n${String(e.stderr || e.message).split('\n').slice(0, 6).join('\n')}`);
    continue;
  }
  if (syntaxOnly) continue;
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const at = `${rel}:${i + 1}`;
    if (/\s+$/.test(line.replace(/\r$/, ''))) problems.push(`${at}: trailing whitespace`);
    if (/\bdebugger\b/.test(line) && !rel.endsWith('lint.js')) problems.push(`${at}: debugger statement`);
    if (rel.startsWith('web/') && /console\.log\(/.test(line)) problems.push(`${at}: console.log in frontend`);
    // XSS rule: frontend must build markup with the html`` tagged template (auto-escapes) — no raw innerHTML assignment.
    if (rel.startsWith('web/') && /\.innerHTML\s*[+]?=/.test(line) && !/lint-allow-innerhtml/.test(line)) problems.push(`${at}: raw innerHTML assignment (use render()/html\`\`)`);
    // SQL rule: no string-concatenated user input in SQL; only ${q(...)}/${cols...} helpers inside server/lib/repo.js.
    if (rel.startsWith('server/routes/') && /(db\.(get|all|run))\(`[^`]*\$\{(?!where|order|cols|sets|placeholders)/.test(line) && !/lint-allow-sql/.test(line)) problems.push(`${at}: interpolated SQL in a route (use ? parameters)`);
    if (/(password|secret|api[_-]?key|access[_-]?code)\s*[:=]\s*['"][^'"\s]{6,}['"]/i.test(line) && !rel.startsWith('tests/')) problems.push(`${at}: possible hard-coded secret`);
  });
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n✗ ${problems.length} problem(s) in ${files.length} files`);
  process.exit(1);
}
console.log(`✓ ${syntaxOnly ? 'syntax' : 'lint'} ok — ${files.length} files`);
