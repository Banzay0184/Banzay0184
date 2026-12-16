import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const AVATAR_PATH = path.join(__dirname, 'avatar.jpg');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_REGULAR_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-700-normal.woff2'
);

let fontRegularBuf = null;
let fontBoldBuf = null;

// 5x7 Pixel Font for Header Name
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shortHash(text) {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 7);
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getSimpleIconPath(slug) {
  if (!slug) return null;
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase();
  const found =
    simpleIcons[key] ||
    Object.values(simpleIcons).find((i) => i && i.slug === slug.toLowerCase());
  return found ? found.path : null;
}

function fallbackLineIcon() {
  return 'M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h6v6h-6v-6z';
}

function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function formatNum(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

async function embedFonts(usedText) {
  const uniqueChars = [...new Set(usedText + ' ')].join('');
  const [regSub, boldSub] = await Promise.all([
    subsetFont(fontRegularBuf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(fontBoldBuf, uniqueChars, { targetFormat: 'woff2' }),
  ]);
  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${regSub.toString('base64')}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${boldSub.toString('base64')}) format('woff2');
}`;
}

function wrapSvg({ width, height, title, css, body, fontCss }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
${fontCss}
* { box-sizing: border-box; }
text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
${css}
@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
    transition: none !important;
  }
  .rm-show {
    opacity: 1 !important;
    transform: none !important;
    stroke-dashoffset: 0 !important;
  }
}
</style>
${body}
</svg>`;
}

function cardFrame(width, height, t) {
  return `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="${t.card}" stroke="${t.border}" stroke-width="1.5"/>`;
}

function sampleBadge(x, y, t) {
  return `<g transform="translate(${x},${y})">
  <rect x="0" y="0" width="96" height="22" rx="6" fill="${t.cardAlt}" stroke="${t.border}" stroke-width="1"/>
  <text x="48" y="15" text-anchor="middle" font-size="10" font-weight="700" fill="${t.secondary}">Sample data</text>
</g>`;
}

// ---------------------------------------------------------------------------
// Avatar -> 40x40 portrait luminance grid with smart studio background removal
// ---------------------------------------------------------------------------
async function loadPortraitGrid() {
  const GRID = 40;
  const img = sharp(AVATAR_PATH);
  const meta = await img.metadata();
  const w = meta.width || 640;
  const h = meta.height || 640;

  // Tighter crop focused on hair-to-chin/collar portrait framing
  const cropW = Math.round(w * 0.72);
  const cropH = Math.round(h * 0.72);
  const left = Math.round((w - cropW) / 2);
  const top = Math.round(h * 0.03);

  const { data } = await img
    .extract({ left, top, width: cropW, height: cropH })
    .resize(GRID, GRID, { fit: 'cover', kernel: 'lanczos3' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Estimate studio backdrop color from top corners (4x4 patches in top-left & top-right)
  let bgR = 0, bgG = 0, bgB = 0, bgCount = 0;
  for (let y = 0; y < 5; y++) {
    for (const x of [0, 1, 2, 3, GRID - 4, GRID - 3, GRID - 2, GRID - 1]) {
      const idx = (y * GRID + x) * 3;
      bgR += data[idx];
      bgG += data[idx + 1];
      bgB += data[idx + 2];
      bgCount++;
    }
  }
  bgR /= bgCount;
  bgG /= bgCount;
  bgB /= bgCount;

  // Flood-fill from top & side borders using local gradient tracking
  // so smooth studio lighting gradients are cleanly separated from hair/face/jacket
  const isBg = new Uint8Array(GRID * GRID);
  const visited = new Uint8Array(GRID * GRID);
  const queue = [];

  function pixelDist(p1, p2) {
    const i1 = p1 * 3;
    const i2 = p2 * 3;
    const dr = data[i1] - data[i2];
    const dg = data[i1 + 1] - data[i2 + 1];
    const db = data[i1 + 2] - data[i2 + 2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function isBackdropLike(pos) {
    const idx = pos * 3;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Exclude dark hair & black blazer (lum < 52) and saturated skin/lips
    if (lum < 52 || lum > 225) return false;
    // Studio backdrop is warm neutral gray-brown (low saturation, r >= g >= b gently)
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    return sat < 58;
  }

  for (let x = 0; x < GRID; x++) {
    if (isBackdropLike(x)) {
      isBg[x] = 1;
      visited[x] = 1;
      queue.push(x);
    }
  }
  for (let y = 0; y < Math.floor(GRID * 0.82); y++) {
    for (const pos of [y * GRID, y * GRID + (GRID - 1)]) {
      if (!visited[pos] && isBackdropLike(pos)) {
        isBg[pos] = 1;
        visited[pos] = 1;
        queue.push(pos);
      }
    }
  }

  while (queue.length > 0) {
    const pos = queue.shift();
    const x = pos % GRID;
    const y = Math.floor(pos / GRID);
    const neighbors = [];
    if (x > 0) neighbors.push(pos - 1);
    if (x < GRID - 1) neighbors.push(pos + 1);
    if (y > 0) neighbors.push(pos - GRID);
    if (y < GRID - 1) neighbors.push(pos + GRID);

    for (const npos of neighbors) {
      if (visited[npos]) continue;
      const nxPos = npos % GRID;
      const nyPos = Math.floor(npos / GRID);

      // Protect central head & face oval from accidental flood-fill
      const nx = (nxPos - GRID * 0.49) / (GRID * 0.27);
      const ny = (nyPos - GRID * 0.50) / (GRID * 0.35);
      if (nx * nx + ny * ny < 1.0) continue;

      if (isBackdropLike(npos) && pixelDist(pos, npos) < 28) {
        visited[npos] = 1;
        isBg[npos] = 1;
        queue.push(npos);
      }
    }
  }

  // Compute luminance for foreground pixels and auto-level contrast
  const lums = new Float32Array(GRID * GRID);
  const fgLums = [];
  for (let i = 0; i < GRID * GRID; i++) {
    const idx = i * 3;
    const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    lums[i] = lum;
    if (!isBg[i]) fgLums.push(lum);
  }

  fgLums.sort((a, b) => a - b);
  const pLow = fgLums[Math.floor(fgLums.length * 0.04)] ?? 15;
  const pHigh = fgLums[Math.floor(fgLums.length * 0.96)] ?? 235;
  const span = Math.max(20, pHigh - pLow);

  const cells = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const i = y * GRID + x;
      if (isBg[i]) {
        cells.push({ x, y, bg: true, level: 0 });
      } else {
        let norm = (lums[i] - pLow) / span;
        norm = Math.max(0, Math.min(1, norm));
        // Gentle contrast curve so eyes/glasses/skin highlights separate crisply
        norm = Math.pow(norm, 0.92);
        // Map to 1..6 (0 is reserved for empty backdrop)
        const level = Math.min(6, Math.max(1, Math.round(1 + norm * 5)));
        cells.push({ x, y, bg: false, level });
      }
    }
  }
  return { size: GRID, cells };
}

// ---------------------------------------------------------------------------
// Sample data (used only when profile/data/github.json does not exist)
// ---------------------------------------------------------------------------
function buildSampleData(username) {
  const rand = seededRandom(1842026);
  const weeks = [];
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);

  let total = 0;
  let longestDates = [];
  let curDate = new Date(start);

  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const iso = curDate.toISOString().slice(0, 10);
      let count = 0;
      if (w >= 28 && w <= 30) {
        count = 3 + Math.floor(rand() * 8);
        longestDates.push(iso);
      } else if (rand() > 0.42) {
        count = 1 + Math.floor(rand() * 9);
      }
      total += count;
      const level =
        count === 0
          ? 'NONE'
          : count <= 2
            ? 'FIRST_QUARTILE'
            : count <= 5
              ? 'SECOND_QUARTILE'
              : count <= 8
                ? 'THIRD_QUARTILE'
                : 'FOURTH_QUARTILE';
      days.push({ date: iso, contributionCount: count, contributionLevel: level });
      curDate.setUTCDate(curDate.getUTCDate() + 1);
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 412,
      prs: 28,
      issues: 19,
      stars: 14,
      repos: 10,
      followers: 2,
    },
    languages: [
      { name: 'TypeScript', percent: 44 },
      { name: 'JavaScript', percent: 31 },
      { name: 'Python', percent: 15 },
      { name: 'CSS', percent: 7 },
      { name: 'Other', percent: 3 },
    ],
    calendar: { totalContributions: total, weeks },
    streaks: {
      currentStreak: 5,
      currentStart: weeks[51].contributionDays[2].date,
      currentEnd: weeks[51].contributionDays[6].date,
      longestStreak: longestDates.length,
      longestStart: longestDates[0],
      longestEnd: longestDates[longestDates.length - 1],
      longestDates,
    },
  };
}

// ---------------------------------------------------------------------------
// 1. HEADER CARD (1280 x 420)
// ---------------------------------------------------------------------------
async function renderHeader(config, portrait, mode) {
  const t = config.theme[mode];
  const W = 1280;
  const H = 420;
  const isDark = mode === 'dark';

  // Left: 40x40 portrait grid
  const pX0 = 42;
  const pY0 = 40;
  const pPitch = 8.5;
  const pSq = 7.1;

  const portraitRects = [];
  for (const c of portrait.cells) {
    // Flip shades between light and dark so portrait always reads clearly
    // Dark: bright skin -> bright lime (level 6 -> shade 6), dark hair -> deep lime (level 1 -> shade 1), bg -> shade 0
    // Light: dark hair/beard -> dark ink lime (level 1 -> shade 6), bright skin -> soft lime (level 6 -> shade 1), bg -> shade 0
    let fill;
    if (c.bg) {
      fill = t.portraitShades[0];
    } else {
      const shadeIdx = isDark ? c.level : 7 - c.level;
      fill = t.portraitShades[shadeIdx];
    }
    const x = (pX0 + c.x * pPitch).toFixed(1);
    const y = (pY0 + c.y * pPitch).toFixed(1);
    const wave = ((c.x + c.y) / 78) * 1.3;
    const cls = c.bg ? 'p-bg' : 'p-sq rm-show';
    const style = c.bg ? '' : ` style="animation-delay:${wave.toFixed(2)}s"`;
    portraitRects.push(
      `<rect class="${cls}" x="${x}" y="${y}" width="${pSq}" height="${pSq}" rx="1.8" fill="${fill}"${style}/>`
    );
  }

  // Right: 5x7 Pixel Name on a Contribution Grid
  const word = (config.shortName || config.username).toUpperCase().slice(0, 8);
  const letterCols = word.length * 6 - 1;
  const padX = 2;
  const padY = 2;
  const gridCols = letterCols + padX * 2; // 51 cols for 8 letters
  const gridRows = 7 + padY * 2; // 11 rows

  const nameBitmap = new Set();
  for (let i = 0; i < word.length; i++) {
    const glyph = PIXEL_FONT[word[i]] || PIXEL_FONT[' '];
    const baseCol = padX + i * 6;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1') {
          nameBitmap.add(`${baseCol + c},${padY + r}`);
        }
      }
    }
  }

  const gX0 = 428;
  const gY0 = 56;
  const gPitch = 15.6;
  const gSq = 12.8;
  const rand = seededRandom(8401);

  const nameRects = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const x = (gX0 + c * gPitch).toFixed(1);
      const y = (gY0 + r * gPitch).toFixed(1);
      const isLit = nameBitmap.has(`${c},${r}`);
      const bgLevel = rand() > 0.78 ? 1 : 0;
      const baseFill = t.squares[bgLevel];

      if (isLit) {
        const delay = (0.35 + (c / gridCols) * 1.45).toFixed(2);
        const sweepDelay = (2.1 + (c / gridCols) * 0.9).toFixed(2);
        // Background tile underneath + lit name square on top
        nameRects.push(
          `<rect x="${x}" y="${y}" width="${gSq}" height="${gSq}" rx="3" fill="${t.squares[0]}"/>` +
            `<rect class="n-lit rm-show" x="${x}" y="${y}" width="${gSq}" height="${gSq}" rx="3" fill="${t.squares[3]}" style="animation-delay:${delay}s"/>` +
            `<rect class="n-sweep" x="${x}" y="${y}" width="${gSq}" height="${gSq}" rx="3" fill="${t.squares[4]}" style="animation-delay:${sweepDelay}s"/>`
        );
      } else {
        const bgDelay = (rand() * 0.8).toFixed(2);
        nameRects.push(
          `<rect class="n-bg" x="${x}" y="${y}" width="${gSq}" height="${gSq}" rx="3" fill="${baseFill}" style="animation-delay:${bgDelay}s"/>`
        );
      }
    }
  }

  const roleLines = wrapText(config.role, 56).slice(0, 2);
  const fullNameLine = `${config.fullName}  //  @${config.username}`;
  const locationText = config.location;

  const usedText = [fullNameLine, ...roleLines, locationText, 'ONLINE'].join(' ');
  const fontCss = await embedFonts(usedText);

  const css = `
@keyframes pBuild {
  0%, 2% { opacity: 0.08; }
  12%, 86% { opacity: 1; }
  94%, 100% { opacity: 0.08; }
}
@keyframes nameBuild {
  0%, 3% { opacity: 0; }
  11%, 86% { opacity: 1; }
  93%, 100% { opacity: 0; }
}
@keyframes nameSweep {
  0%, 10% { opacity: 0; }
  16% { opacity: 0.95; }
  26%, 100% { opacity: 0; }
}
@keyframes fadeInfo {
  0%, 8% { opacity: 0; }
  18%, 86% { opacity: 1; }
  94%, 100% { opacity: 0; }
}
@keyframes bgPulse {
  0%, 100% { opacity: 0.72; }
  50% { opacity: 1; }
}
.p-sq { animation: pBuild 12s ease-in-out infinite both; }
.n-lit { animation: nameBuild 12s ease-in-out infinite both; }
.n-sweep { opacity: 0; animation: nameSweep 12s ease-in-out infinite both; }
.n-bg { animation: bgPulse 6s ease-in-out infinite alternate; }
.info-fade { animation: fadeInfo 12s ease-in-out infinite both; }
`;

  const body = `
${cardFrame(W, H, t)}
<!-- Portrait frame -->
<rect x="34" y="32" width="356" height="356" rx="14" fill="${t.cardAlt}" stroke="${t.border}" stroke-width="1"/>
<g>${portraitRects.join('')}</g>

<!-- Name pixel matrix -->
<g>${nameRects.join('')}</g>

<!-- Identity & Role -->
<g class="info-fade rm-show" style="animation-delay:0.8s">
  <rect x="428" y="254" width="10" height="10" rx="2.5" fill="${t.accent}"/>
  <text x="448" y="264" font-size="14" font-weight="700" fill="${t.accent}" letter-spacing="1.2">${esc(fullNameLine)}</text>

  ${roleLines
    .map(
      (line, idx) =>
        `<text x="428" y="${300 + idx * 28}" font-size="19" font-weight="700" fill="${t.text}">${esc(line)}</text>`
    )
    .join('\n  ')}

  <!-- Location row -->
  <g transform="translate(428, ${roleLines.length > 1 ? 356 : 332})">
    <path d="M7 1C4.2 1 2 3.2 2 6c0 3.7 5 9 5 9s5-5.3 5-9c0-2.8-2.2-5-5-5zm0 6.8a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6z" fill="${t.accent}"/>
    <text x="22" y="12.5" font-size="14" font-weight="400" fill="${t.secondary}">${esc(locationText)}</text>
  </g>
</g>
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.fullName} (${config.username}) — ${config.role}`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 2. ABOUT CARD (1280 x 268) — git log --graph
// ---------------------------------------------------------------------------
async function renderAbout(config, mode) {
  const t = config.theme[mode];
  const W = 1280;
  const rows = config.about;
  const rowH = 46;
  const H = 86 + rows.length * rowH;

  const cmdText = '$ git log --graph --oneline -4';
  const headLabel = '(HEAD -> main)';

  const items = rows.map((r, i) => ({
    hash: shortHash(r.message + r.date),
    message: r.message,
    date: r.date,
    isHead: i === 0,
    y: 94 + i * rowH,
  }));

  const usedText = [
    cmdText,
    headLabel,
    ...items.flatMap((x) => [x.hash, x.message, x.date]),
  ].join(' ');
  const fontCss = await embedFonts(usedText);

  const lineLen = (rows.length - 1) * rowH;

  const css = `
@keyframes drawLine {
  0%, 4% { stroke-dashoffset: ${lineLen}; }
  22%, 86% { stroke-dashoffset: 0; }
  94%, 100% { stroke-dashoffset: ${lineLen}; }
}
@keyframes commitIn {
  0%, 3% { opacity: 0; transform: translateX(-8px); }
  12%, 86% { opacity: 1; transform: translateX(0); }
  94%, 100% { opacity: 0; transform: translateX(-8px); }
}
.branch-line {
  stroke-dasharray: ${lineLen};
  animation: drawLine 12s ease-in-out infinite both;
}
.commit-row {
  animation: commitIn 12s ease-out infinite both;
}
`;

  const body = `
${cardFrame(W, H, t)}
<rect x="34" y="28" width="10" height="10" rx="2.5" fill="${t.squares[3]}"/>
<rect x="49" y="28" width="10" height="10" rx="2.5" fill="${t.squares[2]}"/>
<rect x="64" y="28" width="10" height="10" rx="2.5" fill="${t.squares[1]}"/>
<text x="90" y="38" font-size="13" font-weight="700" fill="${t.secondary}" letter-spacing="0.5">${esc(cmdText)}</text>
<line x1="34" y1="56" x2="${W - 34}" y2="56" stroke="${t.border}" stroke-width="1"/>

<!-- Branch line -->
<line class="branch-line rm-show" x1="56" y1="90" x2="56" y2="${90 + lineLen}" stroke="${t.squares[3]}" stroke-width="3" stroke-linecap="round"/>

${items
  .map((item, idx) => {
    const delay = (0.3 + idx * 0.42).toFixed(2);
    const msgX = item.isHead ? 314 : 172;
    return `
<g class="commit-row rm-show" style="animation-delay:${delay}s">
  <rect x="49" y="${item.y - 10}" width="14" height="14" rx="3.5" fill="${item.isHead ? t.squares[4] : t.squares[3]}" stroke="${t.card}" stroke-width="2.5"/>
  <text x="82" y="${item.y + 2}" font-size="14" font-weight="700" fill="${t.accent}">${esc(item.hash)}</text>
  ${
    item.isHead
      ? `<rect x="160" y="${item.y - 14}" width="140" height="22" rx="6" fill="${t.cardAlt}" stroke="${t.squares[3]}" stroke-width="1"/>
  <text x="230" y="${item.y + 1}" text-anchor="middle" font-size="12" font-weight="700" fill="${t.accent}">${esc(headLabel)}</text>`
      : ''
  }
  <text x="${msgX}" y="${item.y + 2}" font-size="15" font-weight="400" fill="${t.text}">${esc(item.message)}</text>
  <text x="${W - 38}" y="${item.y + 2}" text-anchor="end" font-size="13" font-weight="400" fill="${t.secondary}">${esc(item.date)}</text>
</g>`;
  })
  .join('')}
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `About ${config.fullName} — Git Log`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 3. STACK CARD (1280 x 320) — 8 square tiles per row
// ---------------------------------------------------------------------------
async function renderStack(config, mode) {
  const t = config.theme[mode];
  const W = 1280;
  const tools = config.stack.slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(tools.length / cols);
  const tileW = 136;
  const tileH = 104;
  const gapX = 16;
  const gapY = 16;
  const startX = Math.round((W - (cols * tileW + (cols - 1) * gapX)) / 2);
  const startY = 74;
  const H = startY + rows * tileH + (rows - 1) * gapY + 32;

  const heading = `TECH STACK // ${tools.length} TOOLS`;
  const usedText = [heading, ...tools.map((x) => x.name)].join(' ');
  const fontCss = await embedFonts(usedText);

  const css = `
@keyframes tilePop {
  0%, 2% { opacity: 0; transform: scale(0.84); }
  11%, 86% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0; transform: scale(0.84); }
}
.tile {
  transform-box: fill-box;
  transform-origin: center;
  animation: tilePop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
}
`;

  const tilesSvg = tools
    .map((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (tileW + gapX);
      const y = startY + row * (tileH + gapY);
      const delay = (0.15 + i * 0.1).toFixed(2);
      const iconPath = getSimpleIconPath(tool.icon) || fallbackLineIcon();
      return `
<g class="tile rm-show" style="animation-delay:${delay}s">
  <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${t.cardAlt}" stroke="${t.border}" stroke-width="1.2"/>
  <rect x="${x + 10}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${t.squares[3]}"/>
  <g transform="translate(${x + tileW / 2 - 16}, ${y + 22}) scale(1.333)">
    <path d="${iconPath}" fill="${t.accent}"/>
  </g>
  <text x="${x + tileW / 2}" y="${y + 84}" text-anchor="middle" font-size="13" font-weight="700" fill="${t.text}">${esc(tool.name)}</text>
</g>`;
    })
    .join('');

  const body = `
${cardFrame(W, H, t)}
<rect x="36" y="28" width="12" height="12" rx="3" fill="${t.squares[3]}"/>
<text x="58" y="39" font-size="13" font-weight="700" fill="${t.secondary}" letter-spacing="1.2">${esc(heading)}</text>
${tilesSvg}
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Tech Stack: ${tools.map((x) => x.name).join(', ')}`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 4. STATS CARD (630 x 340, half width) — Log-scale stacked square towers
// ---------------------------------------------------------------------------
async function renderStats(config, data, mode) {
  const t = config.theme[mode];
  const W = 630;
  const H = 340;
  const heading = 'GITHUB STATS';

  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos },
  ];

  const usedText = [
    heading,
    'Sample data',
    ...metrics.flatMap((m) => [m.label, formatNum(m.value)]),
  ].join(' ');
  const fontCss = await embedFonts(usedText);

  const maxBlocks = 10;
  const colW = 92;
  const gap = 18;
  const startX = Math.round((W - (metrics.length * colW + (metrics.length - 1) * gap)) / 2);
  const baseY = 278;
  const blockW = 48;
  const blockH = 14;
  const blockGap = 5;

  const css = `
@keyframes blockDrop {
  0%, 2% { opacity: 0; transform: translateY(-18px); }
  10%, 86% { opacity: 1; transform: translateY(0); }
  94%, 100% { opacity: 0; transform: translateY(-10px); }
}
@keyframes numPop {
  0%, 5% { opacity: 0; }
  14%, 86% { opacity: 1; }
  94%, 100% { opacity: 0; }
}
.blk { animation: blockDrop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
.num { animation: numPop 12s ease-out infinite both; }
`;

  const colsSvg = metrics
    .map((m, ci) => {
      const cx = startX + ci * (colW + gap) + colW / 2;
      const bx = cx - blockW / 2;
      // Log scale so small numbers still show nicely
      const count =
        m.value <= 0
          ? 1
          : Math.min(maxBlocks, Math.max(2, Math.round(Math.log10(m.value + 1) * 3.4)));

      const blocks = [];
      for (let b = 0; b < maxBlocks; b++) {
        const by = baseY - (b + 1) * (blockH + blockGap);
        if (b < count) {
          const shade =
            b >= count - 1
              ? t.squares[4]
              : b >= count * 0.55
                ? t.squares[3]
                : b >= count * 0.25
                  ? t.squares[2]
                  : t.squares[1];
          const delay = (0.2 + ci * 0.22 + b * 0.08).toFixed(2);
          blocks.push(
            `<rect class="blk rm-show" x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${shade}" style="animation-delay:${delay}s"/>`
          );
        } else {
          blocks.push(
            `<rect x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${t.squares[0]}" opacity="0.45"/>`
          );
        }
      }
      const topY = baseY - count * (blockH + blockGap) - 10;
      const numDelay = (0.35 + ci * 0.22 + count * 0.08).toFixed(2);
      return `
<g>
  ${blocks.join('\n  ')}
  <text class="num rm-show" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${t.text}" style="animation-delay:${numDelay}s">${esc(formatNum(m.value))}</text>
  <text x="${cx}" y="304" text-anchor="middle" font-size="12" font-weight="700" fill="${t.secondary}">${esc(m.label)}</text>
</g>`;
    })
    .join('');

  const body = `
${cardFrame(W, H, t)}
<rect x="28" y="26" width="12" height="12" rx="3" fill="${t.squares[3]}"/>
<text x="50" y="37" font-size="13" font-weight="700" fill="${t.secondary}" letter-spacing="1.2">${esc(heading)}</text>
${data.isSample ? sampleBadge(W - 122, 20, t) : ''}
${colsSvg}
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `GitHub Stats: ${metrics.map((m) => `${m.label} ${m.value}`).join(', ')}`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 5. LANGUAGES CARD (630 x 340, half width) — 10x10 grid (1 square = 1%)
// ---------------------------------------------------------------------------
async function renderLanguages(config, data, mode) {
  const t = config.theme[mode];
  const W = 630;
  const H = 340;
  const heading = 'LANGUAGES';

  // Top 5 languages + Other if needed, normalized to exact 100 squares
  const raw = (data.languages || []).slice(0, 5);
  let totalPct = raw.reduce((s, l) => s + l.percent, 0) || 100;
  const langs = raw.map((l) => ({
    name: l.name,
    rawPct: (l.percent / totalPct) * 100,
    squares: Math.floor((l.percent / totalPct) * 100),
  }));
  let assigned = langs.reduce((s, l) => s + l.squares, 0);
  // Distribute remainder by largest fractional part
  const byFrac = [...langs].sort((a, b) => (b.rawPct % 1) - (a.rawPct % 1));
  let idx = 0;
  while (assigned < 100 && byFrac.length > 0) {
    byFrac[idx % byFrac.length].squares += 1;
    assigned += 1;
    idx += 1;
  }

  // Distinct lime-harmonized palette for up to 5 languages
  const palette =
    mode === 'dark'
      ? ['#BEF264', '#84CC16', '#34D399', '#38BDF8', '#A78BFA']
      : ['#4D7C0F', '#65A30D', '#059669', '#0284C7', '#7C3AED'];

  const cellColors = [];
  langs.forEach((l, li) => {
    for (let k = 0; k < l.squares; k++) {
      cellColors.push(palette[li % palette.length]);
    }
  });
  while (cellColors.length < 100) cellColors.push(t.squares[0]);

  const usedText = [
    heading,
    'Sample data',
    '1 sq = 1%',
    ...langs.flatMap((l) => [l.name, `${l.squares}%`]),
  ].join(' ');
  const fontCss = await embedFonts(usedText);

  const gX0 = 32;
  const gY0 = 70;
  const pitch = 23;
  const sq = 19;

  const css = `
@keyframes cellFill {
  0%, 2% { opacity: 0.12; transform: scale(0.75); }
  10%, 86% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0.12; transform: scale(0.75); }
}
.l-sq {
  transform-box: fill-box;
  transform-origin: center;
  animation: cellFill 12s ease-out infinite both;
}
`;

  const gridRects = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      const i = r * 10 + c;
      const x = gX0 + c * pitch;
      const y = gY0 + r * pitch;
      const delay = (0.1 + i * 0.022).toFixed(2);
      gridRects.push(
        `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${t.squares[0]}"/>` +
          `<rect class="l-sq rm-show" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${cellColors[i]}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  const legendX = 296;
  const legendSvg = langs
    .map((l, li) => {
      const y = 92 + li * 42;
      const color = palette[li % palette.length];
      return `
<g transform="translate(${legendX}, ${y})">
  <rect x="0" y="-12" width="16" height="16" rx="4" fill="${color}"/>
  <text x="26" y="1" font-size="14" font-weight="700" fill="${t.text}">${esc(l.name)}</text>
  <text x="298" y="1" text-anchor="end" font-size="14" font-weight="700" fill="${t.secondary}">${l.squares}%</text>
  <rect x="26" y="10" width="272" height="4" rx="2" fill="${t.squares[0]}"/>
  <rect x="26" y="10" width="${Math.max(6, Math.round((l.squares / 100) * 272))}" height="4" rx="2" fill="${color}"/>
</g>`;
    })
    .join('');

  const body = `
${cardFrame(W, H, t)}
<rect x="28" y="26" width="12" height="12" rx="3" fill="${t.squares[3]}"/>
<text x="50" y="37" font-size="13" font-weight="700" fill="${t.secondary}" letter-spacing="1.2">${esc(heading)}</text>
${data.isSample ? sampleBadge(W - 122, 20, t) : ''}
<g>${gridRects.join('')}</g>
<text x="${gX0}" y="316" font-size="11" font-weight="400" fill="${t.secondary}">1 sq = 1%</text>
${legendSvg}
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Top Languages: ${langs.map((l) => `${l.name} ${l.squares}%`).join(', ')}`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 6. STREAK CARD (1280 x 300) — Full year graph + longest streak highlight
// ---------------------------------------------------------------------------
async function renderStreak(config, data, mode) {
  const t = config.theme[mode];
  const W = 1280;
  const H = 300;
  const heading = 'CONTRIBUTION STREAK';

  const weeks = (data.calendar?.weeks || []).slice(-52);
  const longestSet = new Set(data.streaks?.longestDates || []);
  const longestIndexMap = new Map();
  (data.streaks?.longestDates || []).forEach((d, idx) => longestIndexMap.set(d, idx));

  const levelToIdx = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  const gX0 = 36;
  const gY0 = 92;
  const pitch = 17.5;
  const sq = 13.8;

  const totalStr = formatNum(data.calendar?.totalContributions || 0);
  const curStr = `${data.streaks?.currentStreak || 0} days`;
  const longStr = `${data.streaks?.longestStreak || 0} days`;
  const curRange =
    data.streaks?.currentStreak > 0
      ? `${formatDateShort(data.streaks.currentStart)} – ${formatDateShort(data.streaks.currentEnd)}`
      : 'No active streak';
  const longRange =
    data.streaks?.longestStreak > 0
      ? `${formatDateShort(data.streaks.longestStart)} – ${formatDateShort(data.streaks.longestEnd)}`
      : '—';

  const usedText = [
    heading,
    'Sample data',
    'TOTAL CONTRIBUTIONS',
    'CURRENT STREAK',
    'LONGEST STREAK',
    'Last 365 days',
    'Less',
    'More',
    totalStr,
    curStr,
    longStr,
    curRange,
    longRange,
  ].join(' ');
  const fontCss = await embedFonts(usedText);

  const css = `
@keyframes calIn {
  0%, 2% { opacity: 0.15; }
  10%, 86% { opacity: 1; }
  94%, 100% { opacity: 0.15; }
}
@keyframes streakGlow {
  0%, 14% { opacity: 0; }
  22%, 86% { opacity: 1; }
  94%, 100% { opacity: 0; }
}
.c-sq { animation: calIn 13s ease-out infinite both; }
.s-hi { animation: streakGlow 13s ease-out infinite both; }
`;

  const calRects = [];
  weeks.forEach((week, wi) => {
    (week.contributionDays || []).forEach((day, di) => {
      const x = (gX0 + wi * pitch).toFixed(1);
      const y = (gY0 + di * pitch).toFixed(1);
      const lvl = levelToIdx[day.contributionLevel] ?? 0;
      const fill = t.squares[lvl];
      const delay = (0.1 + wi * 0.025).toFixed(2);
      const isLong = longestSet.has(day.date);

      calRects.push(
        `<rect class="c-sq rm-show" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${fill}" style="animation-delay:${delay}s"/>`
      );
      if (isLong) {
        const sIdx = longestIndexMap.get(day.date) || 0;
        const sDelay = (1.6 + sIdx * 0.08).toFixed(2);
        calRects.push(
          `<rect class="s-hi rm-show" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${t.squares[4]}" stroke="${t.text}" stroke-width="1.2" style="animation-delay:${sDelay}s"/>`
        );
      }
    });
  });

  const panelX = 976;
  const panelW = 268;

  const body = `
${cardFrame(W, H, t)}
<rect x="36" y="28" width="12" height="12" rx="3" fill="${t.squares[3]}"/>
<text x="58" y="39" font-size="13" font-weight="700" fill="${t.secondary}" letter-spacing="1.2">${esc(heading)}</text>
${data.isSample ? sampleBadge(850, 22, t) : ''}

<!-- Year calendar -->
<g>${calRects.join('')}</g>

<!-- Legend -->
<g transform="translate(36, 238)">
  <text x="0" y="11" font-size="11" fill="${t.secondary}">Less</text>
  ${t.squares
    .map(
      (c, i) =>
        `<rect x="${36 + i * 17}" y="0" width="13" height="13" rx="3" fill="${c}"/>`
    )
    .join('')}
  <text x="128" y="11" font-size="11" fill="${t.secondary}">More</text>
</g>

<!-- Right metrics stack -->
<g transform="translate(${panelX}, 30)">
  <rect x="0" y="0" width="${panelW}" height="74" rx="12" fill="${t.cardAlt}" stroke="${t.border}" stroke-width="1"/>
  <text x="18" y="24" font-size="10" font-weight="700" fill="${t.secondary}" letter-spacing="1">TOTAL CONTRIBUTIONS</text>
  <text x="18" y="54" font-size="24" font-weight="700" fill="${t.text}">${esc(totalStr)}</text>
  <text x="${panelW - 18}" y="52" text-anchor="end" font-size="11" fill="${t.secondary}">Last 365 days</text>

  <rect x="0" y="86" width="${panelW}" height="74" rx="12" fill="${t.cardAlt}" stroke="${t.border}" stroke-width="1"/>
  <text x="18" y="110" font-size="10" font-weight="700" fill="${t.secondary}" letter-spacing="1">CURRENT STREAK</text>
  <text x="18" y="140" font-size="22" font-weight="700" fill="${t.accent}">${esc(curStr)}</text>
  <text x="${panelW - 18}" y="138" text-anchor="end" font-size="11" fill="${t.secondary}">${esc(curRange)}</text>

  <rect x="0" y="172" width="${panelW}" height="74" rx="12" fill="${t.cardAlt}" stroke="${t.squares[3]}" stroke-width="1.2"/>
  <text x="18" y="196" font-size="10" font-weight="700" fill="${t.accent}" letter-spacing="1">LONGEST STREAK</text>
  <text x="18" y="226" font-size="22" font-weight="700" fill="${t.text}">${esc(longStr)}</text>
  <text x="${panelW - 18}" y="224" text-anchor="end" font-size="11" fill="${t.secondary}">${esc(longRange)}</text>
</g>
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `Contribution Streak: ${totalStr} total, ${curStr} current, ${longStr} longest`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 7. PROJECTS HEADING (1280 x 68) + 4 HALF-WIDTH PROJECT CARDS (630 x 208)
// ---------------------------------------------------------------------------
async function renderProjectsHeading(config, mode) {
  const t = config.theme[mode];
  const W = 1280;
  const H = 68;
  const title = `FEATURED PROJECTS // 0${config.projects.length} REPOS`;
  const sub = 'CLICK ANY CARD TO OPEN REPOSITORY';
  const fontCss = await embedFonts(title + ' ' + sub);

  const css = `
@keyframes sqWave {
  0%, 3% { opacity: 0.2; }
  12%, 86% { opacity: 1; }
  94%, 100% { opacity: 0.2; }
}
.h-sq { animation: sqWave 12s ease-in-out infinite both; }
`;

  const dots = [0, 1, 2, 3, 4]
    .map(
      (i) =>
        `<rect class="h-sq rm-show" x="${34 + i * 16}" y="28" width="12" height="12" rx="3" fill="${t.squares[i]}" style="animation-delay:${(i * 0.14).toFixed(2)}s"/>`
    )
    .join('');

  const body = `
${cardFrame(W, H, t)}
${dots}
<text x="128" y="39" font-size="14" font-weight="700" fill="${t.text}" letter-spacing="1.4">${esc(title)}</text>
<text x="${W - 34}" y="39" text-anchor="end" font-size="11" font-weight="700" fill="${t.secondary}" letter-spacing="1">${esc(sub)}</text>
`;

  return wrapSvg({ width: W, height: H, title, css, body, fontCss });
}

async function renderProjectCard(config, proj, index, mode) {
  const t = config.theme[mode];
  const W = 630;
  const H = 208;

  const descLines = wrapText(proj.description, 52).slice(0, 2);
  const usedText = [
    proj.name,
    ...descLines,
    proj.language,
    ...proj.tags,
    `0${index + 1}`,
  ].join(' ');
  const fontCss = await embedFonts(usedText);

  const langColors = {
    TypeScript: mode === 'dark' ? '#38BDF8' : '#0284C7',
    JavaScript: mode === 'dark' ? '#FACC15' : '#CA8A04',
    Python: mode === 'dark' ? '#34D399' : '#059669',
  };
  const langColor = langColors[proj.language] || t.accent;

  const css = `
@keyframes cardIn {
  0%, 2% { opacity: 0.15; transform: translateY(6px); }
  12%, 86% { opacity: 1; transform: translateY(0); }
  94%, 100% { opacity: 0.15; transform: translateY(6px); }
}
.p-content { animation: cardIn 12s ease-out infinite both; }
`;

  // Decorative mini 5-square bar in top-right
  const miniSquares = [1, 2, 3, 4, 3]
    .map(
      (lvl, i) =>
        `<rect x="${W - 106 + i * 15}" y="28" width="11" height="11" rx="2.5" fill="${t.squares[lvl]}"/>`
    )
    .join('');

  // Tag pills
  let tagX = 28;
  const tagPills = proj.tags
    .slice(0, 3)
    .map((tag) => {
      const pw = Math.max(58, tag.length * 9 + 24);
      const pill = `<rect x="${tagX}" y="156" width="${pw}" height="26" rx="7" fill="${t.cardAlt}" stroke="${t.border}" stroke-width="1"/>
  <text x="${tagX + pw / 2}" y="173" text-anchor="middle" font-size="12" font-weight="700" fill="${t.accent}">${esc(tag)}</text>`;
      tagX += pw + 10;
      return pill;
    })
    .join('\n  ');

  const delay = (0.2 + index * 0.25).toFixed(2);

  const body = `
${cardFrame(W, H, t)}
<g class="p-content rm-show" style="animation-delay:${delay}s">
  <rect x="28" y="24" width="28" height="22" rx="6" fill="${t.cardAlt}" stroke="${t.squares[3]}" stroke-width="1"/>
  <text x="42" y="39" text-anchor="middle" font-size="11" font-weight="700" fill="${t.accent}">0${index + 1}</text>
  <text x="68" y="41" font-size="19" font-weight="700" fill="${t.text}">${esc(proj.name)}</text>
  ${miniSquares}

  ${descLines
    .map(
      (line, li) =>
        `<text x="28" y="${84 + li * 24}" font-size="14" font-weight="400" fill="${t.secondary}">${esc(line)}</text>`
    )
    .join('\n  ')}

  <line x1="28" y1="138" x2="${W - 28}" y2="138" stroke="${t.border}" stroke-width="1"/>

  ${tagPills}

  <circle cx="${W - 122}" cy="169" r="5.5" fill="${langColor}"/>
  <text x="${W - 110}" y="173" font-size="12" font-weight="700" fill="${t.text}">${esc(proj.language)}</text>
</g>
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `${proj.name}: ${proj.description}`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 8. LINK CARDS (300 x 92 each, 23% width in README)
// ---------------------------------------------------------------------------
async function renderLinkCard(config, link, index, mode) {
  const t = config.theme[mode];
  const W = 300;
  const H = 92;

  const fontCss = await embedFonts(`${link.label} ${link.handle}`);
  const iconPath = getSimpleIconPath(link.icon) || fallbackLineIcon();
  const delay = (0.2 + index * 0.18).toFixed(2);

  const css = `
@keyframes linkIn {
  0%, 2% { opacity: 0.15; transform: scale(0.95); }
  11%, 86% { opacity: 1; transform: scale(1); }
  94%, 100% { opacity: 0.15; transform: scale(0.95); }
}
.lk {
  transform-box: fill-box;
  transform-origin: center;
  animation: linkIn 12s ease-out infinite both;
}
`;

  const body = `
${cardFrame(W, H, t)}
<g class="lk rm-show" style="animation-delay:${delay}s">
  <rect x="18" y="20" width="52" height="52" rx="12" fill="${t.cardAlt}" stroke="${t.squares[3]}" stroke-width="1.2"/>
  <g transform="translate(32, 34)">
    <path d="${iconPath}" fill="${t.accent}"/>
  </g>
  <text x="86" y="42" font-size="16" font-weight="700" fill="${t.text}">${esc(link.label)}</text>
  <text x="86" y="64" font-size="12" font-weight="400" fill="${t.secondary}">${esc(link.handle)}</text>
  <rect x="${W - 26}" y="20" width="8" height="8" rx="2" fill="${t.squares[3]}"/>
</g>
`;

  return wrapSvg({
    width: W,
    height: H,
    title: `${link.label} — ${link.handle}`,
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// 9. FOOTER CARD (1280 x 96) — git push origin main + square bar + done
// ---------------------------------------------------------------------------
async function renderFooter(config, mode) {
  const t = config.theme[mode];
  const W = 1280;
  const H = 96;
  const cmd = '$ git push origin main';
  const doneText = 'Everything up-to-date';
  const fontCss = await embedFonts(cmd + ' ' + doneText);

  const barCount = 30;
  const barX0 = 330;
  const barPitch = 20;
  const barSq = 15;

  const css = `
@keyframes barFill {
  0%, 4% { opacity: 0.12; }
  10%, 86% { opacity: 1; }
  94%, 100% { opacity: 0.12; }
}
@keyframes doneIn {
  0%, 24% { opacity: 0; }
  32%, 86% { opacity: 1; }
  94%, 100% { opacity: 0; }
}
.b-sq { animation: barFill 11s ease-out infinite both; }
.done-txt { animation: doneIn 11s ease-out infinite both; }
`;

  const bars = [];
  for (let i = 0; i < barCount; i++) {
    const x = barX0 + i * barPitch;
    const delay = (0.3 + i * 0.065).toFixed(2);
    const shade =
      i >= barCount - 5
        ? t.squares[4]
        : i >= barCount * 0.55
          ? t.squares[3]
          : i >= barCount * 0.25
            ? t.squares[2]
            : t.squares[1];
    bars.push(
      `<rect x="${x}" y="40" width="${barSq}" height="${barSq}" rx="3.5" fill="${t.squares[0]}"/>` +
        `<rect class="b-sq rm-show" x="${x}" y="40" width="${barSq}" height="${barSq}" rx="3.5" fill="${shade}" style="animation-delay:${delay}s"/>`
    );
  }

  const body = `
${cardFrame(W, H, t)}
<text x="36" y="53" font-size="16" font-weight="700" fill="${t.text}">${esc(cmd)}</text>
<g>${bars.join('')}</g>
<g class="done-txt rm-show">
  <rect x="964" y="42" width="11" height="11" rx="3" fill="${t.squares[4]}"/>
  <text x="986" y="53" font-size="15" font-weight="700" fill="${t.accent}">${esc(doneText)}</text>
</g>
`;

  return wrapSvg({
    width: W,
    height: H,
    title: 'git push origin main — Everything up-to-date',
    css,
    body,
    fontCss,
  });
}

// ---------------------------------------------------------------------------
// README.md generator
// ---------------------------------------------------------------------------
function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}" />
</picture>`;
}

function linkedPictureTag(name, alt, width, href) {
  return `<a href="${esc(href)}">
${pictureTag(name, alt, width)}
</a>`;
}

function buildReadme(config) {
  const projects = config.projects;
  const links = config.links;

  return `<p align="center">
${pictureTag('header', `${config.fullName} — ${config.role}`, '100%')}
</p>

<p align="center">
${pictureTag('about', `About ${config.fullName} — Git Log`, '100%')}
</p>

<p align="center">
${pictureTag('stack', `Tech Stack: ${config.stack.map((s) => s.name).join(', ')}`, '100%')}
</p>

<p align="center">
${pictureTag('stats', `${config.username} GitHub Stats`, '49%')}
${pictureTag('languages', `${config.username} Top Languages`, '49%')}
</p>

<p align="center">
${pictureTag('streak', `${config.username} Contribution Streak`, '100%')}
</p>

<p align="center">
${pictureTag('projects-heading', 'Featured Projects', '100%')}
</p>

<p align="center">
${linkedPictureTag('project-0', `${projects[0].name} — ${projects[0].description}`, '49%', projects[0].url)}
${linkedPictureTag('project-1', `${projects[1].name} — ${projects[1].description}`, '49%', projects[1].url)}
</p>

<p align="center">
${linkedPictureTag('project-2', `${projects[2].name} — ${projects[2].description}`, '49%', projects[2].url)}
${linkedPictureTag('project-3', `${projects[3].name} — ${projects[3].description}`, '49%', projects[3].url)}
</p>

<p align="center">
${links
  .map((l, i) => linkedPictureTag(`link-${i}`, `${l.label} (${l.handle})`, '23%', l.url))
  .join('\n')}
</p>

<p align="center">
${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>
`;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const [configRaw, regBuf, boldBuf] = await Promise.all([
    fs.readFile(CONFIG_PATH, 'utf8'),
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH),
  ]);
  fontRegularBuf = regBuf;
  fontBoldBuf = boldBuf;

  const config = JSON.parse(configRaw);
  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
    data.isSample = false;
    console.log(`Loaded live GitHub data from ${DATA_PATH}`);
  } catch {
    data = buildSampleData(config.username);
    console.log('No profile/data/github.json found — rendering with sample data.');
  }

  const portrait = await loadPortraitGrid();
  await fs.mkdir(CARDS_DIR, { recursive: true });

  const jobs = [];
  for (const mode of ['dark', 'light']) {
    jobs.push(['header', mode, renderHeader(config, portrait, mode)]);
    jobs.push(['about', mode, renderAbout(config, mode)]);
    jobs.push(['stack', mode, renderStack(config, mode)]);
    jobs.push(['stats', mode, renderStats(config, data, mode)]);
    jobs.push(['languages', mode, renderLanguages(config, data, mode)]);
    jobs.push(['streak', mode, renderStreak(config, data, mode)]);
    jobs.push(['projects-heading', mode, renderProjectsHeading(config, mode)]);
    config.projects.forEach((p, idx) => {
      jobs.push([`project-${idx}`, mode, renderProjectCard(config, p, idx, mode)]);
    });
    config.links.forEach((l, idx) => {
      jobs.push([`link-${idx}`, mode, renderLinkCard(config, l, idx, mode)]);
    });
    jobs.push(['footer', mode, renderFooter(config, mode)]);
  }

  for (const [name, mode, promise] of jobs) {
    const svg = await promise;
    const outPath = path.join(CARDS_DIR, `${name}-${mode}.svg`);
    await fs.writeFile(outPath, svg, 'utf8');
  }

  const readme = buildReadme(config);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`Rendered ${jobs.length} SVG cards to ${CARDS_DIR} and updated README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
