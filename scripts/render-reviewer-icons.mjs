// Renders the app icon, Android adaptive layers, native launch image and favicon from the
// sash master SVGs in assets/brand/, replacing the PNGs in assets/ in place.
//
//   node scripts/render-reviewer-icons.mjs
//
// Needs Google Chrome (headless). Set CHROME_PATH if it is not in the usual macOS place.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = path.join(ROOT, 'assets/brand');
const ASSETS = path.join(ROOT, 'assets');
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const MARK = 'reviewer-mark-sash.svg';
const TARGETS = [
  // icon.png has no alpha: iOS rounds it, and the App Store refuses a transparent one.
  { out: 'icon.png', svg: MARK, size: 1024 },
  { out: 'android-icon-foreground.png', svg: 'reviewer-mark-sash-adaptive-foreground.svg', size: 1024, transparent: true },
  { out: 'android-icon-background.png', svg: 'reviewer-mark-sash-adaptive-background.svg', size: 1024 },
  { out: 'android-icon-monochrome.png', svg: 'reviewer-mark-sash-monochrome.svg', size: 1024, transparent: true },
  // The native launch image and the splash icon are the rounded tile, as AppIconTile draws it (rx 228 of 1024).
  { out: 'splash-native.png', svg: MARK, size: 1024, rounded: true, transparent: true },
  { out: 'splash-icon.png', svg: MARK, size: 512, rounded: true, transparent: true },
  { out: 'favicon.png', svg: MARK, size: 64 },
];
const CORNER = 228 / 1024;

function renderTarget({ out, svg, size, rounded = false, transparent = false }, workDir) {
  const svgText = fs.readFileSync(path.join(BRAND, svg), 'utf8');
  const radius = rounded ? `${CORNER * size}px` : '0';
  const html = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}` +
    `.art{width:${size}px;height:${size}px;border-radius:${radius};overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style>` +
    `<div class="art">${svgText}</div>`;
  const htmlFile = path.join(workDir, `${out}.html`);
  fs.writeFileSync(htmlFile, html);
  const target = path.join(ASSETS, out);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--default-background-color=${transparent ? '00000000' : 'FFFFFFFF'}`,
    `--window-size=${size},${size}`, `--screenshot=${target}`, `file://${htmlFile}`,
  ], { stdio: 'ignore' });
  console.log(`${out}  ${size}x${size}`);
}

if (!fs.existsSync(CHROME)) {
  console.error(`Chrome not found at ${CHROME}. Set CHROME_PATH.`);
  process.exit(1);
}
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reviewer-icons-'));
try {
  for (const target of TARGETS) renderTarget(target, workDir);
} finally {
  fs.rmSync(workDir, { recursive: true, force: true });
}
