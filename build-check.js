import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log('🚀 Starting TDV BTL Minifootball Tournament Build Verification...\n');

let failed = false;

// 1. Auto-discover and syntax-check all core JS modules
function listJsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.js'))
    .sort()
    .map((name) => path.posix.join(dir, name));
}

const filesToCheck = [
  'sw.js',
  'app.js',
  ...listJsFiles('components'),
  ...listJsFiles('services'),
  ...listJsFiles('serverless')
];

console.log('--- 1. JavaScript Syntax Verification ---');
for (const file of filesToCheck) {
  if (fs.existsSync(file)) {
    try {
      execSync(`node --experimental-vm-modules -e "const vm = require('vm'); const fs = require('fs'); new vm.SourceTextModule(fs.readFileSync('${file.replace(/\\/g, '/')}', 'utf8'));"`, { stdio: 'pipe' });
      console.log(`  ✓ ${file}`);
    } catch (e) {
      console.error(`  ✗ ${file}: Syntax Error!\n${e.stderr ? e.stderr.toString() : e.message}`);
      failed = true;
    }
  } else {
    console.warn(`  ! ${file}: File not found`);
  }
}

// 2. Check UI component primitives
console.log('\n--- 2. Design System Primitive Verification ---');
const uiJs = fs.readFileSync('components/ui.js', 'utf8');
const requiredExports = ['Badge', 'Button', 'Card', 'EmptyState'];
for (const exp of requiredExports) {
  if (uiJs.includes(`export function ${exp}`) || uiJs.includes(`export const ${exp}`)) {
    console.log(`  ✓ components/ui.js exports ${exp}`);
  } else {
    console.error(`  ✗ components/ui.js is missing ${exp}`);
    failed = true;
  }
}

// 3. Design Token Verification in styles.css and index.html
console.log('\n--- 3. Design Token Verification ---');
const stylesCss = fs.readFileSync('styles.css', 'utf8');
const indexHtml = fs.readFileSync('index.html', 'utf8');

const expectedCssTokens = ['--bg-canvas', '--bg-surface', '--bg-elevated', '--text-primary', '--accent', '--brand-purple'];
for (const token of expectedCssTokens) {
  if (stylesCss.includes(token)) {
    console.log(`  ✓ styles.css contains ${token}`);
  } else {
    console.error(`  ✗ styles.css missing ${token}`);
    failed = true;
  }
}

if (indexHtml.includes('styles.css') && indexHtml.includes('manifest.json') && indexHtml.includes('Content-Security-Policy')) {
  console.log('  ✓ index.html configured with v2 stylesheet, manifest, and CSP');
} else {
  console.error('  ✗ index.html missing styles.css, manifest.json, or CSP');
  failed = true;
}

// 4. TypeScript Interface check
console.log('\n--- 4. TypeScript Types Verification ---');
if (fs.existsSync('types.ts')) {
  try {
    const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    execSync(`${npxCmd} -p typescript tsc --noEmit types.ts`, { stdio: 'pipe' });
    console.log('  ✓ types.ts exists and passed tsc --noEmit with 0 errors');
  } catch (e) {
    console.error(`  ✗ types.ts failed tsc check: ${e.stderr ? e.stderr.toString() : e.message}`);
    failed = true;
  }
} else {
  console.error('  ✗ types.ts missing');
  failed = true;
}

if (failed) {
  console.error('\n❌ Build verification FAILED.');
  process.exit(1);
} else {
  console.log(`\n✅ All ${filesToCheck.length} JS modules, design tokens, primitives, and types verified successfully! 100% PASS.`);
}
