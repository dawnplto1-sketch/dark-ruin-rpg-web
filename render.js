'use strict';
/* ============================================================
   검은 성터 연대기 — 렌더링 (쿼터뷰 아이소메트릭 캔버스)
   ============================================================ */

/* ---------- 스프라이트 캐시 ---------- */
const SPR_CACHE = {};
function getSprite(name, flip) {
  const key = name + (flip ? '_f' : '');
  if (SPR_CACHE[key]) return SPR_CACHE[key];
  const sp = SPRITES[name];
  const w = Math.max(...sp.rows.map(r => r.length)), h = sp.rows.length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    const row = sp.rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = sp.pal[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(flip ? (w - 1 - x) : x, y, 1, 1);
    }
  }
  c._w = w; c._h = h;
  SPR_CACHE[key] = c;
  return c;
}

function hash2(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 10000) / 10000;
}
function poly(g, pts, fill, stroke, lw) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
}
function ell(g, x, y, rx, ry, fill, stroke, lw) {
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
}

/* ---------- 지면 타일 테마 ---------- */
const THEMES = {
  town: {
    base: { '.': ['#55603a', '#4c5733', '#5d6a40'], ',': ['#6b573e', '#75614a', '#5f4c35'], '=': ['#7d7768', '#736d5f', '#857f70'], ';': ['#4e5c35', '#45522f', '#57663b'] },
    seam: '#565045', crack: '#494439', moss: '#5a6a45', blade: '#6f7d4c', bladeD: '#3d4728', flower: '#d8c27a', speck: '#4a3b29'
  },
  meadow: {
    base: { '.': ['#4c5f36', '#445631', '#55693c'], ',': ['#66543c', '#705d45', '#5a4934'], '~': ['#274650', '#2f525c', '#223d46'], ';': ['#4a5f33', '#41552e', '#54693a'] },
    seam: '#3c4a2c', crack: '#37422a', moss: '#5f7345', blade: '#6d8751', bladeD: '#33431f', flower: '#e0cf8a', speck: '#4a3b29'
  },
  dungeon1: {
    base: { '=': ['#4b4640', '#443f39', '#524c45'], 'c': ['#464039', '#403a34', '#4d4740'], 'm': ['#474738', '#424233', '#4e4e3e'] },
    seam: '#2c2823', crack: '#221f1b', moss: '#3f4c31', blade: '#4a5a3a', flower: '#8a8a6a', speck: '#35312c'
  },
  dungeon2: {
    base: { '=': ['#443c44', '#3d353d', '#4b424b'], 'c': ['#3e363e', '#383038', '#463d46'], 'm': ['#414038', '#3b3a33', '#48473e'] },
    seam: '#241f25', crack: '#1a161b', moss: '#3d4a30', blade: '#4a5a3a', flower: '#8a8a6a', speck: '#2e282f'
  },
  /* ---------- 신규 4개 지역 테마 ---------- */
  wasteland: {
    base: {
      '.': ['#6a3c2a', '#74422e', '#603626'], ',': ['#8a5c40', '#95654a', '#7e5238'], ';': ['#754634', '#6b3f2e', '#7f4e3a'],
      'x': ['#5a3024', '#663a2a', '#512a20'], 'a': ['#7a6458', '#706058', '#84706a'], '=': ['#7a5a48', '#6e5040', '#856450']
    },
    seam: '#4a3024', crack: '#2e1812', moss: '#6a4a36', blade: '#8a6a4a', bladeD: '#44281c', flower: '#d8a85a', speck: '#9a6a4a',
    glow: '#ff7a3a', ash: '#b0a49a'
  },
  frostfield: {
    base: {
      '.': ['#c7d6e2', '#bfd0dd', '#d2e0eb'], ',': ['#aac6d8', '#9fbbce', '#b6d0e0'], ';': ['#d6e4ee', '#cbdce8', '#e0ecf4'],
      'i': ['#8fc4dc', '#82b6cf', '#9dcee4'], '=': ['#9cb6c8', '#8fa9bc', '#a8c1d2']
    },
    seam: '#7e9ab0', crack: '#6d8ba3', moss: '#b8cfe0', blade: '#eef7ff', bladeD: '#a8c2d6', flower: '#ffffff', speck: '#7e9ab0',
    glow: '#bfe8ff', ice: '#d8f0ff'
  },
  lavacave: {
    base: {
      '=': ['#2e2628', '#332a2c', '#282123'], 'c': ['#282022', '#2c2426', '#241d1f'],
      'l': ['#3a1e18', '#34201c', '#42221a'], 'v': ['#2a1c22', '#301e24', '#261a20']
    },
    seam: '#181214', crack: '#0e0a0c', moss: '#3a2622', blade: '#4a3a3a', bladeD: '#2a2022', flower: '#ff7a3a', speck: '#3a3032',
    glow: '#ff7a3a'
  },
  abyss: {
    base: {
      '=': ['#3f3450', '#463a59', '#392f49'], 'q': ['#5a4670', '#624d7a', '#544168'],
      'c': ['#352b45', '#3b304c', '#30273f'], 'y': ['#3a2c52', '#41325c', '#342748']
    },
    seam: '#241c30', crack: '#1a1424', moss: '#43356a', blade: '#5a4a7a', bladeD: '#332a44', flower: '#b89aff', speck: '#4a3f60',
    glow: '#b070ff'
  },
  bossarena: {
    base: {
      '=': ['#3a2d30', '#433230', '#32262a'], 'c': ['#2e2326', '#35282b', '#291f22'],
      'y': ['#40242b', '#482830', '#381f26']
    },
    seam: '#1b1315', crack: '#110b0d', moss: '#4a2c2c', blade: '#4c3c3e', bladeD: '#2a1f21', flower: '#ff8a6a', speck: '#3c2d2f',
    glow: '#ff6a4a'
  }
};

function groundCharOf(zone, tx, ty, c) {
  const th = THEMES[zone.theme];
  if (zone.indoor) {
    if (c === '#') return null;
    if (th.base[c]) return c;
    if (c === 'P') return th.base['c'] ? 'c' : '=';
    // 설비/기둥 등은 바닥 위에 놓인다
    return hash2(tx, ty, 3) < 0.5 ? '=' : 'c';
  }
  if (th.base[c]) return c;
  if (c === 'P') return '=';
  return '.';
}

function drawGroundTile(g, tx, ty, ch, zone) {
  const cx = OX + (tx - ty) * TILE_W / 2;
  const cy = OY + (tx + ty + 1) * TILE_H / 2;
  paintGroundTile(g, cx, cy, tx, ty, ch, zone);
}
/* 타일 한 장을 (cx, cy) 중심에 그린다. 아틀라스 캐시에서도 같은 함수를 쓴다. */
function paintGroundTile(g, cx, cy, tx, ty, ch, zone) {
  const th = THEMES[zone.theme];
  const h1 = hash2(tx, ty, 1), h2 = hash2(tx, ty, 2), h3 = hash2(tx, ty, 7);
  const cols = th.base[ch] || th.base['.'] || th.base['='] || ['#444'];
  const col = cols[Math.floor(h1 * cols.length) % cols.length];
  const pathD = () => { g.beginPath(); g.moveTo(cx, cy - 16.5); g.lineTo(cx + 32.5, cy); g.lineTo(cx, cy + 16.5); g.lineTo(cx - 32.5, cy); g.closePath(); };
  pathD(); g.fillStyle = col; g.fill();

  g.save(); pathD(); g.clip();
  const R = (k) => hash2(tx * 13 + k, ty * 7 + k, 91);
  if (ch === '.' || ch === ';' || ch === 'r') {
    const n = ch === ';' ? 10 : 5;
    for (let i = 0; i < n; i++) {
      const rx = cx + (R(i) - 0.5) * 46, ry = cy + (R(i + 20) - 0.5) * 20;
      g.strokeStyle = R(i + 40) < 0.5 ? th.blade : th.bladeD;
      g.globalAlpha = 0.7;
      g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + (R(i + 60) - 0.5) * 3, ry - (ch === ';' ? 5 + R(i + 80) * 3 : 3));
      g.stroke(); g.globalAlpha = 1;
    }
    if (h3 < 0.10) { g.fillStyle = th.flower; g.fillRect(cx + (h2 - 0.5) * 30, cy + (h1 - 0.5) * 12, 2, 2); }
    if (h3 > 0.94) { g.fillStyle = '#6b6a60'; g.fillRect(cx + (h2 - 0.5) * 26, cy + (h1 - 0.5) * 10, 4, 3); }
  } else if (ch === ',') {
    for (let i = 0; i < 7; i++) {
      g.fillStyle = R(i) < 0.5 ? th.speck : '#85715a';
      g.globalAlpha = 0.55;
      g.fillRect(cx + (R(i + 10) - 0.5) * 46, cy + (R(i + 30) - 0.5) * 20, 2 + R(i + 50) * 2, 1.5);
      g.globalAlpha = 1;
    }
  } else if (ch === '=' || ch === 'c' || ch === 'm' || ch === 'q') {
    // 석재 판: 안쪽 이음매
    g.strokeStyle = th.seam; g.lineWidth = 1.4; g.globalAlpha = 0.8;
    g.beginPath(); g.moveTo(cx, cy - 12.5); g.lineTo(cx + 24.5, cy); g.lineTo(cx, cy + 12.5); g.lineTo(cx - 24.5, cy); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(cx - 24.5, cy); g.lineTo(cx - 32, cy - 0.5); g.moveTo(cx + 24.5, cy); g.lineTo(cx + 32, cy - 0.5); g.stroke();
    g.globalAlpha = 1;
    if (h2 < 0.45) { // 균열
      g.strokeStyle = th.crack; g.lineWidth = 1.2; g.beginPath();
      let px = cx + (h1 - 0.5) * 20, py = cy + (h3 - 0.5) * 8;
      g.moveTo(px, py);
      for (let i = 0; i < 3; i++) { px += (R(i) - 0.5) * 18; py += (R(i + 5) - 0.5) * 8; g.lineTo(px, py); }
      g.stroke();
    }
    if (ch === 'c' && h3 < 0.7) {
      g.strokeStyle = th.crack; g.lineWidth = 1.6; g.beginPath();
      g.moveTo(cx - 10 + h1 * 8, cy - 4); g.lineTo(cx + 2, cy + 1); g.lineTo(cx + 6, cy + 6); g.lineTo(cx + 16, cy + 4); g.stroke();
    }
    if (ch === 'm' || (zone.indoor && h3 > 0.86)) { // 이끼
      g.fillStyle = th.moss; g.globalAlpha = 0.55;
      ell(g, cx + (h1 - 0.5) * 26, cy + (h2 - 0.5) * 9, 7 + h3 * 6, 3 + h3 * 2, th.moss);
      g.globalAlpha = 1;
    }
    if (zone.indoor && h3 > 0.96) { // 뼈조각
      g.fillStyle = '#b9b19a'; g.fillRect(cx - 3, cy + 1, 6, 1.5); g.fillRect(cx + 3, cy - 1, 2, 2);
    }
    if (ch === 'q' && h1 < 0.4) { // 자수정 대리석 반짝임
      g.fillStyle = hexA(th.glow || '#b070ff', 0.55);
      g.fillRect(cx - 4 + h2 * 9, cy - 2, 2.5, 2.5); g.fillRect(cx + 3 - h3 * 7, cy + 2, 2, 2);
    }
  } else if (ch === '~') {
    g.strokeStyle = 'rgba(200,230,235,.28)'; g.lineWidth = 1.4;
    for (let i = 0; i < 2; i++) {
      const ox = cx + (R(i) - 0.5) * 30, oy = cy + (R(i + 9) - 0.5) * 10;
      g.beginPath(); g.arc(ox, oy, 6 + R(i + 4) * 6, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    }
    g.fillStyle = 'rgba(20,40,46,.5)';
    g.fillRect(cx - 30, cy - 15.5, 60, 2);
  } else if (ch === 'x' || ch === 'l') {
    // 균열 지형(황무지 'x') / 용암빛 균열(용암 동굴 'l') — 바닥 연출, 통행 가능
    const glow = th.glow || '#ff7a3a';
    const isLava = ch === 'l';
    g.strokeStyle = th.crack; g.lineWidth = 1.8; g.beginPath();
    let px = cx - 15 + h1 * 9, py = cy - 4;
    g.moveTo(px, py);
    for (let i = 0; i < 4; i++) { px += 5 + R(i) * 7; py += (R(i + 5) - 0.5) * 10; g.lineTo(px, py); }
    g.stroke();
    g.save(); g.globalCompositeOperation = 'lighter';
    ell(g, cx, cy, isLava ? 24 : 18, isLava ? 11 : 8, hexA(glow, isLava ? 0.20 : 0.07));
    g.strokeStyle = hexA(glow, isLava ? 0.85 : 0.34); g.lineWidth = isLava ? 2.1 : 1.3;
    g.beginPath(); g.moveTo(cx - 12 + h1 * 8, cy - 2); g.lineTo(cx - 2, cy + 2); g.lineTo(cx + 8, cy - 1); g.lineTo(cx + 15, cy + 3); g.stroke();
    if (isLava) {
      g.strokeStyle = 'rgba(255,214,130,0.92)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(cx - 10 + h1 * 6, cy); g.lineTo(cx - 1, cy + 2.5); g.lineTo(cx + 7, cy); g.stroke();
      g.fillStyle = 'rgba(255,150,60,0.55)';
      g.fillRect(cx - 4 + h2 * 20, cy - 2 + h3 * 4, 2.4, 2.4);
    }
    g.restore();
  } else if (ch === 'a') {
    // 잿빛 재 더미 패치
    g.globalAlpha = 0.5; ell(g, cx + (h1 - 0.5) * 10, cy + (h2 - 0.5) * 4, 14 + h3 * 8, 5 + h3 * 2, th.ash || '#a89a90');
    g.globalAlpha = 0.38;
    g.fillStyle = th.ash || '#a89a90';
    for (let i = 0; i < 6; i++) g.fillRect(cx + (R(i) - 0.5) * 36, cy + (R(i + 10) - 0.5) * 14, 2, 1.5);
    g.globalAlpha = 1;
  } else if (ch === 'i') {
    // 얼음/빙판 바닥 — 유리질 광택과 푸른 기운
    g.fillStyle = hexA(th.ice || '#d8f0ff', 0.16); ell(g, cx, cy, 27, 12, hexA(th.ice || '#d8f0ff', 0.16));
    g.strokeStyle = 'rgba(235,248,255,.6)'; g.lineWidth = 1.2; g.beginPath();
    g.moveTo(cx - 16 + h1 * 10, cy - 3); g.lineTo(cx - 4, cy + 2); g.lineTo(cx + 8, cy - 2); g.lineTo(cx + 18, cy + 3); g.stroke();
    g.strokeStyle = 'rgba(110,160,200,.42)'; g.lineWidth = 1; g.beginPath();
    g.moveTo(cx - 8 + h2 * 12, cy + 4); g.lineTo(cx + 2, cy + 1); g.lineTo(cx + 12, cy + 5); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(cx - 10 + h2 * 20, cy - 2 + h3 * 4, 3, 2);
    g.fillStyle = 'rgba(120,175,210,.30)'; ell(g, cx + (h1 - 0.5) * 20, cy + (h2 - 0.5) * 8, 10, 4, 'rgba(120,175,210,.30)');
  } else if (ch === 'v' || ch === 'y') {
    // 발광 룬(용암 동굴 'v' 붉은 룬 / 심연의 신전 'y' 보랏빛 마법진 룬) — 바닥 연출, 통행 가능
    const glow = th.glow || '#b070ff';
    g.save(); g.globalCompositeOperation = 'lighter';
    ell(g, cx, cy, 27, 12, hexA(glow, 0.12));
    g.restore();
    g.strokeStyle = hexA(glow, 0.85); g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 13, cy); g.lineTo(cx, cy + 9); g.lineTo(cx - 13, cy); g.closePath(); g.stroke();
    g.strokeStyle = hexA(glow, 0.55); g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(cx, cy, 8, 4, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = hexA(glow, 0.85);
    g.fillRect(cx - 1.5, cy - 5, 3, 10); g.fillRect(cx - 6, cy - 1.5, 12, 3);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; g.fillRect(cx + Math.cos(a) * 17 - 1.5, cy + Math.sin(a) * 8 - 1.5, 3, 3); }
  }
  g.restore();
}

/* ---------- 지역 정적 지면 렌더 ---------- */
/* 지면 타일 아틀라스: (테마, 타일문자)마다 변형 12종을 한 번만 그려 두고
   큰 바닥 캔버스에는 drawImage로 빠르게 깐다. (타일당 path/clip 반복 제거) */
const GROUND_TILE_ATLAS = {};
const GROUND_TILE_VARIANTS = 12;
const GROUND_TILE_W = 72, GROUND_TILE_H = 40, GROUND_TILE_AX = 36, GROUND_TILE_AY = 20;
function groundTileAtlas(theme, ch, zone) {
  const key = theme + ':' + ch;
  if (GROUND_TILE_ATLAS[key]) return GROUND_TILE_ATLAS[key];
  const seeds = [];
  for (let ty = 0; ty < 80 && seeds.length < GROUND_TILE_VARIANTS; ty++) {
    for (let tx = 0; tx < 80 && seeds.length < GROUND_TILE_VARIANTS; tx++) {
      const v = Math.floor(hash2(tx, ty, 55) * GROUND_TILE_VARIANTS) % GROUND_TILE_VARIANTS;
      if (seeds[v] === undefined) seeds[v] = [tx, ty];
    }
  }
  const tiles = [];
  for (let v = 0; v < GROUND_TILE_VARIANTS; v++) {
    const sd = seeds[v] || [0, 0];
    const tc = document.createElement('canvas');
    tc.width = GROUND_TILE_W; tc.height = GROUND_TILE_H;
    const tg = tc.getContext('2d');
    paintGroundTile(tg, GROUND_TILE_AX, GROUND_TILE_AY, sd[0], sd[1], ch, zone);
    tiles.push(tc);
  }
  GROUND_TILE_ATLAS[key] = tiles;
  return tiles;
}
let groundBuildSeq = 0;
/* 시작 직후 첫 프레임을 막지 않도록 바닥 캔버스 생성을 유휴 시간으로 미룬다 */
function scheduleGroundBuild(z) {
  if (!z || z.groundCanvas || z._groundScheduled) return;
  z._groundScheduled = true;
  const run = () => {
    z._groundScheduled = false;
    if (!z || z.groundCanvas) return;
    if (typeof zone !== 'undefined' && zone && zone !== z) return;
    try { z.groundCanvas = buildGroundCanvas(z); } catch (e) { }
  };
  if (typeof window !== 'undefined' && window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 200 });
  else setTimeout(run, 24);
}
function buildGroundCanvas(zone) {
  const w = zone.w, h = zone.h;
  OX = h * TILE_W / 2 + 48;
  OY = 32;
  const cw = (w + h) * TILE_W / 2 + 96;
  const chh = (w + h) * TILE_H / 2 + 112;
  const c = document.createElement('canvas'); c.width = cw; c.height = chh;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (zone.indoor) { g.fillStyle = '#0c0a09'; g.fillRect(0, 0, cw, chh); }
  else { g.fillStyle = '#191510'; g.fillRect(0, 0, cw, chh); }
  const theme = zone.theme, V = GROUND_TILE_VARIANTS;
  // 위→아래 정렬로 그리면 경계 이음매가 자연스럽다
  for (let d = 0; d <= (w - 1) + (h - 1); d++) {
    for (let tx = Math.max(0, d - (h - 1)); tx <= Math.min(w - 1, d); tx++) {
      const ty = d - tx;
      const ch = groundCharOf(zone, tx, ty, zone.grid[ty][tx]);
      if (!ch) continue;
      const tiles = groundTileAtlas(theme, ch, zone);
      const v = Math.floor(hash2(tx, ty, 55) * V) % V;
      const cx = OX + (tx - ty) * TILE_W / 2;
      const cy = OY + (tx + ty + 1) * TILE_H / 2;
      g.drawImage(tiles[v], cx - GROUND_TILE_AX, cy - GROUND_TILE_AY);
    }
  }
  // 회복 샘터(마을 광장): 이동을 막는 오브젝트 없이 은은한 물빛 룬만 바닥에 그린다
  if (zone.fountain) {
    const [fx, fy] = project(zone.fountain.fx, zone.fountain.fy);
    g.save();
    const gr = g.createRadialGradient(fx, fy, 2, fx, fy, 56);
    gr.addColorStop(0, 'rgba(150,228,238,.42)');
    gr.addColorStop(0.55, 'rgba(110,190,205,.18)');
    gr.addColorStop(1, 'rgba(110,190,205,0)');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(fx, fy, 56, 28, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(170,235,245,.55)'; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(fx, fy, 30, 15, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(200,246,250,.35)'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(fx, fy, 18, 9, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
  return c;
}

/* ---------- 장식물(높이 있는 정적 오브젝트) 캔버스 ---------- */
const PROP_CACHE = {};
function makePropCanvas(kind, theme, extra) {
  const key = kind + '_' + theme + '_' + (extra || '');
  if (PROP_CACHE[key]) return PROP_CACHE[key];
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  let ax = 40, ay = 76;
  if (kind === 'wall' || kind === 'hw') {
    c.width = 80; c.height = 100; ax = 40; ay = 76;
    const isHw = kind === 'hw';
    const H = isHw ? 46 : (theme === 'town' ? 38 : 42);
    const cols = isHw ? { top: '#7a6c58', l: '#4e4335', r: '#5f5242', line: '#332a20' }
      : theme === 'town' ? { top: '#7b7162', l: '#5a5246', r: '#6a6153', line: '#3f3930' }
        : theme === 'dungeon2' ? { top: '#4a4149', l: '#2e282f', r: '#3b333c', line: '#211c22' }
          : theme === 'lavacave' ? { top: '#4a3432', l: '#241a19', r: '#332423', line: '#150e0e' }
            : theme === 'abyss' ? { top: '#57466c', l: '#2f2540', r: '#3e3154', line: '#1c1528' }
              : theme === 'bossarena' ? { top: '#4a383a', l: '#241b1d', r: '#332629', line: '#140e10' }
              : { top: '#4d4840', l: '#302c27', r: '#3d3832', line: '#211d19' };
    const N = [ax, ay - 16 - H], E = [ax + 32, ay - H], S = [ax, ay + 16 - H], W = [ax - 32, ay - H];
    poly(g, [W, S, [ax, ay + 16], [ax - 32, ay]], cols.l, cols.line, 1);
    poly(g, [S, E, [ax + 32, ay], [ax, ay + 16]], cols.r, cols.line, 1);
    poly(g, [N, E, S, W], cols.top, cols.line, 1);
    // 벽돌 줄눈
    g.strokeStyle = cols.line; g.lineWidth = 1; g.globalAlpha = 0.75;
    for (let i = 1; i <= 2; i++) {
      const dy = H * i / 3;
      g.beginPath(); g.moveTo(ax - 32, ay - dy); g.lineTo(ax, ay + 16 - dy);
      g.moveTo(ax, ay + 16 - dy); g.lineTo(ax + 32, ay - dy); g.stroke();
    }
    g.globalAlpha = 0.6;
    g.beginPath(); g.moveTo(ax - 16, ay - 16 - H + H * 1 / 3 + 4); g.lineTo(ax - 16, ay + 8 - 8); g.stroke();
    g.globalAlpha = 1;
    // 윗면 하이라이트
    g.strokeStyle = 'rgba(255,238,205,.16)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(W[0], W[1]); g.lineTo(N[0], N[1]); g.lineTo(E[0], E[1]); g.stroke();
    if (isHw) { // 목재 골조
      g.strokeStyle = '#3a2c1e'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(ax - 16, ay - 16 - H + 4); g.lineTo(ax - 16, ay + 8); g.moveTo(ax + 16, ay - H - 8); g.lineTo(ax + 16, ay + 8); g.stroke();
      g.strokeStyle = '#3a2c1e'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(ax - 32 + 4, ay - 8); g.lineTo(ax - 4, ay + 8); g.stroke();
    }
    if (!isHw && theme !== 'town' && hash2(ax, ay, 5) < 0.7) {
      g.fillStyle = 'rgba(63,76,49,.55)'; ell(g, ax - 20, ay + 8, 10, 4, 'rgba(63,76,49,.55)');
    }
  } else if (kind === 'tree') {
    c.width = 96; c.height = 124; ax = 48; ay = 100;
    ell(g, 48, 100, 24, 9, 'rgba(0,0,0,.36)');
    if (theme === 'frostfield') {
      // 서리 덮인 설원 소나무
      g.fillStyle = '#4a5a68'; g.fillRect(44, 62, 8, 40);
      g.fillStyle = '#33424e'; g.fillRect(49, 62, 3, 40);
      const snowBlobs = [[48, 44, 22], [34, 56, 15], [62, 56, 15], [40, 34, 14], [58, 35, 14], [48, 24, 13]];
      for (const [x, y, r] of snowBlobs) { ell(g, x, y + 4, r, r * 0.92, '#1f3642'); }
      for (const [x, y, r] of snowBlobs) { ell(g, x - 1, y, r - 1.5, r * 0.9, '#2f5360'); }
      for (const [x, y, r] of [[42, 32, 11], [54, 42, 12], [34, 50, 8], [62, 50, 8], [46, 20, 8]]) ell(g, x, y, r, r * 0.8, '#4f7a86');
      for (const [x, y, r] of [[48, 20, 10], [40, 29, 9], [57, 30, 9], [47, 39, 11], [34, 50, 7], [62, 50, 7]]) ell(g, x, y - 3, r, r * 0.62, '#d8eaf5');
      for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#f0f8ff' : '#8fb5c8'; g.fillRect(22 + hash2(i, 1, 4) * 52, 18 + hash2(i, 2, 4) * 46, 2.5, 2.5); }
    } else {
    g.fillStyle = '#4a3521'; g.fillRect(44, 62, 8, 40);
    g.fillStyle = '#352516'; g.fillRect(49, 62, 3, 40);
    g.fillStyle = '#4a3521'; g.fillRect(38, 76, 22, 4);
    const blobs = [[48, 44, 22], [34, 56, 15], [62, 56, 15], [40, 34, 14], [58, 35, 14], [48, 24, 13]];
    for (const [x, y, r] of blobs) { ell(g, x, y + 4, r, r * 0.92, '#243420'); }
    for (const [x, y, r] of blobs) { ell(g, x - 1, y, r - 1.5, r * 0.9, '#33482c'); }
    for (const [x, y, r] of [[42, 32, 11], [54, 42, 12], [34, 50, 8], [62, 50, 8], [46, 20, 8]]) ell(g, x, y, r, r * 0.8, '#47633a');
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#5a7a48' : '#263f23'; g.fillRect(22 + hash2(i, 1, 4) * 52, 18 + hash2(i, 2, 4) * 46, 2.5, 2.5); }
    }
  } else if (kind === 'rock') {
    c.width = 76; c.height = 68; ax = 38; ay = 54;
    const rp = theme === 'wasteland' ? { main: '#7a4a36', line: '#3a2218', hi: '#9a6448', sh: '#5a3426', top: '#a87050', tuft: 'rgba(210,140,80,.5)' }
      : theme === 'frostfield' ? { main: '#7f97ac', line: '#33485a', hi: '#a9c2d6', sh: '#5f7a90', top: '#d8e8f4', tuft: 'rgba(225,240,250,.75)' }
      : { main: '#5c5a55', line: '#2f2d2a', hi: '#76746d', sh: '#46443f', top: '#4d4b47', tuft: 'rgba(90,106,69,.6)' };
    ell(g, 38, 54, 22, 8, 'rgba(0,0,0,.34)');
    poly(g, [[18, 52], [24, 34], [36, 22], [50, 26], [60, 42], [56, 54], [36, 58]], rp.main, rp.line, 1.4);
    poly(g, [[24, 34], [36, 22], [50, 26], [42, 36], [30, 40]], rp.hi);
    poly(g, [[50, 26], [60, 42], [56, 54], [44, 46]], rp.sh);
    g.fillStyle = rp.tuft; g.fillRect(26, 46, 10, 3);
    if (theme === 'frostfield') { g.fillStyle = '#eef7ff'; g.fillRect(34, 24, 13, 4); g.fillRect(26, 35, 7, 3); }
    if (theme === 'wasteland') { g.fillStyle = 'rgba(50,26,18,.55)'; g.fillRect(38, 34, 8, 2); g.fillRect(44, 44, 10, 2); }
  } else if (kind === 'coffin') {
    c.width = 84; c.height = 90; ax = 42; ay = 78;
    ell(g, 42, 78, 24, 9, 'rgba(0,0,0,.36)');
    const H = 16;
    const N = [42, 78 - 16 - H], E = [74, 78 - H], S = [42, 78 + 16 - H], W = [10, 78 - H];
    poly(g, [W, S, [42, 78 + 16], [10, 78]], '#3c3832', '#1e1b18');
    poly(g, [S, E, [74, 78], [42, 78 + 16]], '#4d4841', '#1e1b18');
    poly(g, [N, E, S, W], '#666057', '#2a2622');
    poly(g, [[42, 60 - H], [64, 78 - H], [42, 96 - H], [20, 78 - H]], '#746d62', '#3a352f');
    // 십자 문양
    g.fillStyle = '#3a352f'; g.fillRect(40, 78 - H - 7, 4, 14); g.fillRect(35, 78 - H - 3, 14, 4);
    g.fillStyle = 'rgba(63,76,49,.55)'; g.fillRect(14, 70, 12, 3);
  } else if (kind === 'pillar') {
    c.width = 76; c.height = 126; ax = 38; ay = 102;
    ell(g, 38, 102, 20, 8, 'rgba(0,0,0,.36)');
    // 기단
    poly(g, [[16, 102], [38, 90], [60, 102], [38, 114]], '#57524a', '#2a2622');
    poly(g, [[16, 96], [38, 84], [60, 96], [38, 108]], '#6a645a', '#2a2622');
    poly(g, [[16, 96], [38, 108], [38, 114], [16, 102]], '#453f38');
    poly(g, [[60, 96], [38, 108], [38, 114], [60, 102]], '#514b43');
    // 기둥 몸체
    const top = 30, bot = 90;
    g.fillStyle = '#5e584f'; g.fillRect(30, top, 16, bot - top);
    g.fillStyle = '#453f38'; g.fillRect(30, top, 5, bot - top);
    g.fillStyle = '#746d62'; g.fillRect(41, top, 5, bot - top);
    g.fillStyle = 'rgba(30,26,22,.65)';
    for (let y = top + 8; y < bot; y += 12) { g.fillRect(30, y, 16, 1.5); }
    // 부러진 윗면
    poly(g, [[30, 30], [34, 22], [42, 26], [46, 18], [46, 30]], '#716a5f', '#2a2622');
    ell(g, 38, 92, 16, 4, 'rgba(63,76,49,.55)');
  } else if (kind === 'brazier') {
    c.width = 76; c.height = 100; ax = 38; ay = 80;
    ell(g, 38, 80, 18, 7, 'rgba(0,0,0,.35)');
    g.strokeStyle = '#26221e'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(38, 66); g.lineTo(24, 82); g.moveTo(38, 66); g.lineTo(52, 82); g.moveTo(38, 66); g.lineTo(38, 86); g.stroke();
    // 화로 그릇
    ell(g, 38, 60, 17, 7, '#3b342d', '#1a1613', 1.4);
    ell(g, 38, 58, 14, 5, '#221a14');
    ell(g, 38, 58, 11, 4, '#7a3a1c');
    g.fillStyle = '#d8752c'; g.fillRect(32, 55, 4, 3); g.fillRect(40, 56, 5, 3);
  } else if (kind === 'stall' || kind === 'forge') {
    c.width = 180; c.height = 170; ax = 90; ay = 128;
    ell(g, 90, 128, 64, 26, 'rgba(0,0,0,.34)');
    if (kind === 'stall') {
      // 기둥 4개
      const posts = [[38, 124], [72, 144], [108, 144], [142, 124]];
      g.fillStyle = '#4a3320';
      for (const [x, y] of [[44, 118], [88, 142], [136, 118], [92, 98]]) { g.fillRect(x - 2, y - 56, 4, 56); }
      // 진열대
      poly(g, [[44, 112], [88, 134], [136, 112], [92, 90]], '#6b4a2c', '#3a2817', 1.4);
      poly(g, [[44, 112], [88, 134], [88, 144], [44, 122]], '#4e351f', '#3a2817');
      poly(g, [[136, 112], [88, 134], [88, 144], [136, 122]], '#5a3d25', '#3a2817');
      // 물건 상자
      g.fillStyle = '#8a6236'; g.fillRect(60, 100, 12, 9); g.fillStyle = '#c33a34'; g.fillRect(80, 106, 8, 9); g.fillStyle = '#3f6fb8'; g.fillRect(98, 104, 9, 10); g.fillStyle = '#b9a06a'; g.fillRect(114, 98, 10, 9);
      // 차양 천막 (줄무늬)
      const ax2 = 90, topY = 46, botY = 70;
      for (let i = 0; i < 6; i++) {
        const x0 = 30 + i * 20;
        g.fillStyle = i % 2 ? '#c9b48a' : '#9c3a30';
        poly(g, [[x0, topY - (i < 3 ? 0 : 0)], [x0 + 20, topY], [x0 + 24, botY], [x0 + 2, botY + 4]], i % 2 ? '#c9b48a' : '#9c3a30', '#4a241c', 1);
      }
      // 차양 기둥 꼭대기
      g.fillStyle = '#3a2817'; g.fillRect(30, 68, 4, 22); g.fillRect(146, 68, 4, 22);
      g.fillStyle = '#2a1d10'; g.fillRect(28, 44, 6, 6); g.fillRect(144, 44, 6, 6);
    } else {
      // 대장장이 대장간: 석조 화덕 + 모루 + 굴뚝
      poly(g, [[30, 108], [70, 86], [104, 104], [64, 126]], '#5a544c', '#26221e', 1.4);
      poly(g, [[30, 108], [64, 126], [64, 140], [30, 122]], '#3c3730', '#26221e');
      poly(g, [[104, 104], [64, 126], [64, 140], [104, 118]], '#4a443c', '#26221e');
      poly(g, [[30, 108], [70, 86], [104, 104], [90, 112], [70, 100], [44, 114]], '#6c655a');
      // 아궁이 입구
      poly(g, [[46, 114], [58, 108], [58, 122], [46, 128]], '#1a120c', '#26221e');
      // 굴뚝
      poly(g, [[64, 82], [84, 72], [92, 78], [92, 44], [76, 34], [64, 40], [64, 50], [76, 44], [84, 50], [84, 76], [72, 82]], '#4e4840', '#26221e', 1.4);
      // 모루
      poly(g, [[118, 118], [132, 108], [146, 116], [132, 126]], '#34343a', '#141418', 1.2);
      g.fillStyle = '#2a2a30'; g.fillRect(126, 124, 12, 10);
      g.fillStyle = '#8a8a96'; g.fillRect(122, 112, 18, 4);
      g.fillStyle = '#5a4a38'; g.fillRect(104, 126, 12, 10);
      g.fillStyle = '#7a6a52'; g.fillRect(104, 118, 4, 18);
    }
  } else if (kind === 'fountain') {
    c.width = 190; c.height = 168; ax = 95; ay = 128;
    ell(g, 95, 128, 70, 30, 'rgba(0,0,0,.36)');
    // 바깥 통
    ell(g, 95, 122, 64, 28, '#5a544b', '#26221e', 1.6);
    g.fillStyle = '#464039'; g.fillRect(31, 106, 128, 16);
    ell(g, 95, 120, 64, 28, '#5a544b');
    // 물
    ell(g, 95, 106, 54, 22, '#2c5560', '#1c363e', 1.4);
    ell(g, 95, 106, 42, 16, '#356873');
    // 중앙 석상 기둥
    poly(g, [[80, 104], [95, 96], [110, 104], [95, 112]], '#6f695e', '#2a2622');
    g.fillStyle = '#5e584f'; g.fillRect(87, 54, 16, 44);
    g.fillStyle = '#7b7468'; g.fillRect(99, 54, 4, 44);
    poly(g, [[87, 54], [95, 42], [103, 54]], '#8a8377', '#2a2622');
    ell(g, 95, 36, 7, 7, '#a8b6b8', '#39474a', 1.2);
    // 물결 반짝임
    g.strokeStyle = 'rgba(190,230,235,.5)'; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(95, 106, 30, 12, 0, 0.2, 1.4); g.stroke();
    g.beginPath(); g.ellipse(95, 106, 44, 17, 0, 3.4, 4.4); g.stroke();
  }
  const obj = { canvas: c, ax, ay };
  PROP_CACHE[key] = obj;
  return obj;
}

function makeRoofCanvas(w, h, theme) {
  const key = 'roof_' + w + 'x' + h + '_' + theme;
  if (PROP_CACHE[key]) return PROP_CACHE[key];
  const c = document.createElement('canvas');
  // 4 꼭짓점 기준 좌표
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([fx, fy]) => [(fx - fy) * 32, (fx + fy) * 16]);
  const minX = Math.min(...pts.map(p => p[0])) - 16, maxX = Math.max(...pts.map(p => p[0])) + 16;
  const minY = Math.min(...pts.map(p => p[1])) - 16, maxY = Math.max(...pts.map(p => p[1])) + 16;
  const W = maxX - minX, Hh = maxY - minY + 58;
  c.width = W; c.height = Hh;
  const g = c.getContext('2d');
  const ox = -minX, oy = -minY + 44;
  const WH = 44, OV = 1.06;
  const P4 = pts.map(p => [p[0] * OV + ox, p[1] * OV + oy - WH]);
  const [A0, B0, C0, D0] = P4; // (0,0) (w,0) (w,h) (0,h)
  const cx = (A0[0] + B0[0] + C0[0] + D0[0]) / 4, cy = (A0[1] + B0[1] + C0[1] + D0[1]) / 4;
  const apex = [cx, cy - 34];
  // 왼쪽 앞면 (D→C) / 오른쪽 앞면 (C→B)
  const roofL = '#5c3d2e', roofR = '#42291f', ridge = '#7a5540';
  poly(g, [D0, C0, apex], roofR, '#22120d', 1.6);
  poly(g, [C0, B0, apex], roofL, '#22120d', 1.6);
  // 기와 줄
  g.strokeStyle = 'rgba(30,16,10,.55)'; g.lineWidth = 1.2;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const l1 = [D0[0] + (apex[0] - D0[0]) * t, D0[1] + (apex[1] - D0[1]) * t];
    const l2 = [C0[0] + (apex[0] - C0[0]) * t, C0[1] + (apex[1] - C0[1]) * t];
    const r2 = [B0[0] + (apex[0] - B0[0]) * t, B0[1] + (apex[1] - B0[1]) * t];
    g.beginPath(); g.moveTo(l1[0], l1[1]); g.lineTo(l2[0], l2[1]); g.lineTo(r2[0], r2[1]); g.stroke();
  }
  // 지붕 능선
  g.strokeStyle = ridge; g.lineWidth = 3;
  g.beginPath(); g.moveTo(C0[0], C0[1]); g.lineTo(apex[0], apex[1]); g.stroke();
  ell(g, apex[0], apex[1], 4, 4, '#8a6448', '#22120d', 1.2);
  // 처마 그림자
  poly(g, [D0, C0, [C0[0], C0[1] + 7], [D0[0], D0[1] + 7]], 'rgba(0,0,0,.35)');
  poly(g, [C0, B0, [B0[0], B0[1] + 7], [C0[0], C0[1] + 7]], 'rgba(0,0,0,.28)');
  const obj = { canvas: c, ax: ox, ay: oy };
  PROP_CACHE[key] = obj;
  return obj;
}

/* ---------- 지역 장식물 목록 구성 ---------- */
function buildZoneProps(zone) {
  const list = [];
  const g = zone.grid;
  const indoor = !!zone.indoor;
  const walkableAround = (x, y) => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (!i && !j) continue;
      const xx = x + i, yy = y + j;
      if (xx < 0 || yy < 0 || xx >= zone.w || yy >= zone.h) continue;
      if (!zone.solid[yy * zone.w + xx]) return true;
    }
    return false;
  };
  for (let y = 0; y < zone.h; y++) for (let x = 0; x < zone.w; x++) {
    const c = g[y][x];
    const depth = x + y + 1;
    const fx = x + 0.5, fy = y + 0.5;
    if (c === '#') {
      if (indoor ? walkableAround(x, y) : true) list.push({ kind: 'wall', fx, fy, depth, tx: x, ty: y });
    } else if (c === 'T') list.push({ kind: 'tree', fx, fy, depth });
    else if (c === 'R') list.push({ kind: 'rock', fx, fy, depth });
    else if (c === 'G') list.push({ kind: 'coffin', fx, fy, depth });
    else if (c === 'I') list.push({ kind: 'pillar', fx, fy, depth });
    else if (c === 'B') list.push({ kind: 'brazier', fx, fy, depth, light: true });
    else if (c === 'H') list.push({ kind: 'hw', fx, fy, depth });
  }
  for (const hs of (zone.houses || [])) {
    list.push({ kind: 'roof', fx: hs.x + hs.w / 2, fy: hs.y + hs.h / 2, depth: hs.x + hs.w + hs.y + hs.h - 1 + 0.5, hs });
  }
  for (const st of (zone.stalls || [])) {
    list.push({ kind: st.kind === 'shop' ? 'stall' : 'forge', fx: st.x + st.w / 2, fy: st.y + st.h / 2, depth: st.x + st.w + st.y + st.h - 1 + 0.6, st });
  }
  // zone.fountain은 회복 샘터 좌표일 뿐 — 높은 분수 오브젝트는 그리지 않는다(내부 장애물 제거)
  list.sort((a, b) => a.depth - b.depth);
  return list;
}

function buildLights(zone) {
  const L = [];
  for (let y = 0; y < zone.h; y++) for (let x = 0; x < zone.w; x++) {
    const c = zone.grid[y][x];
    if (c === 'B') L.push({ fx: x + 0.5, fy: y + 0.5, r: 4.6, col: [255, 150, 60], kind: 'fire', ph: Math.random() * 10 });
  }
  for (const hs of (zone.houses || [])) {
    L.push({ fx: hs.x + 0.5, fy: hs.y + hs.h - 0.3, r: 2.6, col: [255, 176, 84], kind: 'win', ph: Math.random() * 10 });
    L.push({ fx: hs.x + hs.w - 0.5, fy: hs.y + hs.h - 0.3, r: 2.6, col: [255, 176, 84], kind: 'win', ph: Math.random() * 10 });
  }
  for (const st of (zone.stalls || [])) {
    if (st.kind === 'forge') L.push({ fx: st.x + st.w / 2 - 0.6, fy: st.y + st.h / 2, r: 4.4, col: [255, 130, 45], kind: 'fire', ph: Math.random() * 10 });
  }
  if (zone.fountain) L.push({ fx: zone.fountain.fx, fy: zone.fountain.fy, r: 3.6, col: [130, 210, 220], kind: 'water', ph: 0 });
  for (const p of zone.portals) {
    if (p.hidden) continue;
    const rgb = p.color === '#6fb07a' ? [110, 190, 130] : p.color === '#9a7fd0' ? [150, 120, 215] : p.color === '#d06a5a' ? [215, 100, 80] : p.color === '#d8a85a' ? [230, 170, 90]
      : (() => { const n = parseInt(String(p.color || '#e6aa5a').slice(1), 16); return isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [230, 170, 90]; })();
    L.push({ fx: p.fx, fy: p.fy, r: 2.6, col: rgb, kind: 'portal', ph: Math.random() * 10 });
  }
  // 신규 지역 바닥 발광 룬·균열 은은한 조명
  if (zone.theme === 'lavacave' || zone.theme === 'abyss' || zone.theme === 'bossarena') {
    for (let y = 1; y < zone.h - 1; y++) for (let x = 1; x < zone.w - 1; x++) {
      const c = zone.grid[y][x];
      if (c === 'v') L.push({ fx: x + 0.5, fy: y + 0.5, r: 1.9, col: [255, 110, 55], kind: 'rune', ph: Math.random() * 10 });
      else if (c === 'y') L.push({ fx: x + 0.5, fy: y + 0.5, r: 2.0, col: zone.theme === 'bossarena' ? [255, 105, 80] : [175, 110, 255], kind: 'rune', ph: Math.random() * 10 });
      else if (c === 'l' && ((x * 7 + y * 13) % 11 === 0)) L.push({ fx: x + 0.5, fy: y + 0.5, r: 1.7, col: [255, 120, 60], kind: 'ember', ph: Math.random() * 10 });
    }
  } else if (zone.theme === 'frostfield') {
    for (let y = 1; y < zone.h - 1; y++) for (let x = 1; x < zone.w - 1; x++) {
      if (zone.grid[y][x] === 'i' && ((x * 5 + y * 11) % 23 === 0)) L.push({ fx: x + 0.5, fy: y + 0.5, r: 2.2, col: [120, 190, 255], kind: 'ice', ph: Math.random() * 10 });
    }
  } else if (zone.theme === 'wasteland') {
    for (let y = 1; y < zone.h - 1; y++) for (let x = 1; x < zone.w - 1; x++) {
      if (zone.grid[y][x] === 'x' && ((x * 5 + y * 11) % 29 === 0)) L.push({ fx: x + 0.5, fy: y + 0.5, r: 2.0, col: [255, 120, 60], kind: 'ember', ph: Math.random() * 10 });
    }
  }
  return L;
}

/* ---------- 미니맵 베이스 (클래식 탑다운 격자) ---------- */
function buildMinimapBase(zone) {
  const c = document.createElement('canvas'); c.width = 224; c.height = 224;
  const g = c.getContext('2d');
  const w = zone.w, h = zone.h;
  const pad = 10;
  const sc = Math.min((224 - pad * 2) / w, (224 - pad * 2) / h);
  const offX = Math.round((224 - w * sc) / 2), offY = Math.round((224 - h * sc) / 2);
  g.fillStyle = 'rgba(12,10,8,.88)'; g.fillRect(0, 0, 224, 224);
  const th = zone.theme;
  const dungeonMinimap = th === 'dungeon1' || th === 'dungeon2' || th === 'lavacave' || th === 'abyss' || th === 'bossarena';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = zone.grid[y][x];
    const isSolid = zone.solid[y * w + x] === 1;
    let col;
    if (isSolid) {
      if (ch === '#' && zone.indoor) {
        let nearFloor = false;
        for (let j = -1; j <= 1 && !nearFloor; j++) for (let i = -1; i <= 1; i++) {
          const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          if (!zone.solid[yy * w + xx]) { nearFloor = true; break; }
        }
        if (!nearFloor) continue;
      }
      if (th === 'wasteland') col = '#5a3424';
      else if (th === 'frostfield') col = '#5f7f94';
      else if (th === 'lavacave') col = '#241a1a';
      else if (th === 'abyss') col = '#2c2240';
      else if (th === 'bossarena') col = '#241a1c';
      else col = ch === '#' ? (zone.indoor ? '#4a4238' : '#6a6153') : (ch === '~' ? '#2f5a66' : '#4a4234');
    } else {
      if (th === 'wasteland') col = ch === 'P' ? '#9a7a5e' : ch === ',' ? '#a8704c' : ch === '=' ? '#9a7a5e' : ch === 'x' ? '#6a3a28' : ch === 'a' ? '#9a8678' : '#8a5238';
      else if (th === 'frostfield') col = ch === 'P' ? '#b6c8d6' : ch === ',' ? '#c2d9e6' : ch === 'i' ? '#7fb4d0' : ch === '=' ? '#b6c8d6' : '#9ab8cc';
      else if (th === 'lavacave') col = ch === 'P' ? '#c06a4a' : (ch === 'l' || ch === 'v') ? '#a84a24' : ch === 'c' ? '#302426' : '#3a2c2e';
      else if (th === 'abyss') col = ch === 'P' ? '#c8a8f0' : (ch === 'y' || ch === 'q') ? '#7a52b8' : ch === 'c' ? '#40345a' : '#4a3d60';
      else if (th === 'bossarena') col = ch === 'P' ? '#d8a05a' : ch === 'y' ? '#8a3a34' : ch === 'c' ? '#33262a' : ch === 'B' ? '#a85a3a' : '#3e2f31';
      else if (dungeonMinimap) col = ch === 'P' ? '#8a8072' : '#625b50';
      else col = ch === '~' ? '#2f5a66' : (ch === ',' ? '#7a6448' : (ch === '=' || ch === 'P' ? '#9b9482' : '#5d6f45'));
    }
    g.fillStyle = col;
    g.fillRect(offX + x * sc - 0.3, offY + y * sc - 0.3, sc + 0.6, sc + 0.6);
  }
  g.strokeStyle = 'rgba(140,115,70,.55)'; g.lineWidth = 2; g.strokeRect(offX - 1, offY - 1, w * sc + 2, h * sc + 2);
  c._sc = sc; c._offX = offX; c._offY = offY;
  return c;
}
function miniPos(zone, fx, fy) {
  const mb = zone.miniBase;
  return [mb._offX + fx * mb._sc, mb._offY + fy * mb._sc];
}

/* ---------- 날씨/안개 (초원·설원) ---------- */
function drawFog(ctx, W, H, t, tint, alpha) {
  const c = tint || [190, 205, 200];
  const a = alpha || 0.10;
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const x = ((t * (8 + i * 2.2) + i * 260) % (W + 420)) - 160;
    const y = H * (0.2 + i * 0.15) + Math.sin(t * 0.4 + i) * 18;
    const r = 190 + i * 24;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`);
    gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

/* ---------- 지역별 은은한 대기 파티클(재·불티·눈·보랏빛 티끌) ---------- */
function drawAmbient(ctx, zone, W, H, t, density) {
  const ps = zone.particles; if (!ps) return;
  const n = Math.max(4, Math.round((ps.count || 24) * (density == null ? 1 : density)));
  ctx.save();
  if (ps.kind === 'snow') {
    for (let i = 0; i < n; i++) {
      const sp = 0.6 + hash2(i, 1, 7) * 1.0;
      const y = ((t * (22 + hash2(i, 2, 7) * 30) + hash2(i, 3, 7) * H) % (H + 20)) - 10;
      const x = ((hash2(i, 4, 7) * W + Math.sin(t * 0.7 + i) * 26 + t * 10 * sp) % (W + 20)) - 10;
      const sz = 1.6 + hash2(i, 5, 7) * 2.2;
      ctx.fillStyle = `rgba(235,246,255,${0.30 + 0.22 * Math.sin(t * 1.4 + i * 2)})`;
      ctx.fillRect(x, y, sz, sz);
    }
  } else if (ps.kind === 'ash') {
    for (let i = 0; i < n; i++) {
      const sp = 0.5 + hash2(i, 1, 9) * 0.8;
      const y = H - (((t * (14 + hash2(i, 2, 9) * 22) + hash2(i, 3, 9) * H) % (H + 20)) - 10);
      const x = ((hash2(i, 4, 9) * W + Math.sin(t * 0.9 + i * 1.7) * 22 + t * 6 * sp) % (W + 20)) - 10;
      if (i % 4 === 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const sz = 1.4 + hash2(i, 5, 9) * 1.8;
        ctx.fillStyle = `rgba(255,${130 + Math.round(hash2(i, 6, 9) * 60)},60,${0.34 + 0.24 * Math.sin(t * 2 + i)})`;
        ctx.fillRect(x, y, sz, sz); ctx.restore();
      } else {
        const sz = 1.6 + hash2(i, 5, 9) * 2.2;
        ctx.fillStyle = `rgba(182,170,158,${0.26 + 0.14 * Math.sin(t * 1.1 + i)})`;
        ctx.fillRect(x, y, sz, sz);
      }
    }
  } else if (ps.kind === 'ember') {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const ph = ((t * (0.16 + hash2(i, 1, 13) * 0.2) + hash2(i, 2, 13)) % 1);
      const x = ((hash2(i, 3, 13) * W + Math.sin(t * 1.3 + i * 2) * 20) % W);
      const y = H - ph * (H * 0.9);
      const sz = (1.4 + hash2(i, 4, 13) * 2.0) * (0.6 + 0.4 * Math.sin(ph * Math.PI));
      ctx.fillStyle = `rgba(255,${130 + Math.round(hash2(i, 5, 13) * 70)},50,${(1 - ph) * 0.5})`;
      ctx.fillRect(x, y, sz, sz);
    }
  } else if (ps.kind === 'mote') {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const ph = ((t * (0.06 + hash2(i, 1, 15) * 0.08) + hash2(i, 2, 15)) % 1);
      const x = hash2(i, 3, 15) * W + Math.sin(t * 0.5 + i * 2.3) * 34;
      const y = H * (0.1 + hash2(i, 4, 15) * 0.8) + Math.sin(t * 0.8 + i) * 16 - ph * 30;
      const sz = 1.4 + hash2(i, 5, 15) * 2.0;
      ctx.fillStyle = `rgba(${150 + Math.round(hash2(i, 6, 15) * 60)},${90 + Math.round(hash2(i, 7, 15) * 60)},255,${0.20 + 0.20 * Math.sin(t * 1.6 + i)})`;
      ctx.fillRect(x, y, sz, sz);
    }
  }
  ctx.restore();
}

/* ---------- 텔레그래프 ---------- */
function drawTelegraph(ctx, tl) {
  const prog = Math.max(0, Math.min(1, tl.t / tl.dur));
  const pulse = 0.75 + 0.25 * Math.sin(tl.t * 22);
  ctx.save();
  if (tl.shape === 'circle') {
    const [px, py] = project(tl.fx, tl.fy);
    const rx = tl.r * 45.25, ry = tl.r * 22.63;
    ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(215,45,30,${0.16 + 0.08 * prog})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,90,60,${0.55 + 0.35 * pulse})`; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(px, py, rx * prog, ry * prog, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,70,45,${0.20 + 0.14 * prog})`; ctx.fill();
  } else if (tl.shape === 'cone') {
    const pts = [[tl.fx, tl.fy]];
    const N = 10;
    for (let i = 0; i <= N; i++) {
      const a = tl.ang - tl.half + (2 * tl.half) * i / N;
      pts.push([tl.fx + Math.cos(a) * tl.r, tl.fy + Math.sin(a) * tl.r]);
    }
    const sp = pts.map(p => project(p[0], p[1]));
    poly(ctx, sp, `rgba(215,45,30,${0.17 + 0.08 * prog})`, `rgba(255,90,60,${0.55 + 0.35 * pulse})`, 2.2);
    const pts2 = [[tl.fx, tl.fy]];
    for (let i = 0; i <= N; i++) {
      const a = tl.ang - tl.half + (2 * tl.half) * i / N;
      pts2.push([tl.fx + Math.cos(a) * tl.r * prog, tl.fy + Math.sin(a) * tl.r * prog]);
    }
    poly(ctx, pts2.map(p => project(p[0], p[1])), `rgba(255,70,45,${0.20 + 0.12 * prog})`);
  } else if (tl.shape === 'line') {
    const c = Math.cos(tl.ang), s = Math.sin(tl.ang);
    const nx = -s * tl.wid / 2, ny = c * tl.wid / 2;
    const x0 = tl.fx + c * 0.2, y0 = tl.fy + s * 0.2;
    const x1 = tl.fx + c * tl.len, y1 = tl.fy + s * tl.len;
    const quad = [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]].map(p => project(p[0], p[1]));
    poly(ctx, quad, `rgba(215,45,30,${0.17 + 0.08 * prog})`, `rgba(255,90,60,${0.55 + 0.35 * pulse})`, 2.2);
    const px1 = x0 + c * (x1 - x0) * prog, py1 = y0 + s * (y1 - y0) * prog;
    const quad2 = [[x0 + nx, y0 + ny], [px1 + nx, py1 + ny], [px1 - nx, py1 - ny], [x0 - nx, y0 - ny]].map(p => project(p[0], p[1]));
    poly(ctx, quad2, `rgba(255,70,45,${0.20 + 0.12 * prog})`);
  }
  ctx.restore();
}

/* ---------- 무기/캐릭터 그리기 ---------- */
function drawWeapon(ctx, px, py, ang, cls, enh, atkAnim, flip) {
  // 화면상의 조준 방향
  let cx = Math.cos(ang), cy = Math.sin(ang);
  let sx = cx - cy, sy = (cx + cy) * 0.5;
  const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;
  const handX = px + sx * 9, handY = py - 20 + sy * 5;
  const baseAng = Math.atan2(sy + 0.35, sx + (flip ? -0.1 : 0.25));
  ctx.save();
  ctx.translate(handX, handY);
  let swing = 0;
  if (atkAnim) {
    const p = 1 - Math.max(0, atkAnim.t / atkAnim.dur);
    const e = 1 - Math.pow(1 - p, 2);
    if (cls === 'knight' || cls === 'lord') swing = -1.25 + 2.5 * e;
    else if (cls === 'darkelf') swing = -0.9 + 1.8 * e;
    else if (cls === 'dragoon') swing = -0.5 + 1.0 * e;
    else swing = -0.35 + 0.7 * e;
  }
  ctx.rotate(baseAng + swing);

  if (cls === 'knight' || cls === 'lord') {
    // 검
    const bladeLen = cls === 'lord' ? 31 : 30, bw = cls === 'lord' ? 3.8 : 3.4;
    poly(ctx, [[4, -bw], [bladeLen - 4, -bw * 0.8], [bladeLen, 0], [bladeLen - 4, bw * 0.8], [4, bw]], cls === 'lord' ? '#e2d6b0' : '#c8d0dc', '#4a5361', 1);
    ctx.fillStyle = cls === 'lord' ? '#fff4d6' : '#eef2f8'; ctx.fillRect(6, -bw + 1, bladeLen - 10, 1.4);
    ctx.fillStyle = cls === 'lord' ? '#c9a45a' : '#8a6a38'; ctx.fillRect(2, -6, 3.4, 12); // 가드
    ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-6, -2, 9, 4);
    const glow = enh >= 9 ? 1 : enh >= 7 ? 0.8 : enh >= 6 ? 0.5 : enh >= 5 ? 0.26 : 0;
    if (glow > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(0, 0, bladeLen, 0);
      const a = enh >= 9 ? 0.6 : enh >= 7 ? 0.48 : 0.4;
      gr.addColorStop(0, 'rgba(90,150,255,0)'); gr.addColorStop(0.5, `rgba(110,170,255,${a * glow})`); gr.addColorStop(1, `rgba(190,225,255,${a * 1.2 * glow})`);
      ctx.fillStyle = gr; ctx.fillRect(2, -bw - 3, bladeLen + 4, (bw + 3) * 2);
      ell(ctx, bladeLen * 0.6, 0, 12, 8, `rgba(100,165,255,${0.22 * glow})`);
      ctx.restore();
    }
  } else if (cls === 'darkelf') {
    // 쌍단검(크로우) 두 자루
    const bl = 22, bw = 2.6;
    for (const off of [{ dx: 0, dy: 0, a: 0 }, { dx: 5, dy: 4, a: 0.22 }]) {
      ctx.save(); ctx.translate(off.dx, off.dy); ctx.rotate(off.a);
      poly(ctx, [[3, -bw], [bl - 4, -bw * 0.7], [bl, 0], [bl - 4, bw * 0.7], [3, bw]], '#b9a4d9', '#3a2452', 1);
      ctx.fillStyle = '#f0e6ff'; ctx.fillRect(5, -bw + 1, bl - 9, 1.1);
      ctx.fillStyle = '#6a3b8a'; ctx.fillRect(1, -4, 2.4, 8);
      ctx.fillStyle = '#241834'; ctx.fillRect(-5, -1.8, 7, 3.6);
      ctx.restore();
    }
    const glow = enh >= 9 ? 1 : enh >= 7 ? 0.8 : enh >= 6 ? 0.5 : enh >= 5 ? 0.26 : 0;
    if (glow > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ell(ctx, bl * 0.6, 0, 13, 7, `rgba(150,110,255,${0.26 * glow})`);
      ctx.restore();
    }
  } else if (cls === 'dragoon') {
    // 긴 창
    ctx.rotate(-swing * 0.25);
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(42, 0); ctx.stroke();
    poly(ctx, [[42, -5], [56, 0], [42, 5]], '#d8dce8', '#4a5361', 1);
    ctx.fillStyle = '#c9a45a'; ctx.fillRect(36, -4, 4, 8);
    ctx.fillStyle = '#8a2a24'; ctx.fillRect(38, -6, 3, 12);
    const glow2 = enh >= 9 ? 1 : enh >= 7 ? 0.8 : enh >= 6 ? 0.5 : enh >= 5 ? 0.26 : 0;
    if (glow2 > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ell(ctx, 50, 0, 12, 8, `rgba(255,150,110,${0.32 * glow2})`);
      ctx.restore();
    }
  } else if (cls === 'elf') {
    // 활
    ctx.rotate(-swing * 0.4);
    ctx.strokeStyle = '#8a6236'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(6, 0, 16, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = '#d8d0bc'; ctx.lineWidth = 1.2;
    const ay1 = Math.sin(-1.15) * 16, ay2 = Math.sin(1.15) * 16, axp = 6 + Math.cos(1.15) * 16;
    if (atkAnim) {
      const p = 1 - atkAnim.t / atkAnim.dur;
      ctx.beginPath(); ctx.moveTo(axp, ay1); ctx.lineTo(6 + Math.cos(1.15) * 16 - 8 * (1 - p), 0); ctx.lineTo(axp, ay2); ctx.stroke();
    } else { ctx.beginPath(); ctx.moveTo(axp, ay1); ctx.lineTo(axp, ay2); ctx.stroke(); }
    if (enh >= 5) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ell(ctx, 16, 0, 14, 10, `rgba(110,170,255,${enh >= 9 ? 0.45 : enh >= 7 ? 0.32 : enh >= 6 ? 0.2 : 0.11})`);
      ctx.restore();
    }
  } else {
    // 지팡이
    ctx.rotate(-swing * 0.3);
    ctx.strokeStyle = '#5a4026'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(16, -20); ctx.stroke();
    const ox = 17, oy = -23;
    const oc = atkAnim ? '#ffe0a0' : '#d8b24a';
    ell(ctx, ox, oy, 5.5, 5.5, oc, '#7a4a20', 1.2);
    ell(ctx, ox - 1.5, oy - 1.5, 2, 2, '#fff2cc');
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, ox, oy, atkAnim ? 15 : 9 + (enh >= 7 ? 4 : 0), atkAnim ? 15 : 9 + (enh >= 7 ? 4 : 0), `rgba(255,190,90,${atkAnim ? 0.5 : 0.22})`);
    if (enh >= 5) ell(ctx, ox, oy, 13, 13, `rgba(110,170,255,${enh >= 9 ? 0.45 : enh >= 7 ? 0.32 : enh >= 6 ? 0.2 : 0.11})`);
    ctx.restore();
  }
  ctx.restore();
}

function drawPlayer(ctx, P, t) {
  const [px, py] = project(P.fx, P.fy);
  const cls = P.cls;
  const tf = (typeof activeTransform === 'function') ? activeTransform() : null;
  const transformed = !!tf;
  const sprName = transformed ? tf.sprite : CLASSES[cls].sprite;
  const s = 3.2;
  const aimTile = Math.atan2(P.aimY, P.aimX);
  const scx = Math.cos(aimTile) - Math.sin(aimTile);
  const flip = scx < -0.05;
  const spr = getSprite(sprName, flip);
  const w = spr._w * s, h = spr._h * s;
  let bob = 0;
  if (P.moving) bob = -Math.abs(Math.sin(P.walkT * 11)) * 2.4;
  // 그림자
  ell(ctx, px, py, 13, 5.5, 'rgba(0,0,0,.4)');
  // 이동 가속 / 공격 가속 물약 오라
  if (P.buffs.moveHaste > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const pulse = 1 + Math.sin(t * 7) * 0.08;
    ell(ctx, px, py - 3, 21 * pulse, 10 * pulse, 'rgba(80,225,160,0.20)');
    ell(ctx, px, py - 26, 20 * pulse, 26 * pulse, 'rgba(90,235,170,0.08)');
    ctx.restore();
  }
  if (P.buffs.atkHaste > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const pulse2 = 1 + Math.sin(t * 9) * 0.08;
    ell(ctx, px, py - 22, 19 * pulse2, 25 * pulse2, 'rgba(235,95,205,0.16)');
    ctx.restore();
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (P.dodgeT > 0) {
    const prog = 1 - P.dodgeT / P.dodgeMax;
    ctx.translate(px, py - 18); ctx.rotate(prog * Math.PI * 2); ctx.translate(-px, -(py - 18));
  }
  if (P.hurtFlash > 0) ctx.filter = 'brightness(2.6) saturate(0.5)';
  // 변신 오라 (15단계별 색·기운이 구분된다)
  if (transformed) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const pulse = 1 + Math.sin(t * 6) * 0.06;
    ell(ctx, px, py - 3, 19 * pulse, 9 * pulse, tf.aura2 || tf.aura || 'rgba(170,90,140,0.20)');
    ell(ctx, px, py - 22, 24 * pulse, 30 * pulse, tf.aura || 'rgba(120,60,90,0.20)');
    ell(ctx, px, py - 22, 13, 20, tf.aura2 || tf.aura || 'rgba(170,80,80,0.16)');
    if (tf.key === 'flameknight' || tf.key === 'ruinlord' || tf.key === 'darkmage' || tf.key === 'darkknight' || tf.lv >= 80) {
      ctx.fillStyle = tf.floatColor || '#ffd08a';
      for (let i = 0; i < 4; i++) {
        const ph = ((t * 0.9 + i * 0.25) % 1);
        ctx.globalAlpha = (1 - ph) * 0.55;
        ctx.fillRect(px - 9 + i * 6 + Math.sin(t * 3 + i) * 3, py - 14 - ph * 34, 2.6, 2.6);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  ctx.drawImage(spr, px - w / 2, py - h + 2 + bob, w, h);
  ctx.filter = 'none';
  ctx.restore();
  // 무기
  if (P.dodgeT <= 0) {
    const enh = ST.weaponEnh || 0;
    drawWeapon(ctx, px, py + bob, aimTile, transformed ? (tf.weaponKind || 'knight') : cls, enh, P.attackAnim, flip);
  }
  // 스킬/공격 이펙트는 FX로 처리. 대상 표시
}

/* ---------- 동행 마법인형 (작은 픽셀 도트 — 가볍게) ---------- */
function drawDollCompanion(ctx, t) {
  const d = (typeof activeDoll === 'function') ? activeDoll() : null;
  if (!d) return;
  const back = (P.moveAngle || 0) + Math.PI * 0.78;
  const dist = 0.72 + Math.sin(t * 2.4) * 0.08;
  const [px, py] = project(P.fx + Math.cos(back) * dist, P.fy + Math.sin(back) * dist);
  const bob = Math.sin(t * 3.2) * 2.2;
  const col = (typeof RARITY !== 'undefined' && RARITY[d.rar]) ? RARITY[d.rar].color : '#d8cdb8';
  ctx.save();
  ell(ctx, px, py, 7, 3, 'rgba(0,0,0,0.35)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.22;
  ell(ctx, px, py - 14 + bob, 12, 14, col);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const s = 2;
  const bx = px - 4 * s, by = py - 24 + bob;
  ctx.fillStyle = '#f0e2c4'; ctx.fillRect(bx + 2 * s, by, 4 * s, 1.6 * s); // 얼굴 상단
  ctx.fillStyle = '#1b1410'; ctx.fillRect(bx + 2.8 * s, by + 0.6 * s, 1 * s, 1 * s); ctx.fillRect(bx + 5.2 * s, by + 0.6 * s, 1 * s, 1 * s); // 눈
  ctx.fillStyle = col; ctx.fillRect(bx + 1.6 * s, by - 1 * s, 4.8 * s, 1.4 * s); // 머리 장식
  ctx.fillStyle = '#3a2c22'; ctx.fillRect(bx + 1 * s, by + 3 * s, 6 * s, 5 * s); // 몸통
  ctx.fillStyle = col; ctx.fillRect(bx + 2 * s, by + 4.4 * s, 4 * s, 1 * s); // 허리띠
  ctx.fillStyle = '#2a1f18'; ctx.fillRect(bx + 1.4 * s, by + 8 * s, 1.8 * s, 2 * s); ctx.fillRect(bx + 4.8 * s, by + 8 * s, 1.8 * s, 2 * s); // 다리
  ctx.restore();
}

function drawMonster(ctx, m, t) {
  const d = MONSTERS[m.type];
  const [px, py] = project(m.fx, m.fy);
  const s = d.artScale || 3.0;
  const angToP = Math.atan2(P.fy - m.fy, P.fx - m.fx);
  const faceAng = (m.state === 'windup' || m.state === 'dash') ? (m.aimAng != null ? m.aimAng : angToP) : angToP;
  const scx = Math.cos(faceAng) - Math.sin(faceAng);
  const flip = scx < -0.05;
  const spr = getSprite(d.sprite, flip);
  const w = spr._w * s, h = spr._h * s;
  // 그림자
  const shR = m.boss ? 30 : (m.type === 'scar' ? 12 : 13);
  ell(ctx, px, py, shR, shR * 0.42, 'rgba(0,0,0,.42)');
  // 망토 (보스/흑기사/타락 기사 등)
  const cloakCol = d.cloak || (m.type === 'bknight' ? '#33141a' : (m.type === 'boss' ? '#45151a' : null));
  if (!m.dead && cloakCol) {
    const cw = w * 0.42, top = py - h + 16, bot = py + 2;
    ctx.save();
    ctx.fillStyle = (m.phase2 && d.cloak2) ? d.cloak2 : cloakCol;
    ctx.beginPath();
    ctx.moveTo(px - cw * 0.7, top);
    ctx.lineTo(px + cw * 0.7, top);
    ctx.lineTo(px + cw, bot - 8);
    ctx.lineTo(px + cw * 0.62, bot);
    ctx.lineTo(px + cw * 0.34, bot - 8);
    ctx.lineTo(px + cw * 0.05, bot + 1);
    ctx.lineTo(px - cw * 0.3, bot - 7);
    ctx.lineTo(px - cw * 0.64, bot + 1);
    ctx.lineTo(px - cw, bot - 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (m.dead) {
    ctx.save(); ctx.globalAlpha = Math.max(0, m.deadT / 0.5);
    ctx.translate(px, py); ctx.scale(1, 0.7);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, -w / 2, -h + 2, w, h);
    ctx.restore();
    return;
  }
  let bob = 0, squashY = 1;
  if (d.ai === 'slam' && m.state === 'windup') { squashY = 1 - 0.12 * Math.min(1, m.stateT / 0.3); }
  if (m.type === 'slime') bob = -Math.abs(Math.sin(t * 5 + m.seed * 6)) * 5;
  if (m.type === 'ghost' || d.float) bob = -6 + Math.sin(t * 2.4 + m.seed * 5) * 3;
  const elev = (m.type === 'ghost' || d.float) ? -8 : 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (m.hitFlash > 0) ctx.filter = 'brightness(3.2) contrast(0.55)';
  else if (m.state === 'windup') ctx.filter = 'brightness(1.25) saturate(1.3)';
  else if (m.slowT > 0) ctx.filter = 'saturate(0.6) hue-rotate(150deg) brightness(1.1)';
  if (squashY !== 1) { ctx.translate(px, py + 2); ctx.scale(1, squashY); ctx.translate(-px, -(py + 2)); }
  ctx.drawImage(spr, px - w / 2, py - h + 2 + bob + elev, w, h);
  ctx.restore();

  // 스턴 별
  if (m.stunT > 0) {
    ctx.save(); ctx.fillStyle = '#ffe27a';
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * 2.1;
      ctx.fillRect(px + Math.cos(a) * 12 - 1.5, py - h - 6 + Math.sin(a) * 4, 3, 3);
    }
    ctx.restore();
  }
  // 체력 바
  if (!d.dummy && m.hp < m.maxHp && !d.boss) {
    const bw = m.type === 'orc' || m.type === 'bknight' || m.r >= 0.36 ? 34 : 28;
    const bx = px - bw / 2, by = py - h - 10 + elev;
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = '#7a1f18'; ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = '#d8493a'; ctx.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), 4);
  }
  // 타깃 표시
  if (P.target === m) {
    ctx.save();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    const pulse = 0.85 + 0.15 * Math.sin(t * 8);
    ctx.beginPath(); ctx.ellipse(px, py + 1, 20 * pulse, 9 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, py - h - 16); ctx.lineTo(px - 5, py - h - 24); ctx.lineTo(px + 5, py - h - 24); ctx.closePath();
    ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.restore();
  }
}

function drawNpc(ctx, npc, t) {
  const [px, py] = project(npc.fx, npc.fy);
  const s = 3.1;
  const spr = getSprite(npc.sprite, false);
  const w = spr._w * s, h = spr._h * s;
  ell(ctx, px, py, 12, 5, 'rgba(0,0,0,.38)');
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(spr, px - w / 2, py - h + 2 + Math.sin(t * 2 + npc.fx) * 0.8, w, h);
  ctx.restore();
  // 이름표
  ctx.save();
  ctx.font = '11px Galmuri11, Pretendard, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  const tw = ctx.measureText(npc.name).width;
  ctx.fillRect(px - tw / 2 - 4, py - h - 15, tw + 8, 14);
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText(npc.name, px, py - h - 4);
  ctx.restore();
}

/* ---------- 전리품 아이콘 ---------- */
function drawLootIcon(ctx, l, px, py) {
  const bob = l.fly ? 0 : Math.sin(l.t * 3 + l.id) * 2.2;
  const lift = Math.max(0, l.z || 0) * 0.42;
  const y = py - 6 + bob - lift;
  // 고등급(영웅·전설·신화) 장비 드롭 빛기둥
  if (l.kind === 'equip') {
    const rId = ITEM_BASE[l.item.base].rar;
    if (rId === 'epic' || rId === 'legendary' || rId === 'mythic') {
      const rc = RARITY[rId].color;
      const ph = (Math.sin((l.t || 0) * 4 + l.id) + 1) * 0.5;
      const H = rId === 'mythic' ? 84 : rId === 'legendary' ? 70 : 54;
      const w = rId === 'mythic' ? 15 : 12;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, py - H, 0, py + 4);
      g.addColorStop(0, hexA(rc, 0));
      g.addColorStop(0.55, hexA(rc, 0.16 + ph * 0.08));
      g.addColorStop(1, hexA(rc, 0.42 + ph * 0.14));
      ctx.fillStyle = g;
      ctx.fillRect(px - w / 2, py - H, w, H + 4);
      ctx.fillStyle = hexA(rc, 0.30 + ph * 0.12);
      ctx.fillRect(px - w / 4, py - H, w / 2, H + 4);
      ell(ctx, px, py + 2, w * 0.9, w * 0.42, hexA(rc, 0.35 + ph * 0.15));
      ctx.restore();
    }
  }
  // 자석처럼 플레이어 쪽으로 끌려오는 궤적
  if (l.fly) {
    const [plx, ply] = project(P.fx, P.fy);
    const tx = plx - px, ty = (ply - 16) - y;
    const tl = Math.hypot(tx, ty) || 1;
    const nx = tx / tl, ny = ty / tl;
    const tc = l.kind === 'gold' ? '255,224,138' : l.kind === 'equip' ? '255,210,150' : '200,232,255';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 4; i++) {
      ctx.fillStyle = `rgba(${tc},${0.30 - i * 0.055})`;
      ctx.beginPath(); ctx.arc(px - nx * i * 6, y - ny * i * 6, 4.6 - i * 0.85, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ell(ctx, px, py, Math.max(4, 7 - lift * 0.45), Math.max(1.5, 3 - lift * 0.2), 'rgba(0,0,0,.35)');
  ctx.save();
  if (l.kind === 'gold') {
    ell(ctx, px, y, 6, 6, '#e8b84a', '#7a5518', 1.4);
    ell(ctx, px - 1.5, y - 1.5, 2.2, 2.2, '#fff0b8');
    ell(ctx, px, y, 3, 3, null, '#a87a2a', 1);
  } else if (l.kind === 'potion') {
    const c = CONSUMABLES[l.key].color;
    ctx.fillStyle = '#cfd6dd'; ctx.fillRect(px - 2, y - 9, 4, 3);
    poly(ctx, [[px - 5, y - 6], [px + 5, y - 6], [px + 6, y + 3], [px + 3, y + 6], [px - 3, y + 6], [px - 6, y + 3]], c, '#1c1712', 1.3);
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(px - 3, y - 4, 1.6, 5);
  } else if (l.kind === 'scroll') {
    ctx.fillStyle = '#d8c69a'; ctx.fillRect(px - 7, y - 5, 14, 10);
    ctx.fillStyle = '#8a6a3a'; ctx.fillRect(px - 7, y - 5, 14, 2); ctx.fillRect(px - 7, y + 3, 14, 2);
    ctx.fillStyle = SCROLLS[l.key].color; ctx.fillRect(px - 2, y - 4, 4, 8);
    ctx.strokeStyle = '#2a2016'; ctx.lineWidth = 1; ctx.strokeRect(px - 7, y - 5, 14, 10);
  } else if (l.kind === 'equip') {
    const rar = RARITY[ITEM_BASE[l.item.base].rar];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, px, y, 17, 15, hexA(rar.color, 0.22));
    ell(ctx, px, y, 9, 8, hexA(rar.color, 0.25));
    ctx.restore();
    if (l.item.kind === 'weapon') {
      ctx.translate(px, y);
      ctx.rotate(-0.7);
      ctx.fillStyle = '#cfd6e2'; ctx.fillRect(-1.8, -11, 3.6, 16);
      ctx.fillStyle = rar.color; ctx.fillRect(-5, 4, 10, 2.5); ctx.fillRect(-1.5, 6, 3, 5);
      ctx.strokeStyle = '#1a1612'; ctx.lineWidth = 1; ctx.strokeRect(-1.8, -11, 3.6, 16);
    } else {
      poly(ctx, [[px - 8, y - 6], [px + 8, y - 6], [px + 8, y + 1], [px, y + 9], [px - 8, y + 1]], rar.color, '#1a1612', 1.4);
      poly(ctx, [[px - 5, y - 3], [px + 5, y - 3], [px + 5, y + 0.5], [px, y + 5], [px - 5, y + 0.5]], '#3a3f48');
    }
  }
  ctx.restore();
  // 장비 이름표
  if (l.kind === 'equip') {
    const nm = itemName(l.item);
    const rar = RARITY[ITEM_BASE[l.item.base].rar];
    ctx.save();
    ctx.font = '10px Galmuri11, Pretendard, sans-serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(nm).width;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(px - tw / 2 - 3, y - 30, tw + 6, 13);
    // 고등급 이름표는 shadowBlur 대신 밝은 색으로만 구분한다(모바일 GPU 부담 절감)
    ctx.fillStyle = rar.color; ctx.fillText(nm, px, y - 19);
    ctx.restore();
  }
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/* ---------- 발열 절감용 캐시: 빛 글로우 스프라이트·어둠 비네트 ---------- */
/* 매 프레임 createRadialGradient로 그리던 빛을 색상별 1회 생성 캔버스로 대체한다. */
const GLOW_CACHE = {};
function glowSprite(r, g, b) {
  const key = r + ',' + g + ',' + b;
  if (GLOW_CACHE[key]) return GLOW_CACHE[key];
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g2 = c.getContext('2d');
  const gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.5, `rgba(${r},${g},${b},0.4)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
  GLOW_CACHE[key] = c;
  return c;
}
let VIG_CACHE = null;
function vignetteCanvas(W, H, amb, zoom) {
  const key = W + 'x' + H + ':' + amb.toFixed(2) + ':' + zoom.toFixed(2);
  if (VIG_CACHE && VIG_CACHE.key === key) return VIG_CACHE.canvas;
  const maxR = Math.max(W, H) * 0.72;
  const size = Math.ceil(maxR * 2);
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const g2 = c.getContext('2d');
  const gr = g2.createRadialGradient(maxR, maxR, 70 * zoom, maxR, maxR, maxR);
  gr.addColorStop(0, 'rgba(6,4,3,0)');
  gr.addColorStop(0.55, `rgba(6,4,3,${amb * 0.55})`);
  gr.addColorStop(1, `rgba(6,4,3,${amb})`);
  g2.fillStyle = gr; g2.fillRect(0, 0, size, size);
  VIG_CACHE = { key, canvas: c };
  return c;
}

/* ---------- 투사체 ---------- */
function drawProjectile(ctx, pr, t) {
  const [px, py0] = project(pr.fx, pr.fy);
  const py = py0 - (pr.z || 22);
  // 그림자
  ell(ctx, px, py0 + 1, 5, 2.2, 'rgba(0,0,0,.3)');
  let cx = pr.vx, cy = pr.vy;
  const sl = Math.hypot(cx, cy) || 1; cx /= sl; cy /= sl;
  let sx = cx - cy, sy = (cx + cy) * 0.5;
  const sn = Math.hypot(sx, sy) || 1; sx /= sn; sy /= sn;
  const ang = Math.atan2(sy, sx);
  ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
  if (pr.kind === 'arrow' || pr.kind === 'earrow') {
    ctx.strokeStyle = pr.kind === 'arrow' ? '#d8cba8' : '#9a8a70'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(8, 0); ctx.stroke();
    ctx.fillStyle = pr.kind === 'arrow' ? '#e8eef8' : '#c06a5a';
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(6, -3.4); ctx.lineTo(6, 3.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9b48a'; ctx.fillRect(-14, -3, 4, 1.6); ctx.fillRect(-14, 1.4, 4, 1.6);
  } else if (pr.kind === 'bolt') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, 0, 0, 13, 13, 'rgba(140,180,255,0.28)');
    ctx.restore();
    ell(ctx, 0, 0, 5, 5, '#bcd6ff', '#4a6aa8', 1.2);
    ell(ctx, -1.5, -1.5, 2, 2, '#f2f8ff');
  } else if (pr.kind === 'fireball') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, -6, 0, 18, 12, 'rgba(255,110,30,0.25)');
    ctx.restore();
    ell(ctx, 0, 0, 8, 8, '#f08a2e', '#8a3a12', 1.3);
    ell(ctx, -1.5, -1.5, 4.4, 4.4, '#ffd27a');
    for (let i = 0; i < 3; i++) ell(ctx, -12 - i * 5, Math.sin(t * 20 + i) * 2.4, 3.6 - i, 2.4 - i * 0.5, `rgba(255,${140 - i * 20},50,${0.5 - i * 0.12})`);
  } else if (pr.kind === 'dorb') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, 0, 0, 13, 13, 'rgba(190,60,80,0.28)');
    ctx.restore();
    ell(ctx, 0, 0, 5.5, 5.5, '#7a2436', '#2a0c14', 1.3);
    ell(ctx, -1.4, -1.4, 2.2, 2.2, '#e06a7a');
  }
  ctx.restore();
}

/* ---------- 이펙트 ---------- */
function drawFx(ctx, fx, t) {
  const p = 1 - fx.t / fx.dur;
  const e = 1 - Math.pow(1 - p, 2.2);
  ctx.save();
  if (fx.type === 'slash') {
    const [px, py] = project(fx.fx, fx.fy);
    const py2 = py - 20;
    let cx = Math.cos(fx.ang), cy = Math.sin(fx.ang);
    let sdx = cx - cy, sdy = (cx + cy) * 0.5; const sl = Math.hypot(sdx, sdy) || 1; sdx /= sl; sdy /= sl;
    const baseAng = Math.atan2(sdy, sdx);
    const R = fx.r * 38;
    const sweep = fx.half || 1.0;
    const a0 = baseAng - sweep * (fx.step === 2 ? 1.45 : 1.1) + (fx.step === 2 ? 2.9 : 2.2) * e;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, 1 - p * 0.9);
    for (let k = 0; k < 2; k++) {
      ctx.strokeStyle = k === 0 ? 'rgba(255,220,150,0.85)' : 'rgba(255,255,255,0.95)';
      ctx.lineWidth = (k === 0 ? 11 : 3.4) * (fx.step === 2 ? 1.25 : 1) * (1 - p * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py2, R - k * 4, baseAng - sweep - 0.35 * e, baseAng + sweep + (fx.step === 2 ? 0.5 : -0.35) * e);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (fx.type === 'ring') {
    const [px, py] = project(fx.fx, fx.fy);
    const rx = fx.r * 45.25 * (0.35 + 0.65 * e), ry = fx.r * 22.63 * (0.35 + 0.65 * e);
    ctx.globalAlpha = Math.max(0, 1 - p);
    if (fx.fill) { ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fx.fill; ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = fx.color || '#ffd27a'; ctx.lineWidth = fx.lw || 3.2; ctx.stroke();
  } else if (fx.type === 'burst') {
    const [px, py] = project(fx.fx, fx.fy);
    const py2 = py - (fx.z || 14);
    const r = fx.r * 40 * (0.3 + 0.7 * e);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, 1 - p);
    const gr = ctx.createRadialGradient(px, py2, 0, px, py2, r);
    gr.addColorStop(0, fx.col2 || 'rgba(255,240,190,0.95)');
    gr.addColorStop(0.45, fx.color || 'rgba(255,140,50,0.6)');
    gr.addColorStop(1, 'rgba(255,100,30,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py2, r, 0, Math.PI * 2); ctx.fill();
  } else if (fx.type === 'beam') {
    const [px, py] = project(fx.fx, fx.fy);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - p) * 1.6));
    const bh = 260, bw = 34 * (1 - p * 0.4);
    const gr = ctx.createLinearGradient(0, py - bh, 0, py);
    gr.addColorStop(0, 'rgba(255,230,150,0)'); gr.addColorStop(0.5, 'rgba(255,225,140,0.55)'); gr.addColorStop(1, 'rgba(255,245,200,0.9)');
    ctx.fillStyle = gr; ctx.fillRect(px - bw / 2, py - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,255,230,0.8)'; ctx.fillRect(px - bw / 6, py - bh, bw / 3, bh);
  } else if (fx.type === 'flash') {
    const [px, py] = project(fx.fx, fx.fy);
    const py2 = py - (fx.z || 20);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, 1 - p);
    const r = (fx.r || 2) * 40 * (0.4 + 0.6 * e);
    ell(ctx, px, py2, r, r, fx.color || 'rgba(180,220,255,0.6)');
  } else if (fx.type === 'heal') {
    ctx.restore(); return;
  }
  ctx.restore();
}

/* ---------- 메인 렌더 ---------- */
function render() {
  const W = view.w, H = view.h, dpr = view.dpr, zoom = view.zoom;
  const PS = powerSaveOn();
  let drawPar = 0;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = zone.indoor ? '#0b0908' : '#1a1611';
  ctx.fillRect(0, 0, W, H);
  const shx = shakeX, shy = shakeY;
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (W / 2 - camWX * zoom + shx), dpr * (H / 2 - camWY * zoom + shy));
  ctx.imageSmoothingEnabled = false;

  // 1) 지면
  if (zone.groundCanvas) ctx.drawImage(zone.groundCanvas, 0, 0);

  // 시야 범위 (월드 px)
  const halfW = (W / 2) / zoom + 70, halfH = (H / 2) / zoom + 90;
  const vL = camWX - halfW, vR = camWX + halfW, vT = camWY - halfH, vB = camWY + halfH;

  // 2) 포탈 룬 / 이동 목표 / 타깃 링
  for (const p of zone.portals) {
    if (p.hidden) continue;
    const [px, py] = project(p.fx, p.fy);
    if (px < vL || px > vR || py < vT || py > vR) continue;
    const pulse = 0.6 + 0.4 * Math.sin(gTime * 2.6 + p.fx);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ell(ctx, px, py, 42, 21, hexA(p.color, 0.10 + 0.06 * pulse));
    ctx.restore();
    ctx.strokeStyle = hexA(p.color, 0.75); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(px, py, 36, 18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = hexA(p.color, 0.45); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(px, py, 26 + pulse * 3, 13 + pulse * 1.5, 0, 0, Math.PI * 2); ctx.stroke();
    // 룬 마크
    ctx.fillStyle = hexA(p.color, 0.8);
    for (let i = 0; i < 6; i++) {
      const a = gTime * 0.7 + i * Math.PI / 3;
      ctx.fillRect(px + Math.cos(a) * 31 - 1.5, py + Math.sin(a) * 15.5 - 1.5, 3, 3);
    }
    // 위로 피어오르는 빛
    for (let i = 0; i < 3; i++) {
      const ph = (gTime * 0.6 + i * 0.33 + p.fx) % 1;
      ctx.fillStyle = hexA(p.color, (1 - ph) * 0.55);
      ctx.fillRect(px - 14 + i * 14 + Math.sin(gTime * 2 + i) * 3, py - ph * 34, 2.4, 5);
    }
    ctx.save();
    ctx.font = '11px Galmuri11, Pretendard, sans-serif'; ctx.textAlign = 'center';
    const nm = ZONES[p.target].short;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    const tw = ctx.measureText(nm).width;
    ctx.fillRect(px - tw / 2 - 4, py - 50, tw + 8, 14);
    ctx.fillStyle = hexA(p.color, 0.95); ctx.fillText(nm, px, py - 39);
    ctx.restore();
  }
  // 이동 목표 마커
  if (P.moveDest) {
    const [px, py] = project(P.moveDest.fx, P.moveDest.fy);
    const pl = 0.6 + 0.4 * Math.sin(gTime * 6);
    ctx.strokeStyle = `rgba(230,220,170,${0.5 + 0.3 * pl})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py, 10, 5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - 4, py); ctx.lineTo(px + 4, py); ctx.moveTo(px, py - 2.4); ctx.lineTo(px, py + 2.4); ctx.stroke();
  }
  // 텔레그래프 (지면)
  for (const tl of TEL) drawTelegraph(ctx, tl);

  // 지면 이펙트 링
  for (const fx of FX) if (fx.type === 'ring') drawFx(ctx, fx, gTime);

  // 3) 깊이 정렬 렌더
  const drawList = [];
  for (const pr of zone.props) {
    const [px, py] = project(pr.fx, pr.fy);
    if (px < vL - 100 || px > vR + 100 || py < vT - 40 || py > vB + 190) continue;
    drawList.push({ d: pr.depth, k: 'prop', o: pr, px, py });
  }
  for (const l of LOOT) if (l.alive) drawList.push({ d: l.fx + l.fy, k: 'loot', o: l });
  for (const m of MON) if (m.alive !== false) drawList.push({ d: m.fx + m.fy, k: 'mon', o: m });
  for (const n of zone.npcs) drawList.push({ d: n.fx + n.fy, k: 'npc', o: n });
  if (typeof onlinePeersVisible === 'function') {
    try { for (const pr of onlinePeersVisible()) drawList.push({ d: pr.fx + pr.fy + 0.0005, k: 'peer', o: pr }); } catch (e) { }
  }
  drawList.push({ d: P.fx + P.fy + 0.001, k: 'player', o: P });
  drawList.sort((a, b) => a.d - b.d);
  for (const it of drawList) {
    if (it.k === 'prop') {
      const pr = it.o;
      let pc;
      if (pr.kind === 'roof') pc = makeRoofCanvas(pr.hs.w, pr.hs.h, zone.theme);
      else pc = makePropCanvas(pr.kind, zone.theme);
      ctx.drawImage(pc.canvas, it.px - pc.ax, it.py - pc.ay);
    } else if (it.k === 'loot') {
      drawLootIcon(ctx, it.o, it.px || (it.px = project(it.o.fx, it.o.fy)[0]), it.py || (it.py = project(it.o.fx, it.o.fy)[1]));
    } else if (it.k === 'mon') drawMonster(ctx, it.o, gTime);
    else if (it.k === 'npc') drawNpc(ctx, it.o, gTime);
    else if (it.k === 'peer') { if (typeof drawPeer === 'function') drawPeer(ctx, it.o, gTime); }
    else drawPlayer(ctx, P, gTime);
  }
  // 동행 마법인형
  if (typeof drawDollCompanion === 'function') { try { drawDollCompanion(ctx, gTime); } catch (e) { } }

  // 4) 투사체 · FX · 파티클 · 플로팅 텍스트
  for (const pr of PROJ) drawProjectile(ctx, pr, gTime);
  for (const fx of FX) if (fx.type !== 'ring') drawFx(ctx, fx, gTime);
  for (const pa of PARTS) {
    drawPar = (drawPar + 1) & 1;
    if (PS && drawPar) continue; // 절전 모드: 파티클 절반만 그림
    const [px, py] = project(pa.fx, pa.fy);
    const lifeP = pa.life / pa.maxLife;
    ctx.globalAlpha = Math.max(0, Math.min(1, lifeP * 1.4));
    ctx.fillStyle = pa.color;
    const sz = pa.size * (0.5 + lifeP * 0.5);
    ctx.fillRect(px - sz / 2, py - pa.z - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;
  for (const fl of FLOATS) {
    const [px, py] = project(fl.fx, fl.fy);
    const p = 1 - fl.life / fl.maxLife;
    const pop = p < 0.18 ? 1.35 - p * 1.9 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fl.life * 2.4));
    ctx.font = `${Math.round(fl.size * pop)}px Galmuri11, Pretendard, sans-serif`;
    ctx.textAlign = 'center';
    const yy = py - fl.z - p * 30;
    if (!PS) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(12,9,7,0.9)'; ctx.strokeText(fl.text, px, yy); }
    ctx.fillStyle = fl.color; ctx.fillText(fl.text, px, yy);
    ctx.restore();
  }

  // 5) 어둠 비네트 + 빛
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const amb = zone.amb != null ? zone.amb : 0.5;
  const pScreenX = W / 2 + (project(P.fx, P.fy)[0] - camWX) * zoom;
  const pScreenY = H / 2 + (project(P.fx, P.fy)[1] - camWY) * zoom;
  if (amb > 0) {
    const maxR = Math.max(W, H) * 0.72;
    ctx.drawImage(vignetteCanvas(W, H, amb, zoom), pScreenX - maxR, pScreenY - maxR);
  }
  // 따뜻한 빛 (가산) — 색상별 캐시 스프라이트로 그림(매 프레임 그라디언트 생성 제거)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lt of zone.lights) {
    // 절전 모드: 장식용 룬·불티·얼음 조명은 생략(화로·포탈·창문 불빛만 유지)
    if (PS && (lt.kind === 'rune' || lt.kind === 'ember' || lt.kind === 'ice')) continue;
    const [lx, ly] = project(lt.fx, lt.fy);
    const sxp = W / 2 + (lx - camWX) * zoom, syp = H / 2 + (ly - camWY) * zoom - 22 * zoom;
    const R = lt.r * 46 * zoom;
    if (sxp < -R || sxp > W + R || syp < -R || syp > H + R) continue;
    const fl = lt.kind === 'fire' ? (0.82 + 0.18 * Math.sin(gTime * 11 + lt.ph) + 0.06 * Math.sin(gTime * 23 + lt.ph * 2)) : (0.85 + 0.15 * Math.sin(gTime * 2 + lt.ph));
    const inten = lt.kind === 'rune' ? 0.24 : lt.kind === 'ember' ? 0.42 : lt.kind === 'ice' ? 0.72 : 1;
    const lspr = glowSprite(lt.col[0], lt.col[1], lt.col[2]);
    const LR = R * fl;
    ctx.globalAlpha = Math.min(1, 0.30 * fl * inten);
    ctx.drawImage(lspr, sxp - LR, syp - LR, LR * 2, LR * 2);
  }
  ctx.globalAlpha = 1;
  // 플레이어 횃불 느낌 은은한 따뜻함
  {
    const R = 150 * zoom;
    ctx.globalAlpha = 0.10;
    ctx.drawImage(glowSprite(255, 190, 120), pScreenX - R, pScreenY - 12 - R, R * 2, R * 2);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // 불꽃 파티클 (화로)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fireN = PS ? 2 : 4;
  for (const lt of zone.lights) {
    if (lt.kind !== 'fire') continue;
    const [lx, ly] = project(lt.fx, lt.fy);
    const sxp = W / 2 + (lx - camWX) * zoom, syp = H / 2 + (ly - camWY) * zoom - 32 * zoom;
    if (sxp < -40 || sxp > W + 40 || syp < -40 || syp > H + 40) continue;
    for (let i = 0; i < fireN; i++) {
      const ph = (gTime * (1.6 + i * 0.27) + lt.ph + i * 0.31) % 1;
      const fx = sxp + Math.sin(gTime * 7 + i * 2.2 + lt.ph) * 4 * zoom;
      const fy = syp - ph * 20 * zoom;
      const sz = (1 - ph) * 5 * zoom;
      ctx.fillStyle = `rgba(255,${150 - ph * 70},40,${(1 - ph) * 0.75})`;
      ctx.fillRect(fx - sz / 2, fy - sz / 2, sz, sz * 1.4);
    }
  }
  ctx.restore();

  // 초원 안개 / 설원 서리 안개 (절전 모드에서는 생략)
  if (zone.fog && !PS) drawFog(ctx, W, H, gTime, zone.fogColor, zone.fogAlpha);
  // 지역별 은은한 대기 파티클 (재·불티·눈·보랏빛 티끌)
  if (zone.particles) drawAmbient(ctx, zone, W, H, gTime, PS ? 0.35 : 1);
  // 피격 붉은 비네트 / 강화 섬광 등
  if (hurtVig > 0) {
    const a = Math.min(0.6, hurtVig * 0.75);
    const gr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.max(W, H) * 0.72);
    gr.addColorStop(0, 'rgba(160,20,10,0)'); gr.addColorStop(1, `rgba(170,25,12,${a})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  if (goldFlash > 0) {
    ctx.fillStyle = `rgba(255,225,150,${goldFlash * 0.35})`; ctx.fillRect(0, 0, W, H);
  }
}

/* ---------- 미니맵 그리기 ---------- */
function drawMinimap() {
  if (!miniCtx || !zone.miniBase) return;
  const W = 224, H = 224;
  miniCtx.clearRect(0, 0, W, H);
  miniCtx.drawImage(zone.miniBase, 0, 0);
  const dot = (fx, fy, r, col, ring) => {
    const [x, y] = miniPos(zone, fx, fy);
    miniCtx.beginPath(); miniCtx.arc(x, y, r, 0, Math.PI * 2);
    miniCtx.fillStyle = col; miniCtx.fill();
    if (ring) { miniCtx.strokeStyle = ring; miniCtx.lineWidth = 1.5; miniCtx.stroke(); }
  };
  // 포탈
  for (const p of zone.portals) { if (p.hidden) continue; const [x, y] = miniPos(zone, p.fx, p.fy); miniCtx.fillStyle = '#7fd0e8'; miniCtx.fillRect(x - 2.5, y - 2.5, 5, 5); miniCtx.strokeStyle = '#0c1a1e'; miniCtx.lineWidth = 1; miniCtx.strokeRect(x - 2.5, y - 2.5, 5, 5); }
  // NPC
  for (const n of zone.npcs) dot(n.fx, n.fy, 3.2, '#7fd08a', '#0e1a10');
  // 몬스터
  for (const m of MON) {
    if (m.dead || m.type === 'scar') continue;
    if (m.boss) dot(m.fx, m.fy, 5, '#d8403a', '#ffe0a0');
    else dot(m.fx, m.fy, 2.6, '#d85a48');
  }
  // 다른 모험가(온라인)
  if (typeof onlinePeersVisible === 'function') {
    try {
      for (const pr of onlinePeersVisible()) {
        const [ox2, oy2] = miniPos(zone, pr.fx, pr.fy);
        miniCtx.beginPath(); miniCtx.arc(ox2, oy2, 3.4, 0, Math.PI * 2);
        miniCtx.fillStyle = '#7fe0d0'; miniCtx.fill(); miniCtx.strokeStyle = '#0c2420'; miniCtx.lineWidth = 1; miniCtx.stroke();
      }
    } catch (e) { }
  }
  // 플레이어
  const [pxx, pyy] = miniPos(zone, P.fx, P.fy);
  miniCtx.beginPath(); miniCtx.arc(pxx, pyy, 4.2, 0, Math.PI * 2);
  miniCtx.fillStyle = '#fff2c8'; miniCtx.fill();
  miniCtx.strokeStyle = '#3a2a10'; miniCtx.lineWidth = 1.5; miniCtx.stroke();
}
