'use strict';
/* ============================================================
   검은 성터 연대기 — 게임 코어 (상태/저장/입력/전투/AI/루프)
   ============================================================ */

let ctx = null, miniCtx = null;
let view = { w: 0, h: 0, dpr: 1, zoom: 1 };
let zone = null, OX = 0, OY = 32;
let gTime = 0, hitstop = 0, shake = 0, shakeX = 0, shakeY = 0, hurtVig = 0, goldFlash = 0;
let camWX = 0, camWY = 0;
let running = false, travelLock = false;
let uidSeq = 1;

const S = {
  cls: null, level: 1, exp: 0, gold: 0, hp: 1, mp: 1, map: 'town',
  potions: { red: 0, orange: 0, blue: 0, haste: 0, meat: 0, move_haste: 0, atk_haste: 0 },
  scrolls: { weapon: 0, armor: 0, teleport: 0, return: 0, transform: 0 },
  weapon: null, armor: null, shirt: null, gloves: null, cloak: null, ring1: null, ring2: null, amulet: null, inventory: [],
  stats: null, statPoints: 0, satiety: 100, alignment: 0,
  bossKills: 0, bestZone: 0, sound: true, kills: 0, powerSave: true,
  autoSell: 'off',
  dolls: { owned: {}, active: null }
};
let ST = {};
let P = {
  cls: 'knight', fx: 15, fy: 15, r: 0.26, vx: 0, vy: 0, pushX: 0, pushY: 0,
  aimX: 0, aimY: 1, moveAngle: Math.PI / 2, moving: false, walkT: 0,
  hp: 1, mp: 1, maxHp: 1, maxMp: 1, stamina: 100, staminaDelay: 0,
  atkT: 0, chain: 0, comboT: 0, attackAnim: null,
  dodgeT: 0, dodgeMax: 0.28, dodgeDX: 0, dodgeDY: 0, dodgeSpeed: 9.5, dodgeCd: 0, iframe: 0,
  skillCd: [0, 0, 0], potionCd: 0, hurtFlash: 0, dead: false,
  target: null, moveDest: null, path: null, pathI: 0, stuckT: 0, pendingInteract: null,
  lastCombatT: -99, fountainLogged: false,
  buffs: { haste: 0, transform: 0, moveHaste: 0, atkHaste: 0, command: 0 }, transformKey: null, volley: null
};
let MON = [], LOOT = [], PROJ = [], TEL = [], FX = [], PARTS = [], FLOATS = [];
const LOGS = [];
let keys = {};
let joy = { active: false, id: null, bx: 0, by: 0, dx: 0, dy: 0 };
let attackTouchHeld = false, attackKeyHeld = false;
let currentInteract = null;

/* ---------- 유틸 ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function project(fx, fy) { return [OX + (fx - fy) * TILE_W / 2, OY + (fx + fy) * TILE_H / 2]; }
function josa(word, a, b) {
  const ch = word.charCodeAt(word.length - 1);
  if (ch < 0xAC00 || ch > 0xD7A3) return a;
  return ((ch - 0xAC00) % 28) > 0 ? a : b;
}
function itemName(item) {
  if (!item) return '';
  const b = ITEM_BASE[item.base];
  return b.name + (item.enh > 0 ? ' +' + item.enh : '');
}
/* ---------- 변신 헬퍼 (Lv.1~300 · 15단계 해금, 지속 1시간) ---------- */
let tfApplyLockUntil = 0;   // 변신 적용 중복 방지 — 연타·유령 클릭에도 주문서는 정확히 1장만 소비된다
function tfNowMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
function activeTransform() {
  if (typeof P === 'undefined' || !P || !P.buffs || !(P.buffs.transform > 0)) return null;
  return (typeof TRANSFORMS !== 'undefined' && P.transformKey && TRANSFORMS[P.transformKey]) ? TRANSFORMS[P.transformKey] : null;
}
function unlockedTransformCount(lv) {
  let n = 0;
  for (const k of TRANSFORM_ORDER) if (TRANSFORMS[k].lv <= lv) n++;
  return n;
}
function nextTransformOf(lv) {
  for (const k of TRANSFORM_ORDER) { const tf = TRANSFORMS[k]; if (tf.lv > lv) return tf; }
  return null;
}
function applyTransform(key) {
  if (P.dead) return { ok: false, reason: 'dead' };
  const tf = TRANSFORMS[key];
  if (!tf) return { ok: false, reason: 'unknown' };
  if (tfNowMs() < tfApplyLockUntil) return { ok: false, reason: 'busy' };
  if (S.level < tf.lv) return { ok: false, reason: 'locked' };
  if ((S.scrolls.transform || 0) <= 0) { sfx('deny'); return { ok: false, reason: 'no_scroll' }; }
  tfApplyLockUntil = tfNowMs() + 450;
  S.scrolls.transform--;
  P.transformKey = key;
  P.buffs.transform = TRANSFORM_DUR;
  recalc(); clampVitals();
  FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.6, t: 0, dur: 0.5, color: tf.ring || 'rgba(190,130,170,0.8)', fill: tf.aura || 'rgba(120,70,110,0.18)', lw: 4 });
  FX.push({ type: 'burst', fx: P.fx, fy: P.fy, z: 20, r: 2, t: 0, dur: 0.45, color: tf.aura2 || 'rgba(170,90,110,0.5)' });
  addFloat(P.fx, P.fy, 2.0, tf.name + ' 변신!', tf.floatColor || '#ffe0a0', 16, true);
  sfx('buff'); sfx('warhorn'); vib([15, 40, 25]);
  addLog(`변신 주문서를 사용했습니다! 1시간(60분) 동안 「${tf.name}」(으)로 변신합니다.`, '#e8a8d0');
  saveAll();
  if (typeof onlineSyncProfile === 'function') { try { onlineSyncProfile(); } catch (e) { } }
  if (typeof pushPresence === 'function') { try { pushPresence(); } catch (e) { } }
  return { ok: true, tf };
}
function clearTransform(quiet) {
  const had = P.buffs.transform > 0;
  const tf = activeTransform();
  P.buffs.transform = 0; P.transformKey = null;
  recalc(); clampVitals();
  if (had && !quiet) {
    addLog(tf ? `${tf.name} 변신을 풀었습니다.` : '변신을 풀었습니다.', '#b8a890');
    addFloat(P.fx, P.fy, 1.8, '변신 해제', '#d8c8b0', 13);
    sfx('ui');
  }
  saveAll();
  if (typeof pushPresence === 'function') { try { pushPresence(); } catch (e) { } }
  return had;
}

/* ---------- 오디오 ---------- */
const AUDIO = { ctx: null, master: null };
let noiseBuf = null;
function audioInit() {
  if (AUDIO.ctx) { if (AUDIO.ctx.state === 'suspended') AUDIO.ctx.resume().catch(() => { }); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    AUDIO.ctx = new AC();
    AUDIO.master = AUDIO.ctx.createGain();
    AUDIO.master.gain.value = S.sound ? 0.5 : 0;
    AUDIO.master.connect(AUDIO.ctx.destination);
  } catch (e) { AUDIO.ctx = null; }
}
function sfxSetOn(on) { S.sound = !!on; if (AUDIO.master) AUDIO.master.gain.value = on ? 0.5 : 0; lsSet(KEYS.sound, on ? '1' : '0'); }
function tone(o) {
  const ac = AUDIO.ctx; if (!ac || !S.sound) return;
  try {
    const t0 = ac.currentTime + (o.delay || 0);
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f || 440, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + (o.dur || 0.15));
    const vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + (o.atk || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.15));
    osc.connect(g); g.connect(AUDIO.master);
    osc.start(t0); osc.stop(t0 + (o.dur || 0.15) + 0.04);
  } catch (e) { }
}
function noise(o) {
  const ac = AUDIO.ctx; if (!ac || !S.sound) return;
  try {
    if (!noiseBuf) {
      const len = Math.floor(ac.sampleRate * 0.8);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ac.currentTime + (o.delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const flt = ac.createBiquadFilter(); flt.type = o.type || 'lowpass';
    flt.frequency.setValueAtTime(o.f || 1200, t0);
    if (o.f2) flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.f2), t0 + (o.dur || 0.12));
    const g = ac.createGain();
    const vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.12));
    src.connect(flt); flt.connect(g); g.connect(AUDIO.master);
    src.start(t0); src.stop(t0 + (o.dur || 0.12) + 0.04);
  } catch (e) { }
}
function sfx(name) {
  if (!AUDIO.ctx || !S.sound) return;
  switch (name) {
    case 'slash': noise({ dur: 0.10, vol: 0.22, f: 2600, f2: 600, type: 'bandpass' }); break;
    case 'hit': noise({ dur: 0.09, vol: 0.4, f: 900, f2: 180 }); tone({ f: 150, f2: 60, dur: 0.1, type: 'triangle', vol: 0.35 }); break;
    case 'crit': noise({ dur: 0.14, vol: 0.5, f: 1600, f2: 220 }); tone({ f: 220, f2: 70, dur: 0.16, type: 'square', vol: 0.22 }); tone({ f: 880, f2: 1320, dur: 0.12, type: 'sine', vol: 0.18 }); break;
    case 'bow': tone({ f: 520, f2: 180, dur: 0.10, type: 'triangle', vol: 0.28 }); noise({ dur: 0.05, vol: 0.12, f: 3000, type: 'highpass' }); break;
    case 'magic': tone({ f: 660, f2: 1320, dur: 0.16, type: 'sine', vol: 0.22 }); tone({ f: 990, f2: 1980, dur: 0.14, type: 'sine', vol: 0.12, delay: 0.02 }); break;
    case 'fire': noise({ dur: 0.22, vol: 0.3, f: 700, f2: 150 }); tone({ f: 200, f2: 60, dur: 0.25, type: 'sawtooth', vol: 0.14 }); break;
    case 'boom': noise({ dur: 0.34, vol: 0.5, f: 500, f2: 80 }); tone({ f: 110, f2: 38, dur: 0.34, type: 'sine', vol: 0.45 }); break;
    case 'frost': tone({ f: 1400, f2: 2100, dur: 0.25, type: 'sine', vol: 0.16 }); tone({ f: 2100, f2: 900, dur: 0.3, type: 'triangle', vol: 0.12, delay: 0.04 }); noise({ dur: 0.2, vol: 0.12, f: 4000, type: 'highpass' }); break;
    case 'heal': [523, 659, 784, 1046].forEach((f, i) => tone({ f, dur: 0.16, type: 'sine', vol: 0.16, delay: i * 0.06 })); break;
    case 'coin': tone({ f: 1320, dur: 0.06, type: 'square', vol: 0.12 }); tone({ f: 1760, dur: 0.09, type: 'square', vol: 0.12, delay: 0.05 }); break;
    case 'item': tone({ f: 740, dur: 0.08, type: 'triangle', vol: 0.2 }); tone({ f: 988, dur: 0.12, type: 'triangle', vol: 0.2, delay: 0.07 }); break;
    case 'potion': tone({ f: 360, f2: 620, dur: 0.14, type: 'sine', vol: 0.24 }); tone({ f: 520, f2: 900, dur: 0.12, type: 'sine', vol: 0.18, delay: 0.1 }); break;
    case 'eat': noise({ dur: 0.07, vol: 0.25, f: 1200 }); noise({ dur: 0.07, vol: 0.25, f: 1000, delay: 0.1 }); break;
    case 'deny': tone({ f: 160, dur: 0.1, type: 'square', vol: 0.14 }); break;
    case 'hurt': noise({ dur: 0.12, vol: 0.4, f: 600, f2: 150 }); tone({ f: 220, f2: 90, dur: 0.16, type: 'sawtooth', vol: 0.18 }); break;
    case 'dodge': noise({ dur: 0.16, vol: 0.22, f: 500, f2: 2400, type: 'bandpass' }); break;
    case 'enemy_swing': noise({ dur: 0.1, vol: 0.2, f: 1200, f2: 300 }); break;
    case 'levelup': [392, 523, 659, 784, 1046].forEach((f, i) => tone({ f, dur: 0.22, type: 'triangle', vol: 0.22, delay: i * 0.09 })); break;
    case 'kill': tone({ f: 300, f2: 110, dur: 0.18, type: 'triangle', vol: 0.28 }); noise({ dur: 0.16, vol: 0.28, f: 700, f2: 150 }); break;
    case 'hammer': noise({ dur: 0.07, vol: 0.5, f: 3200, f2: 900, type: 'bandpass' }); tone({ f: 1250, f2: 620, dur: 0.1, type: 'square', vol: 0.12 }); break;
    case 'heartbeat': tone({ f: 62, f2: 42, dur: 0.13, type: 'sine', vol: 0.5 }); tone({ f: 56, f2: 38, dur: 0.12, type: 'sine', vol: 0.38, delay: 0.16 }); break;
    case 'enh_ok': [523, 659, 784, 1175].forEach((f, i) => tone({ f, dur: 0.24, type: 'triangle', vol: 0.22, delay: i * 0.08 })); noise({ dur: 0.4, vol: 0.14, f: 5000, type: 'highpass', delay: 0.1 }); break;
    case 'enh_fail': tone({ f: 330, f2: 160, dur: 0.3, type: 'sawtooth', vol: 0.2 }); tone({ f: 220, f2: 90, dur: 0.4, type: 'square', vol: 0.14, delay: 0.12 }); break;
    case 'enh_destroy': noise({ dur: 0.5, vol: 0.55, f: 2600, f2: 120 }); tone({ f: 120, f2: 32, dur: 0.5, type: 'sine', vol: 0.5 }); break;
    case 'teleport': tone({ f: 300, f2: 1800, dur: 0.3, type: 'sine', vol: 0.2 }); noise({ dur: 0.25, vol: 0.2, f: 2000, f2: 400, type: 'bandpass' }); break;
    case 'buff': tone({ f: 440, f2: 880, dur: 0.22, type: 'triangle', vol: 0.22 }); tone({ f: 660, f2: 1320, dur: 0.22, type: 'sine', vol: 0.14, delay: 0.06 }); break;
    case 'roar': tone({ f: 90, f2: 55, dur: 0.6, type: 'sawtooth', vol: 0.35 }); noise({ dur: 0.5, vol: 0.3, f: 400, f2: 120 }); break;
    case 'boss_die': [196, 147, 98, 65].forEach((f, i) => tone({ f, dur: 0.4, type: 'sawtooth', vol: 0.22, delay: i * 0.12 })); noise({ dur: 0.8, vol: 0.4, f: 900, f2: 80 }); break;
    case 'ui': tone({ f: 600, dur: 0.04, type: 'square', vol: 0.06 }); break;
    case 'stun': tone({ f: 980, f2: 620, dur: 0.24, type: 'sine', vol: 0.2 }); break;
    case 'scroll': noise({ dur: 0.18, vol: 0.2, f: 2400, f2: 700, type: 'bandpass' }); tone({ f: 700, f2: 1100, dur: 0.14, type: 'sine', vol: 0.12, delay: 0.05 }); break;
    case 'warhorn': tone({ f: 220, f2: 440, dur: 0.5, type: 'sawtooth', vol: 0.18 }); tone({ f: 330, f2: 660, dur: 0.5, type: 'triangle', vol: 0.14, delay: 0.05 }); break;
  }
}
function vib(pattern) { try { if (navigator && typeof navigator.vibrate === 'function' && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(pattern); } catch (e) { } }

/* ---------- 저장 / 로드 (항목별 분리 키, 로드 시 기존 값 덮어쓰지 않음) ---------- */
/* 다캐릭터 슬롯: 슬롯 1은 기존 키(dark_ruin_rpg_*)를 그대로 쓰고, 슬롯 2~4는 같은 이름 앞에
   dark_ruin_rpg_s2_ / s3_ / s4_ 를 붙여 완전히 독립 저장한다. (기존 저장값 무손실 마이그레이션 없음) */
const SLOT_MAX = 4;
const SLOTS_META_KEY = 'dark_ruin_rpg_slots';
let activeSlot = 1;
function isSlotMetaKey(k) { return k === SLOTS_META_KEY || /^dark_ruin_rpg_s[1-9]_/.test(String(k)); }
function slotKey(k, n) {
  const id = (n == null) ? activeSlot : n;
  if (id === 1 || id > SLOT_MAX || isSlotMetaKey(k)) return k;
  if (typeof k === 'string' && k.indexOf('dark_ruin_rpg_') === 0) return 'dark_ruin_rpg_s' + id + '_' + k.slice('dark_ruin_rpg_'.length);
  return k;
}
function lsGetRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSetRaw(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { } }
function lsGet(k) { return lsGetRaw(slotKey(k)); }
function lsSet(k, v) { lsSetRaw(slotKey(k), v); }
/* 마지막으로 저장한 값과 같으면 localStorage 쓰기를 건너뛴다.
   (가방이 커져도 매번 같은 inventory JSON을 통째로 다시 쓰지 않도록) */
const SAVE_MIRROR = {};
function lsSetDiff(k, v) {
  v = String(v);
  const kk = slotKey(k);
  if (SAVE_MIRROR[kk] === v) return;
  try { localStorage.setItem(kk, v); SAVE_MIRROR[kk] = v; } catch (e) { }
}
/* 가방(수천 개·수백 KB)은 자주 쓰지 않도록 별도로 최소 간격을 둔다.
   saveAll(true)/saveAll()는 즉시, saveAllSoon()의 자동 저장은 4초에 한 번만 inventory를 쓴다. */
let invWriteTimer = null, invLastWrite = 0;
function writeInventory(force) {
  let js;
  try { js = JSON.stringify(S.inventory); } catch (e) { return; }
  const kk = slotKey(KEYS.inventory);
  if (SAVE_MIRROR[kk] === js) return;
  const gap = Date.now() - invLastWrite;
  if (!force && invLastWrite > 0 && gap < 4000) {
    if (!invWriteTimer) invWriteTimer = setTimeout(() => { invWriteTimer = null; try { writeInventory(true); } catch (e) { } }, 4000 - gap);
    return;
  }
  if (invWriteTimer) { clearTimeout(invWriteTimer); invWriteTimer = null; }
  try { localStorage.setItem(kk, js); SAVE_MIRROR[kk] = js; invLastWrite = Date.now(); } catch (e) { }
}
function saveAll(force) {
  if (!S.cls) return;
  lsSetDiff(KEYS.cls, S.cls); lsSetDiff(KEYS.level, S.level); lsSetDiff(KEYS.exp, S.exp); lsSetDiff(KEYS.gold, S.gold);
  lsSetDiff(KEYS.hp, Math.round(P.hp)); lsSetDiff(KEYS.mp, Math.round(P.mp)); lsSetDiff(KEYS.map, S.map || 'town');
  lsSetDiff(KEYS.potions, JSON.stringify(S.potions)); lsSetDiff(KEYS.scrolls, JSON.stringify(S.scrolls));
  for (const sl of EQUIP_SLOTS) lsSetDiff(KEYS[sl.key], S[sl.key] ? JSON.stringify(S[sl.key]) : '');
  writeInventory(force !== false);
  lsSetDiff(KEYS.stats, JSON.stringify(S.stats)); lsSetDiff(KEYS.statPoints, S.statPoints);
  lsSetDiff(KEYS.satiety, Math.round(S.satiety * 10) / 10); lsSetDiff(KEYS.alignment, S.alignment);
  lsSetDiff(KEYS.bossKills, S.bossKills); lsSetDiff(KEYS.bestZone, S.bestZone);
  lsSetDiff(KEYS.sound, S.sound ? '1' : '0'); lsSetDiff(KEYS.kills, S.kills || 0);
  lsSetDiff(KEYS.powerSave, S.powerSave ? '1' : '0');
  lsSetDiff(KEYS.autoSell, normalizeAutoSellMode(S.autoSell));
  if (S.dolls) { try { lsSetDiff(KEYS.dolls, JSON.stringify(S.dolls)); } catch (e) { } }
  // 변신 상태(모습 + 남은 시간)도 슬롯별로 저장해 슬롯을 전환해도 이어진다
  lsSetDiff(KEYS.transform, (P && P.buffs && P.buffs.transform > 1 && P.transformKey && TRANSFORMS[P.transformKey]) ? JSON.stringify({ key: P.transformKey, remain: Math.round(P.buffs.transform) }) : '');
  if (typeof syncActiveSlotMeta === 'function') { try { syncActiveSlotMeta(); } catch (e) { } }
  if (typeof saveAutoState === 'function') { try { saveAutoState(false); } catch (e) { } }
}
function numOr(v, d) { const n = parseFloat(v); return isFinite(n) ? n : d; }
function jsonOr(raw, d) { if (raw == null || raw === '') return d; try { const v = JSON.parse(raw); return v == null ? d : v; } catch (e) { return d; } }
function loadAll() {
  const cls = lsGet(KEYS.cls);
  if (!cls || !CLASSES[cls]) return false;
  S.cls = cls;
  const c = CLASSES[cls];
  S.level = clamp(Math.round(numOr(lsGet(KEYS.level), 1)), 1, MAX_LEVEL);
  S.exp = Math.max(0, numOr(lsGet(KEYS.exp), 0));
  S.gold = Math.max(0, Math.round(numOr(lsGet(KEYS.gold), 0)));
  S.map = lsGet(KEYS.map) || 'town'; if (!ZONES[S.map]) S.map = 'town';
  const po = jsonOr(lsGet(KEYS.potions), null);
  S.potions = { red: 0, orange: 0, blue: 0, haste: 0, meat: 0, move_haste: 0, atk_haste: 0 };
  if (po) for (const k in S.potions) S.potions[k] = Math.max(0, Math.round(numOr(po[k], 0)));
  const sc = jsonOr(lsGet(KEYS.scrolls), null);
  S.scrolls = { weapon: 0, armor: 0, teleport: 0, return: 0, transform: 0 };
  if (sc) for (const k in S.scrolls) S.scrolls[k] = Math.max(0, Math.round(numOr(sc[k], 0)));
  const st = jsonOr(lsGet(KEYS.stats), null);
  S.stats = Object.assign({}, c.stats);
  if (st) for (const k in S.stats) S.stats[k] = clamp(Math.round(numOr(st[k], c.stats[k])), 1, 500);
  S.statPoints = Math.max(0, Math.round(numOr(lsGet(KEYS.statPoints), 0)));
  S.satiety = clamp(numOr(lsGet(KEYS.satiety), 100), 0, 100);
  S.alignment = Math.round(numOr(lsGet(KEYS.alignment), 0));
  S.bossKills = Math.max(0, Math.round(numOr(lsGet(KEYS.bossKills), 0)));
  S.bestZone = Math.max(0, Math.round(numOr(lsGet(KEYS.bestZone), 0)));
  const snd = lsGet(KEYS.sound); S.sound = snd == null ? true : snd === '1';
  // 절전(저발열) 모드: 저장값이 없으면 기본 켜짐(모바일 친화 기본값)
  const psv = lsGet(KEYS.powerSave); S.powerSave = psv == null ? true : psv === '1';
  // 자동 팔기 설정: 저장값이 없으면 꺼짐(기존 유저의 신화 장비를 실수로 팔지 않도록 기본값 꺼짐)
  S.autoSell = normalizeAutoSellMode(lsGet(KEYS.autoSell));
  S.kills = Math.max(0, Math.round(numOr(lsGet(KEYS.kills), 0)));
  // 마법인형 저장값 (없던 저장도 안전하게 기본값으로 초기화)
  const dl = jsonOr(lsGet(KEYS.dolls), null);
  const dolls = { owned: {}, active: null };
  if (dl && dl.owned && typeof dl.owned === 'object') {
    for (const k in dl.owned) if (DOLL_MAP[k]) { const n = Math.max(0, Math.round(numOr(dl.owned[k], 0))); if (n > 0) dolls.owned[k] = Math.min(9999, n); }
  }
  if (dl && dl.active && DOLL_MAP[dl.active] && dolls.owned[dl.active] > 0) dolls.active = dl.active;
  S.dolls = dolls;
  // 장비 슬롯 로드: 기존 저장값에 새 슬롯(티·장갑·망토·반지1/2·목걸이) 키가 없으면 null로 안전하게 마이그레이션
  for (const sl of EQUIP_SLOTS) {
    const it = jsonOr(lsGet(KEYS[sl.key]), null);
    S[sl.key] = (it && ITEM_BASE[it.base] && sl.kinds.indexOf(ITEM_BASE[it.base].kind) >= 0) ? it : null;
  }
  const invRaw = lsGet(KEYS.inventory);
  const inv = jsonOr(invRaw, []);
  S.inventory = Array.isArray(inv) ? inv.filter(it => it && ITEM_BASE[it.base]) : [];
  // 저장된 inventory 원문과 같으면 다음 saveAll에서 다시 쓰지 않도록 미러를 맞춰 둔다 (대용량 가방 부팅 쓰기 절약)
  if (S.inventory.length && invRaw && S.inventory.length === inv.length) SAVE_MIRROR[slotKey(KEYS.inventory)] = invRaw;
  // 새 아이템 uid가 기존 저장 아이템과 겹치지 않도록 최대 uid 다음부터 채번
  let maxUid = uidSeq - 1;
  for (const sl of EQUIP_SLOTS) if (S[sl.key] && S[sl.key].uid > maxUid) maxUid = S[sl.key].uid;
  for (const it of S.inventory) if (it.uid > maxUid) maxUid = it.uid;
  uidSeq = maxUid + 1;
  P.cls = cls;
  // 슬롯별 변신 상태 복원 (저장된 적이 없으면 변신 없음)
  const tfRaw = jsonOr(lsGet(KEYS.transform), null);
  if (tfRaw && tfRaw.key && TRANSFORMS[tfRaw.key] && numOr(tfRaw.remain, 0) > 1) {
    P.transformKey = tfRaw.key; P.buffs.transform = Math.min(TRANSFORM_DUR, numOr(tfRaw.remain, 0));
  } else { P.transformKey = null; P.buffs.transform = 0; }
  // 만렙 확장(300): 예전 만렙 60·200에서 멈춰 쌓여 있던 경험치도 이어서 반영한다.
  let lvUps = 0;
  while (S.exp >= expNeed(S.level) && S.level < MAX_LEVEL) { S.exp -= expNeed(S.level); S.level++; S.statPoints++; lvUps++; }
  recalc();
  P.hp = clamp(numOr(lsGet(KEYS.hp), ST.maxHp), 1, ST.maxHp);
  P.mp = clamp(numOr(lsGet(KEYS.mp), ST.maxMp), 0, ST.maxMp);
  return true;
}

/* ---------- 능력치 계산 ---------- */
/* 장착 중인 모든 장비의 능력치 보너스 합산 (강화 +0..+9 포함) */
function equipBonuses() {
  const b = { def: 0, hp: 0, mp: 0, atk: 0, crit: 0, mr: 0, str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  for (const sl of EQUIP_SLOTS) {
    const it = S[sl.key]; if (!it) continue;
    const base = ITEM_BASE[it.base]; if (!base) continue;
    if (base.kind !== 'weapon') { for (const k of EQUIP_STAT_FIELDS) if (base[k]) b[k] += base[k]; }
    const eb = enhBonus(base.kind, it.enh || 0);
    if (base.kind !== 'weapon') { b.def += eb.def || 0; b.hp += eb.hp || 0; }
  }
  return b;
}
/* 장착 중인 장비의 랜덤옵션 + 동행 중인 마법인형 옵션 합산 (전투·획득·오프라인 정산에 공통 적용) */
function activeDoll() {
  const a = S && S.dolls && S.dolls.active;
  return (a && DOLL_MAP[a]) ? DOLL_MAP[a] : null;
}
function bonusOptionTotals() {
  const b = { atk: 0, def: 0, hp: 0, mp: 0, crit: 0, atkSpd: 0, moveSpd: 0, dodge: 0, hpDrain: 0, mpDrain: 0, monsterDmg: 0, expBonus: 0, goldBonus: 0, mr: 0 };
  for (const sl of EQUIP_SLOTS) { const it = S[sl.key]; if (it) randOptCombatTotals(it, b); }
  const dl = activeDoll(); if (dl) dollCombatTotals(dl, b);
  return b;
}
function recalc() {
  if (!S.cls) return;
  const c = CLASSES[S.cls], lv = S.level, st = S.stats || c.stats;
  const wb = S.weapon ? ITEM_BASE[S.weapon.base] : null;
  const wEnh = S.weapon ? enhBonus('weapon', S.weapon.enh) : { atk: 0 };
  const wAtk = wb ? wb.atk + wEnh.atk : 0;
  const wMp = wb && wb.mp ? wb.mp : 0;
  const wCrit = wb && wb.crit ? wb.crit : 0;
  const wStat = (k) => (wb && wb[k]) ? wb[k] : 0;
  const eb = equipBonuses();
  const rb = bonusOptionTotals();
  // 장비의 능력치 보너스(STR/DEX/CON/INT/WIS/CHA)를 반영한 실효 능력치 (무기의 능력치 보너스도 포함)
  const est = {
    STR: st.STR + eb.str + wStat('str'), DEX: st.DEX + eb.dex + wStat('dex'), CON: st.CON + eb.con + wStat('con'),
    INT: st.INT + eb.int + wStat('int'), WIS: st.WIS + eb.wis + wStat('wis'), CHA: st.CHA + eb.cha + wStat('cha')
  };
  const tf = activeTransform();
  const d = {};
  d.maxHp = Math.round((50 + est.CON * 6 + c.hpG * (lv - 1) + eb.hp + wStat('hp') + rb.hp) * (1 + (tf && tf.hpPct ? tf.hpPct : 0)));
  d.maxMp = Math.round((20 + (est.INT + est.WIS) * 3 + c.mpG * (lv - 1) + wMp + eb.mp + rb.mp) * (1 + (tf && tf.mpPct ? tf.mpPct : 0)));
  let atkRaw = 4 + c.atkG * (lv - 1) + wAtk + eb.atk + rb.atk;
  if (S.cls === 'knight') atkRaw += est.STR * 0.6 + est.DEX * 0.15;
  else if (S.cls === 'elf' || S.cls === 'darkelf') atkRaw += est.DEX * 0.6 + est.STR * 0.15;
  else if (S.cls === 'lord') atkRaw += est.STR * 0.5 + est.CHA * 0.35;
  else if (S.cls === 'dragoon') atkRaw += est.STR * 0.7 + est.CON * 0.12;
  else atkRaw += est.INT * 0.65 + est.WIS * 0.15;
  // 변신 보너스 (활성 변신이 있을 때만 — HP·MP·공격력·방어(AC)·치명타·MP 회복에 반영)
  if (tf && tf.atkPct) atkRaw *= (1 + tf.atkPct);
  if (P && P.buffs && P.buffs.command > 0) atkRaw *= 1.15;
  d.atk = Math.round(atkRaw * 10) / 10;
  d.def = est.CON * 0.35 + lv * 0.4 + eb.def + wStat('def') + (tf ? (tf.def || 0) : 0) + rb.def;
  d.ac = 10 - Math.round(d.def);
  d.crit = Math.min(0.65, 0.08 + est.DEX * 0.006 + wCrit + eb.crit + rb.crit + (c.critBonus || 0));
  if (tf) d.crit = Math.min(0.9, d.crit + (tf.crit || 0));
  d.mr = Math.min(60, (eb.mr || 0) + wStat('mr') + rb.mr);
  d.spd = c.spd;
  d.mpRegen = 1.5 + est.WIS * 0.25 + (tf ? (tf.mpReg || 0) : 0);
  d.hpRegen = 1.0 + est.CON * 0.08;
  d.critMult = 1.75;
  d.weaponEnh = S.weapon ? S.weapon.enh : 0;
  d.equipDef = eb.def;
  d.potionCd = c.potionCd;
  // 랜덤옵션·인형 옵션으로 얻는 전투 보조 수치
  d.atkSpdPct = Math.min(0.5, rb.atkSpd);
  d.moveSpdPct = Math.min(0.4, rb.moveSpd);
  d.dodgePct = Math.min(0.35, rb.dodge);
  d.hpDrainPct = Math.min(0.15, rb.hpDrain);
  d.mpDrainPct = Math.min(0.12, rb.mpDrain);
  d.monsterDmgPct = Math.min(0.6, rb.monsterDmg);
  d.expBonusPct = Math.min(1.5, rb.expBonus + ((P && P.buffs && P.buffs.command > 0) ? 0.2 : 0));
  d.goldBonusPct = Math.min(1.5, rb.goldBonus + ((P && P.buffs && P.buffs.command > 0) ? 0.2 : 0));
  d.lifeStealPct = c.lifeSteal || 0;
  ST = d;
  if (P) { P.maxHp = ST.maxHp; P.maxMp = ST.maxMp; }
}
function clampVitals() {
  if (!ST.maxHp) return;
  P.hp = clamp(P.hp, P.dead ? 0 : 1, ST.maxHp);
  P.mp = clamp(P.mp, 0, ST.maxMp);
}

function sellPrice(item) {
  const b = ITEM_BASE[item.base];
  return Math.round((RARITY[b.rar].sell + (item.enh || 0) * 20 + randOptSellBonus(item)) * (1 + (S.stats.CHA - 10) * 0.01));
}
/* ---------- 자동 팔기 (기준 등급 이하 장비를 획득 즉시·가방 정리 시 골드로 전환) ---------- */
/* 모드: off(기본) / normal / advanced / rare / epic / legendary / mythic_down(신화 이하)
   안전 규칙: 장착 중인 8슬롯 장비와 강화(+1 이상) 장비는 어떤 모드에서도 자동 판매하지 않는다.
   소비 아이템(물약·주문서)과 마법인형은 가방 장비 목록(S.inventory)에 없어 판매 대상이 될 수 없다. */
const AUTO_SELL_MODES = {
  off: { label: '꺼짐', rars: [] },
  normal: { label: '일반 이하', rars: ['normal'] },
  advanced: { label: '고급 이하', rars: ['normal', 'advanced'] },
  rare: { label: '희귀 이하', rars: ['normal', 'advanced', 'rare'] },
  epic: { label: '영웅 이하', rars: ['normal', 'advanced', 'rare', 'epic'] },
  legendary: { label: '전설 이하', rars: ['normal', 'advanced', 'rare', 'epic', 'legendary'] },
  mythic_down: { label: '신화 이하', rars: ['normal', 'advanced', 'rare', 'epic', 'legendary', 'mythic'] }
};
const AUTO_SELL_ORDER = ['off', 'normal', 'advanced', 'rare', 'epic', 'legendary', 'mythic_down'];
function normalizeAutoSellMode(v) {
  return (typeof v === 'string' && AUTO_SELL_MODES[v]) ? v : 'off';
}
function autoSellMode() { return normalizeAutoSellMode(S && S.autoSell); }
function autoSellEnabled() { return autoSellMode() !== 'off'; }
function autoSellModeLabel(mode) { const m = AUTO_SELL_MODES[normalizeAutoSellMode(mode)]; return m ? m.label : '꺼짐'; }
function autoSellCoversRarity(rar, mode) {
  const m = AUTO_SELL_MODES[normalizeAutoSellMode(mode || autoSellMode())];
  return !!(m && m.rars.indexOf(rar) >= 0);
}
function autoSellProtectedItem(item) {
  if (!item) return true;
  const b = ITEM_BASE[item.base];
  if (!b) return true;
  if (equippedSlotOf(item)) return true;         // 장착 중인 장비 절대 보호
  if ((item.enh || 0) > 0) return true;           // 강화(+1 이상) 장비 보호
  return false;
}
function autoSellEligible(item, mode) {
  if (!item || !ITEM_BASE[item.base]) return false;
  const m = AUTO_SELL_MODES[normalizeAutoSellMode(mode || autoSellMode())];
  if (!m || !m.rars.length) return false;
  if (m.rars.indexOf(ITEM_BASE[item.base].rar) < 0) return false;
  return !autoSellProtectedItem(item);
}
function autoSellCandidates(mode) {
  const out = [];
  if (!S.inventory || !Array.isArray(S.inventory)) return out;
  for (const it of S.inventory) if (autoSellEligible(it, mode)) out.push(it);
  return out;
}
/* 획득 즉시 자동 판매: 자동 팔기 대상이면 골드로 바꾸고 { sold:true, price } 반환, 아니면 null */
function autoSellIncomingEquip(item, sourceLabel) {
  if (!autoSellEligible(item)) return null;
  const b = ITEM_BASE[item.base], rar = RARITY[b.rar] || RARITY.normal;
  const price = sellPrice(item);
  S.gold += price;
  const tag = sourceLabel ? ` (${sourceLabel})` : '';
  addLog(`[자동 판매] [${rar.name}] ${itemName(item)} → +${price}G${tag}`, rar.color);
  addFloat(P.fx, P.fy, 2.2, `[자동 판매] +${price}G`, '#ffd166', 15, true);
  FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.6, t: 0, dur: 0.45, color: rar.color, lw: 3 });
  sfx('coin');
  return { sold: true, price };
}
/* 가방에 이미 쌓인 미장착 장비를 현재 자동 팔기 기준으로 정리 (장착·강화 장비 보호) */
function autoSellSweep(reason) {
  const mode = autoSellMode();
  if (mode === 'off' || !S.inventory || !S.inventory.length) return { count: 0, gold: 0, byRar: {} };
  const list = autoSellCandidates(mode);
  if (!list.length) return { count: 0, gold: 0, byRar: {} };
  const uids = new Set(list.map(it => it.uid));
  let count = 0, total = 0; const byRar = {};
  for (let i = S.inventory.length - 1; i >= 0; i--) {
    const it = S.inventory[i];
    if (!uids.has(it.uid) || autoSellProtectedItem(it)) continue;
    const price = sellPrice(it);
    total += price; count++;
    const rar = ITEM_BASE[it.base].rar; byRar[rar] = (byRar[rar] || 0) + 1;
    S.inventory.splice(i, 1);
  }
  if (!count) return { count: 0, gold: 0, byRar };
  S.gold += total;
  addLog(`자동 팔기(${autoSellModeLabel(mode)}) — 가방 장비 ${count}개 판매 (+${total}G)`, '#ffd166');
  sfx('coin'); vib([12, 30, 20]);
  saveAll();
  return { count, gold: total, byRar };
}
function setAutoSell(mode, opts) {
  opts = opts || {};
  mode = normalizeAutoSellMode(mode);
  const prev = autoSellMode();
  S.autoSell = mode;
  lsSet(KEYS.autoSell, mode);
  let sweep = null;
  if (mode !== 'off' && !opts.noSweep) sweep = autoSellSweep('set');
  if (!opts.quiet) {
    if (mode === 'off') addLog('자동 팔기 꺼짐', '#d8ccb0');
    else addLog(`자동 팔기 켜짐 — ${autoSellModeLabel(mode)} 장비를 획득 즉시 골드로 판매합니다.${sweep && sweep.count ? ` (가방 ${sweep.count}개 +${sweep.gold}G)` : ''}`, '#ffd166');
  }
  saveAll();
  if (typeof updateAutoSellButton === 'function') updateAutoSellButton(true);
  return { mode, prev, sweep };
}
/* ---------- 레벨 300 확장: 상위 사냥터·보스 투기장 몬스터 스케일 ---------- */
function scaledMonsterLv(baseLv, zoneId) {
  const zid = zoneId || (typeof zone !== 'undefined' && zone ? zone.id : '');
  if (!HIGH_SCALE_ZONES[zid]) return baseLv;
  const add = Math.max(0, (S && S.level ? S.level : 1) - HIGH_SCALE_START);
  return Math.min(MAX_LEVEL, baseLv + add);
}

/* ---------- 로그 ---------- */
function addLog(text, color) {
  LOGS.push({ text: String(text), color: color || '#d8ccb0', t: gTime });
  if (LOGS.length > 40) LOGS.shift();
  if (typeof uiRenderLog === 'function') uiRenderLog();
}

/* ---------- 충돌 ---------- */
function solidTile(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= zone.w || ty >= zone.h) return true;
  return zone.solid[ty * zone.w + tx] === 1;
}
function canStand(x, y, r) {
  const r2 = r * 0.82;
  const x0 = Math.floor(x - r2), x1 = Math.floor(x + r2), y0 = Math.floor(y - r2), y1 = Math.floor(y + r2);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (!solidTile(tx, ty)) continue;
    const nx = Math.max(tx, Math.min(x, tx + 1)), ny = Math.max(ty, Math.min(y, ty + 1));
    const ddx = x - nx, ddy = y - ny;
    if (ddx * ddx + ddy * ddy < r2 * r2) return false;
  }
  return true;
}
function moveEnt(e, dx, dy) {
  if (dx) {
    const nx = e.fx + dx;
    if (canStand(nx, e.fy, e.r)) e.fx = nx;
    else { const sx = dx * 0.25; if (canStand(e.fx + sx, e.fy, e.r)) e.fx += sx; }
  }
  if (dy) {
    const ny = e.fy + dy;
    if (canStand(e.fx, ny, e.r)) e.fy = ny;
    else { const sy = dy * 0.25; if (canStand(e.fx, e.fy + sy, e.r)) e.fy += sy; }
  }
}

/* ---------- 지역 로드 & 이동 ---------- */
function showZoneBanner() {
  if (typeof uiShowBanner === 'function') uiShowBanner(zone.name, zone.sub, 2.2, '#e8d8b0');
}
function loadZone(zid, fromZid, opts = {}) {
  zone = ZONES[zid];
  S.map = zid;
  // 맵이 넓어져 바닥 오프스크린 캔버스가 커졌으므로(최대 약 4064×2096) 현재 지역 것만 유지하고 다른 지역 바닥 캔버스는 해제한다
  for (const k in ZONES) {
    const oz = ZONES[k];
    if (oz !== zone && oz.groundCanvas) {
      try { oz.groundCanvas.width = 0; oz.groundCanvas.height = 0; } catch (e) { }
      oz.groundCanvas = null;
    }
  }
  OX = zone.h * TILE_W / 2 + 48; OY = 32;
  if (!zone.groundCanvas) {
    // 시작 직후에는 첫 프레임을 먼저 그리고, 큰 바닥 캔버스는 유휴 시간에 만든다
    if (opts.deferGround && typeof scheduleGroundBuild === 'function') scheduleGroundBuild(zone);
    else zone.groundCanvas = buildGroundCanvas(zone);
  }
  OX = zone.h * TILE_W / 2 + 48; OY = 32;
  if (!zone.props) zone.props = buildZoneProps(zone);
  if (!zone.lights) zone.lights = buildLights(zone);
  if (!zone.miniBase) zone.miniBase = buildMinimapBase(zone);
  MON = []; LOOT = []; PROJ = []; TEL = []; FX = []; PARTS = []; FLOATS = [];
  P.target = null; P.moveDest = null; P.path = null; P.pendingInteract = null; P.volley = null; P.stuckT = 0;
  if (AUTO.on) { AUTO.target = null; AUTO.waitLogged = false; AUTO.moving = false; AUTO.manualT = 0; AUTO.stuckT = 0; AUTO.slideT = 0; }
  P.dodgeT = 0; P.atkT = 0; P.attackAnim = null; P.comboT = 0; P.chain = 0; P.pushX = 0; P.pushY = 0;
  let sp = zone.entry || { fx: zone.w / 2, fy: zone.h / 2 };
  if (!opts.entry && fromZid && zone.entryFrom && zone.entryFrom[fromZid]) sp = zone.entryFrom[fromZid];
  if (opts.entry) sp = opts.entry;
  // 저장된 진입 좌표가 (좌표계 변경·맵 확장 등으로) 막힌 곳/맵 밖이면 기본 진입 지점으로 안전하게 보정
  sp = { fx: clamp(numOr(sp.fx, zone.w / 2), 1.5, zone.w - 1.5), fy: clamp(numOr(sp.fy, zone.h / 2), 1.5, zone.h - 1.5) };
  if (!canStand(sp.fx, sp.fy, 0.26)) {
    const fb = zone.entry || { fx: zone.w / 2, fy: zone.h / 2 };
    sp = { fx: clamp(fb.fx, 1.5, zone.w - 1.5), fy: clamp(fb.fy, 1.5, zone.h - 1.5) };
  }
  P.fx = sp.fx; P.fy = sp.fy; P.vx = 0; P.vy = 0; P.moving = false;
  // 몬스터 스폰
  zone.spawnState = [];
  for (const s of (zone.spawns || [])) zone.spawnState.push({ fx: s.fx, fy: s.fy, type: s.type, alive: null, timer: 0 });
  for (const st of zone.spawnState) spawnFromState(st, true);
  zone.bossState = null; zone.bossStates = null;
  if (zone.boss) { zone.bossState = { alive: true, timer: 0 }; const bd = MONSTERS[zone.boss.type] || MONSTERS.boss; spawnMonster(zone.boss.type, zone.boss.fx, zone.boss.fy, scaledMonsterLv(bd.lv, zone.id), {}); }
  // 보스 전용 맵: 일반 몬스터 없이 로스터의 보스들만 각자 리스폰 타이머로 등장
  else if (Array.isArray(zone.bossRoster) && zone.bossRoster.length) {
    zone.bossStates = zone.bossRoster.map((bs) => ({ alive: true, timer: 0, respawn: bs.respawn || 20 }));
    for (let i = 0; i < zone.bossRoster.length; i++) {
      const bs = zone.bossRoster[i];
      const bd = MONSTERS[bs.type] || MONSTERS.boss;
      spawnMonster(bs.type, bs.fx, bs.fy, scaledMonsterLv(bd.lv, zone.id), { bossSlot: i });
    }
  }
  for (const sc of (zone.scarecrows || [])) spawnMonster('scar', sc.fx, sc.fy, 1, {});
  const pp = project(P.fx, P.fy); camWX = pp[0]; camWY = pp[1];
  const zi = ZONE_ORDER.indexOf(zid); if (zi > S.bestZone) S.bestZone = zi;
  P.lastCombatT = gTime;
  saveAll();
  showZoneBanner();
  if (typeof onlineOnZone === 'function') { try { onlineOnZone(zid); } catch (e) { } }
}
function spawnFromState(st, initial) {
  if (!initial && Math.hypot(P.fx - st.fx, P.fy - st.fy) < 4.5) { st.timer = 1.5; return; }
  const d = MONSTERS[st.type];
  const baseLv = d.lvMax ? (d.lv + Math.floor(Math.random() * (d.lvMax - d.lv + 1))) : d.lv;
  const lv = scaledMonsterLv(baseLv, zone ? zone.id : '');
  st.alive = spawnMonster(st.type, st.fx, st.fy, lv, { spawnRec: st });
  st.timer = 0;
}
function spawnMonster(type, fx, fy, lv, opts) {
  const d = MONSTERS[type];
  const ms = monsterStats(type, lv);
  const m = {
    uid: uidSeq++, type, name: ms.name, lv: ms.lv, fx, fy, homeX: fx, homeY: fy, r: d.r,
    hp: ms.hp, maxHp: ms.hp, atk: ms.atk, def: d.boss ? Math.max(6, ms.lv * 0.5) : (d.dummy ? 0 : ms.lv * 0.8), exp: ms.exp, gold: d.gold,
    spd: d.spd, boss: !!d.boss, dummy: !!d.dummy, seed: Math.random(),
    state: 'idle', stateT: 0, cd: 0.6 + Math.random() * 0.8, aggro: false, aimAng: 0, face: 0,
    kx: 0, ky: 0, hitFlash: 0, slowT: 0, stunT: 0, dead: false, deadT: 0, alive: true,
    spawnRec: (opts && opts.spawnRec) || null, bossSlot: (opts && opts.bossSlot != null) ? opts.bossSlot : -1, pat: 0, phase2: false, enraged: false, seq: 0,
    didFollow: false, strafeDir: Math.random() < 0.5 ? 1 : -1, teleRef: null, curDef: null, curKind: null,
    dashX: 0, dashY: 0, dashSpeed: 0, dashT: 0, dashHit: false, dashMult: 1, slamFx: fx, slamFy: fy, lastNoExpLog: -99
  };
  if (d.dummy) { m.hp = 5000; m.maxHp = 5000; }
  MON.push(m);
  return m;
}
function travel(zid, opts = {}) {
  if (travelLock || !ZONES[zid]) return;
  travelLock = true;
  const fadeEl = document.getElementById('fade');
  if (fadeEl) fadeEl.classList.add('on');
  setTimeout(() => {
    const from = opts.from || (zone ? zone.id : null);
    loadZone(zid, from, opts);
    if (opts.respawn) {
      P.hp = Math.round(ST.maxHp * 0.5); P.mp = Math.round(ST.maxMp * 0.5); P.dead = false; P.iframe = 1.6;
      addLog('회색 마을 회복의 샘터에서 깨어났습니다.', '#cfe8ff');
    }
    travelLock = false;
    if (fadeEl) setTimeout(() => fadeEl.classList.remove('on'), 70);
    if (typeof uiOnTravel === 'function') uiOnTravel();
  }, 190);
}

/* ---------- 이동 입력 ---------- */
function screenDirToTile(sx, sy) {
  let tx = sx / TILE_W + sy / TILE_H;
  let ty = -sx / TILE_W + sy / TILE_H;
  const l = Math.hypot(tx, ty);
  if (l < 1e-6) return [0, 0];
  return [tx / l, ty / l];
}
function getMoveVec() {
  let x = 0, y = 0;
  if (joy.active && (joy.dx || joy.dy)) { x = joy.dx; y = joy.dy; }
  else {
    if (keys['KeyA'] || keys['ArrowLeft']) x -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) x += 1;
    if (keys['KeyW'] || keys['ArrowUp']) y -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) y += 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  }
  return { x, y };
}
function moveSpeedNow() {
  let sp = ST.spd;
  if (P.buffs.haste > 0) sp *= 1.32;
  if (P.buffs.moveHaste > 0) sp *= 1.35;
  if (ST.moveSpdPct) sp *= (1 + ST.moveSpdPct);
  const tf = activeTransform();
  if (tf) sp *= tf.moveSpd;
  if (S.satiety <= 0) sp *= 0.9;
  if (P.volley) sp *= 0.85;
  return sp;
}
function bfsPath(sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const w = zone.w, h = zone.h;
  const prev = new Int32Array(w * h).fill(-1);
  const start = sy * w + sx, goal = ty * w + tx;
  if (solidTile(sx, sy) || solidTile(tx, ty)) return null;
  const q = [start]; prev[start] = start; let head = 0;
  while (head < q.length) {
    const cur = q[head++];
    if (cur === goal) break;
    const cx = cur % w, cy = (cur / w) | 0;
    const nb = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
    for (const [nx, ny] of nb) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (prev[ni] !== -1 || zone.solid[ni]) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  if (prev[goal] === -1) return null;
  const out = []; let cur = goal, guard = 0;
  while (cur !== start && guard++ < 2500) {
    const cx = cur % w, cy = (cur / w) | 0;
    out.push({ fx: cx + 0.5, fy: cy + 0.5 });
    cur = prev[cur];
  }
  out.reverse();
  return out;
}
function setMoveDest(fx, fy) {
  let tx = Math.floor(fx), ty = Math.floor(fy);
  if (solidTile(tx, ty)) {
    let found = false;
    for (let rad = 1; rad <= 4 && !found; rad++) {
      for (let j = -rad; j <= rad && !found; j++) for (let i = -rad; i <= rad; i++) {
        const nx = tx + i, ny = ty + j;
        if (!solidTile(nx, ny)) { fx = nx + 0.5; fy = ny + 0.5; found = true; break; }
      }
    }
    if (!found) return;
    tx = Math.floor(fx); ty = Math.floor(fy);
  }
  const path = bfsPath(Math.floor(P.fx), Math.floor(P.fy), tx, ty);
  if (!path) return;
  P.path = path.concat([{ fx, fy }]); P.pathI = 0; P.moveDest = { fx, fy }; P.stuckT = 0;
}
function followPath(dt) {
  if (!P.path || !P.path.length) { P.moveDest = null; return; }
  const wp = P.path[P.pathI];
  if (!wp) { P.moveDest = null; P.path = null; P.moving = false; return; }
  const dx = wp.fx - P.fx, dy = wp.fy - P.fy, d = Math.hypot(dx, dy);
  if (d < 0.13) {
    P.pathI++;
    if (P.pathI >= P.path.length) { P.moveDest = null; P.path = null; P.moving = false; P.vx = 0; P.vy = 0; return; }
    return;
  }
  const sp = moveSpeedNow();
  const ang = Math.atan2(dy, dx);
  P.vx = Math.cos(ang) * sp; P.vy = Math.sin(ang) * sp;
  const px0 = P.fx, py0 = P.fy;
  moveEnt(P, P.vx * dt, P.vy * dt);
  P.moveAngle = ang; P.aimX = Math.cos(ang); P.aimY = Math.sin(ang);
  P.moving = true; P.walkT += dt * (sp / 3.6);
  if (P.buffs.moveHaste > 0 && Math.random() < dt * 22) spawnWindTrail();
  if (Math.hypot(P.fx - px0, P.fy - py0) < sp * dt * 0.25) {
    P.stuckT += dt;
    if (P.stuckT > 0.4) { P.moveDest = null; P.path = null; P.stuckT = 0; P.pendingInteract = null; }
  } else P.stuckT = 0;
  if (P.pendingInteract) {
    updateInteraction();
    if (currentInteract && currentInteract.key === P.pendingInteract) triggerInteract(currentInteract);
  }
}

/* ---------- 상호작용 ---------- */
function updateInteraction() {
  currentInteract = null;
  if (P.dead) return;
  let best = null, bestD = 99;
  for (const p of zone.portals) {
    if (p.hidden) continue;
    const d = Math.hypot(P.fx - p.fx, P.fy - p.fy);
    const rr = p.r + P.r;
    if (d < rr && d < bestD) { best = { key: 'portal:' + p.id, kind: 'portal', label: p.label, target: p.target, fx: p.fx, fy: p.fy, ref: p }; bestD = d; }
  }
  for (const n of zone.npcs) {
    const d = Math.hypot(P.fx - n.fx, P.fy - n.fy);
    if (d < 1.75 && d < bestD) { best = { key: 'npc:' + n.id, kind: 'npc', label: n.label, npc: n, fx: n.fx, fy: n.fy }; bestD = d; }
  }
  currentInteract = best;
}
function triggerInteract(it) {
  if (!it) return;
  P.pendingInteract = null;
  if (it.kind === 'portal') { sfx('scroll'); travel(it.target, { from: zone.id }); }
  else if (it.kind === 'npc') {
    sfx('ui');
    if (it.npc.id === 'merchant') { if (typeof openShop === 'function') openShop(); }
    else if (it.npc.id === 'smith') { if (typeof openSmith === 'function') openSmith(); }
    else if (it.npc.id === 'guard') { if (typeof openGuard === 'function') openGuard(); }
  }
}

/* ---------- 전투: 플레이어 공격 ---------- */
let atkSfxGate = 0;
function nearestMonster(range, prefer = 99) {
  let best = null, bestD = 1e9;
  for (const m of MON) {
    if (m.dead || !m.alive) continue;
    const d = Math.hypot(m.fx - P.fx, m.fy - P.fy) - m.r;
    if (d < range && d < bestD) { best = m; bestD = d; }
  }
  return best;
}
function fireArrow(ang, mult) {
  PROJ.push({
    kind: 'arrow', fx: P.fx + Math.cos(ang) * 0.45, fy: P.fy + Math.sin(ang) * 0.45, z: 22,
    vx: Math.cos(ang) * 11.5, vy: Math.sin(ang) * 11.5, life: 0.85, from: 'player', mult, r: 0.22, hitSet: null
  });
}
function fireBolt(ang, mult) {
  PROJ.push({
    kind: 'bolt', fx: P.fx + Math.cos(ang) * 0.45, fy: P.fy + Math.sin(ang) * 0.45, z: 22,
    vx: Math.cos(ang) * 9.4, vy: Math.sin(ang) * 9.4, life: 0.85, from: 'player', mult, r: 0.25, aoe: 0.6, aoeMult: 0.5, hitSet: null
  });
}
function isMeleeClass(cls) { return cls === 'knight' || cls === 'darkelf' || cls === 'lord' || cls === 'dragoon'; }
function classReach(cls) { return cls === 'knight' ? 2.2 : cls === 'darkelf' ? 2.05 : cls === 'lord' ? 2.25 : cls === 'dragoon' ? 2.85 : 7.8; }
function tryPlayerAttack() {
  if (!running || P.dead || P.dodgeT > 0 || P.atkT > 0) return;
  if (typeof modalIsOpen === 'function' && modalIsOpen()) return;
  const c = CLASSES[S.cls];
  const step = (P.comboT > 0 && P.chain < 2) ? P.chain + 1 : 0;
  P.chain = step;
  P.comboT = step < 2 ? 0.85 : 0;
  const haste = P.buffs.haste > 0 ? 1.35 : 1;
  const tfAtk = activeTransform();
  const trans = tfAtk ? tfAtk.atkSpd : 1;
  const atkHaste = P.buffs.atkHaste > 0 ? 1.35 : 1;
  const optSpd = 1 + (ST.atkSpdPct || 0);
  const atkMul = haste * trans * atkHaste * optSpd;
  P.atkT = c.atkInt / atkMul;
  if (P.buffs.atkHaste > 0) {
    const ca = Math.atan2(P.aimY, P.aimX);
    for (let k = 0; k < 3; k++) {
      const a = ca + (Math.random() - 0.5) * 0.9, sp2 = 1.0 + Math.random() * 1.6;
      PARTS.push({ fx: P.fx + Math.cos(a) * 0.4, fy: P.fy + Math.sin(a) * 0.4, z: 14 + Math.random() * 14, vx: Math.cos(a) * sp2, vy: Math.sin(a) * sp2, vz: 20 + Math.random() * 30, life: 0.16 + Math.random() * 0.14, maxLife: 0.3, color: 'rgba(250,130,230,0.85)', size: 2.5 + Math.random() * 2, grav: 160 });
    }
  }
  let ang = Math.atan2(P.aimY, P.aimX);
  const reach = classReach(S.cls);
  let tgt = null;
  if (P.target && P.target.alive && !P.target.dead && (zone.id && MON.indexOf(P.target) >= 0)) tgt = P.target;
  if (tgt && Math.hypot(tgt.fx - P.fx, tgt.fy - P.fy) - tgt.r > reach) tgt = null;
  if (!tgt) tgt = nearestMonster(reach);
  if (tgt && !tgt.dead) ang = Math.atan2(tgt.fy - P.fy, tgt.fx - P.fx);
  P.aimX = Math.cos(ang); P.aimY = Math.sin(ang);
  P.attackAnim = { type: 'atk', step, t: 0, dur: (S.cls === 'knight' ? 0.26 : S.cls === 'darkelf' ? 0.22 : 0.24) / atkMul };
  P.lastCombatT = gTime;
  audioInit();
  if (S.cls === 'knight' || S.cls === 'lord') {
    const radius = step === 2 ? 1.9 : 1.55, half = step === 2 ? 1.16 : 0.98;
    const mult = [1.0, 1.05, 1.5][step] * (S.cls === 'lord' ? 1.05 : 1);
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: radius, half: 0.9, step, t: 0, dur: 0.22, gold: S.cls === 'lord' });
    if (step === 2) { moveEnt(P, Math.cos(ang) * 0.34, Math.sin(ang) * 0.34); spawnDust(P.fx, P.fy, 5); }
    sfx('slash');
    meleeArc(radius, half, mult, { knock: [2.2, 2.4, 6.5][step], hitstop: [0.045, 0.055, 0.09][step], shake: [2.5, 3, 6.5][step], stun: 0 });
  } else if (S.cls === 'darkelf') {
    const radius = step === 2 ? 1.8 : 1.42, half = step === 2 ? 1.1 : 0.92;
    const mult = [0.85, 0.9, 1.35][step];
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: radius, half: 0.95, step, t: 0, dur: 0.16 });
    if (step === 1) FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang: ang - 0.5, r: radius * 0.9, half: 0.8, step: 0, t: 0, dur: 0.15 });
    if (step === 2) { moveEnt(P, Math.cos(ang) * 0.4, Math.sin(ang) * 0.4); spawnDust(P.fx, P.fy, 5); }
    sfx('slash');
    meleeArc(radius, half, mult, { knock: [1.6, 1.8, 4.5][step], hitstop: [0.035, 0.045, 0.075][step], shake: [2, 2.5, 5][step], stun: 0 });
  } else if (S.cls === 'dragoon') {
    const radius = 2.78, half = 0.52;
    const mult = [1.1, 1.15, 1.65][step];
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: radius, half: 0.42, step, t: 0, dur: 0.2, gold: true });
    if (step === 2) { moveEnt(P, Math.cos(ang) * 0.28, Math.sin(ang) * 0.28); spawnDust(P.fx, P.fy, 4); }
    sfx('slash');
    meleeArc(radius, half, mult, { knock: [2.4, 2.6, 6.8][step], hitstop: [0.045, 0.055, 0.09][step], shake: [2.5, 3, 6.5][step], stun: 0 });
  } else if (S.cls === 'elf') {
    if (step === 2) { fireArrow(ang - 0.075, 0.85); fireArrow(ang + 0.075, 0.85); }
    else fireArrow(ang, step === 1 ? 1.05 : 1.0);
    sfx('bow');
  } else {
    fireBolt(ang, 1.08);
    sfx('magic');
  }
}
function meleeArc(radius, half, mult, opts) {
  const ang = Math.atan2(P.aimY, P.aimX);
  let hits = 0, maxDmg = 0, anyCrit = false;
  for (const m of MON) {
    if (m.dead || !m.alive) continue;
    const dx = m.fx - P.fx, dy = m.fy - P.fy, d = Math.hypot(dx, dy);
    if (d > radius + m.r) continue;
    if (d > 0.3) {
      const da = angDiff(Math.atan2(dy, dx), ang);
      if (Math.abs(da) > half + m.r / Math.max(d, 0.7)) continue;
    }
    const res = hitMonster(m, mult, Object.assign({ ang: Math.atan2(dy, dx), dist: d }, opts, { quiet: hits > 0 }));
    if (res && res.dmg > maxDmg) maxDmg = res.dmg;
    if (res && res.crit) anyCrit = true;
    hits++;
  }
  if (hits > 0) {
    hitstop = Math.max(hitstop, opts.hitstop || 0.04);
    shake = Math.max(shake, opts.shake || 2.5);
    vib(anyCrit ? [14, 20, 20] : 10);
  }
  return hits;
}
function rollDamage(m, mult, forceCrit) {
  const crit = !!forceCrit || Math.random() < ST.crit;
  let base = ST.atk * mult * (crit ? ST.critMult : 1);
  if (ST.monsterDmgPct) base *= (1 + ST.monsterDmgPct);
  const dmg = Math.max(1, Math.round((base - (m.def || 0)) * (0.92 + Math.random() * 0.16)));
  return { dmg, crit };
}
function hitMonster(m, mult, opts = {}) {
  if (m.dead || !m.alive) return null;
  const r = rollDamage(m, mult, opts.crit);
  applyDamageToMonster(m, r.dmg, r.crit, opts);
  return r;
}
function applyDamageToMonster(m, dmg, crit, opts = {}) {
  m.hp -= dmg; m.hitFlash = 0.14; m.aggro = true; P.lastCombatT = gTime;
  // 무기·방어구 랜덤옵션(HP·MP 흡수)과 용기사 특성 흡혈
  const drain = (ST.hpDrainPct || 0) + (ST.lifeStealPct || 0);
  if (drain > 0 && dmg > 0 && P.hp > 0 && P.hp < ST.maxHp) {
    const bh = P.hp; P.hp = Math.min(ST.maxHp, P.hp + dmg * drain);
    if (Math.round(P.hp - bh) >= 1 && !opts.quiet) addFloat(P.fx, P.fy, 1.7, '+' + Math.round(P.hp - bh), '#8fe08a', 13);
  }
  if ((ST.mpDrainPct || 0) > 0 && dmg > 0 && P.mp < ST.maxMp) P.mp = Math.min(ST.maxMp, P.mp + dmg * ST.mpDrainPct);
  if (opts.ang != null && opts.knock) { m.kx += Math.cos(opts.ang) * opts.knock; m.ky += Math.sin(opts.ang) * opts.knock; }
  if (opts.stun) { m.stunT = Math.max(m.stunT, opts.stun); cancelWindup(m); }
  addFloat(m.fx, m.fy, 1.25, String(dmg), crit ? '#ffd24a' : '#fff0d0', crit ? 21 : 14, crit);
  spawnSparks(m.fx, m.fy, crit ? 10 : 6, '#ffe0a0');
  if (crit) FX.push({ type: 'flash', fx: m.fx, fy: m.fy, z: 22, r: 0.9, color: 'rgba(255,210,120,0.5)', t: 0, dur: 0.16 });
  if (!opts.quiet) sfx(crit ? 'crit' : 'hit');
  if (m.dummy) {
    // 훈련장 허수아비는 레벨 제한 없이 언제든 경험치를 준다.
    gainExp(S.level <= 3 ? ([0, 7, 6, 5][S.level] || 4) : 4, true);
    return;
  }
  if (m.boss && !m.phase2 && m.hp <= m.maxHp * 0.5 && m.hp > 0) bossEnrage(m);
  if (m.boss && m.hp > 0 && typeof onlineRaidHit === 'function') { try { onlineRaidHit(dmg); } catch (e) { } }
  if (m.hp <= 0) killMonster(m, opts);
}
function killMonster(m, opts = {}) {
  if (m.dead) return;
  m.dead = true; m.deadT = 0.5; m.aggro = false; cancelWindup(m);
  S.kills = (S.kills || 0) + 1;
  S.alignment = Math.min(30000, (S.alignment || 0) + (m.boss ? 5 : 1));
  if (P.target === m) P.target = null;
  const expGain = m.exp;
  addLog(`${m.name}${josa(m.name, '을', '를')} 처치했습니다. (+${expGain} 경험치)`, '#e8dcc0');
  spawnDrops(m);
  spawnSoulBurst(m);
  gainExp(expGain, false);
  sfx(m.boss ? 'boss_die' : 'kill');
  vib(m.boss ? [40, 40, 90] : 14);
  if (m.boss) {
    S.bossKills = (S.bossKills || 0) + 1;
    shake = Math.max(shake, 12); goldFlash = Math.max(goldFlash, 0.5);
    FX.push({ type: 'burst', fx: m.fx, fy: m.fy, z: 24, r: 3.4, t: 0, dur: 0.6, color: 'rgba(255,120,50,0.6)' });
    FX.push({ type: 'ring', fx: m.fx, fy: m.fy, r: 3.4, t: 0, dur: 0.6, color: 'rgba(255,200,120,0.9)', lw: 4 });
    if (m.bossSlot >= 0 && zone.bossStates && zone.bossStates[m.bossSlot]) {
      const bst = zone.bossStates[m.bossSlot];
      bst.alive = false; bst.timer = bst.respawn || 20;
    } else if (zone.bossState) { zone.bossState.alive = false; zone.bossState.timer = 75; }
    const bmeta = MONSTERS[m.type] || {};
    if (typeof uiShowBanner === 'function') uiShowBanner(`${m.name} 처치!`, bmeta.bossKillSub || '검은 성터의 어둠이 걷힙니다', 2.8, '#ffd27a');
    addLog(`${m.name}${josa(m.name, '을', '를')} 처치했습니다! 전리품이 쏟아집니다!`, '#ffd27a');
    if (typeof onlineSystem === 'function') { try { onlineSystem('boss_kill', { boss: m.name }); } catch (e) { } }
    if (typeof onlineSyncProfile === 'function') { try { onlineSyncProfile(); } catch (e) { } }
  }
  saveAllSoon();
}

/* ---------- 스킬 ---------- */
function useSkill(i) {
  if (!running || P.dead || (typeof modalIsOpen === 'function' && modalIsOpen())) return;
  if (P.dodgeT > 0) return;
  const infos = CLASSES[S.cls].skillInfo;
  const info = infos[i];
  if (!info) return;
  const btn = document.getElementById('btnSkill' + i);
  if (P.skillCd[i] > 0) { if (btn) { btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); } return; }
  const tfSk = activeTransform();
  const mpCost = Math.round(info.mp * ((tfSk && tfSk.skillCost) ? tfSk.skillCost : 1));
  if (P.mp < mpCost) {
    addFloat(P.fx, P.fy, 1.6, '마나 부족', '#8fb4ff', 13);
    sfx('deny');
    if (btn) { btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake'); }
    return;
  }
  audioInit();
  const ang0 = Math.atan2(P.aimY, P.aimX);
  let tgt = P.target && P.target.alive && !P.target.dead ? P.target : nearestMonster(isMeleeClass(S.cls) ? 2.6 : 8.4);
  const ang = tgt ? Math.atan2(tgt.fy - P.fy, tgt.fx - P.fx) : ang0;
  P.aimX = Math.cos(ang); P.aimY = Math.sin(ang);
  P.lastCombatT = gTime;
  if (S.cls === 'knight' && i === 0) { // 방패 치기
    P.mp -= mpCost; P.skillCd[0] = info.cd;
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: 1.9, half: 1.0, step: 2, t: 0, dur: 0.26, gold: true });
    FX.push({ type: 'ring', fx: P.fx + Math.cos(ang) * 0.9, fy: P.fy + Math.sin(ang) * 0.9, r: 1.3, t: 0, dur: 0.3, color: 'rgba(255,215,130,0.9)', lw: 3 });
    moveEnt(P, Math.cos(ang) * 0.25, Math.sin(ang) * 0.25);
    meleeArc(1.95, 1.05, 1.3, { knock: 7.5, stun: 1.35, hitstop: 0.09, shake: 8 });
    sfx('boom'); vib([20, 20, 30]);
    addLog('방패 치기! 적을 밀쳐내고 기절시킵니다.', '#ffe0a0');
  } else if (S.cls === 'knight' && i === 1) { // 회전 베기
    P.mp -= mpCost; P.skillCd[1] = info.cd;
    P.attackAnim = { type: 'atk', step: 2, t: 0, dur: 0.34 };
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 2.0, t: 0, dur: 0.34, color: 'rgba(255,225,160,0.95)', fill: 'rgba(255,200,120,0.14)', lw: 5 });
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: 2.05, half: 1.25, step: 2, t: 0, dur: 0.3 });
    // 전방위 타격
    for (const m of MON) {
      if (m.dead || !m.alive) continue;
      const d = Math.hypot(m.fx - P.fx, m.fy - P.fy);
      if (d <= 2.1 + m.r) hitMonster(m, 1.9, { ang: Math.atan2(m.fy - P.fy, m.fx - P.fx), knock: 4.5, hitstop: 0, shake: 0, quiet: true });
    }
    hitstop = Math.max(hitstop, 0.1); shake = Math.max(shake, 9); sfx('slash'); sfx('boom'); vib([15, 25, 35]);
    addLog('회전 베기!', '#ffe0a0');
  } else if (S.cls === 'elf' && i === 0) { // 뒤로 점프 사격
    P.mp -= mpCost; P.skillCd[0] = info.cd;
    P.dodgeT = 0.27; P.dodgeMax = 0.27; P.dodgeDX = -Math.cos(ang); P.dodgeDY = -Math.sin(ang); P.dodgeSpeed = 11.5;
    P.iframe = Math.max(P.iframe, 0.42);
    fireArrow(ang, 1.7);
    FX.push({ type: 'flash', fx: P.fx, fy: P.fy, z: 18, r: 1.0, color: 'rgba(200,230,180,0.45)', t: 0, dur: 0.2 });
    spawnDust(P.fx, P.fy, 7);
    sfx('dodge'); sfx('bow'); vib(12);
    addLog('뒤로 점프 사격!', '#d8f0c0');
  } else if (S.cls === 'elf' && i === 1) { // 연사
    P.mp -= mpCost; P.skillCd[1] = info.cd;
    P.volley = { t: 1.15, acc: 0 };
    addLog('연사! 화살을 퍼붓습니다!', '#d8f0c0');
    sfx('warhorn'); vib(12);
  } else if (S.cls === 'mage' && i === 0) { // 화염구
    P.mp -= mpCost; P.skillCd[0] = info.cd;
    PROJ.push({
      kind: 'fireball', fx: P.fx + Math.cos(ang) * 0.5, fy: P.fy + Math.sin(ang) * 0.5, z: 24,
      vx: Math.cos(ang) * 7.8, vy: Math.sin(ang) * 7.8, life: 0.95, from: 'player', mult: 1.7, r: 0.32, aoe: 1.55, aoeMult: 1.7, hitSet: null
    });
    FX.push({ type: 'flash', fx: P.fx, fy: P.fy, z: 26, r: 0.9, color: 'rgba(255,170,80,0.55)', t: 0, dur: 0.16 });
    sfx('fire'); vib(10);
  } else if (S.cls === 'mage' && i === 1) { // 서리 파동
    P.mp -= mpCost; P.skillCd[1] = info.cd;
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 2.25, t: 0, dur: 0.42, color: 'rgba(160,225,255,0.95)', fill: 'rgba(130,205,240,0.16)', lw: 5 });
    FX.push({ type: 'flash', fx: P.fx, fy: P.fy, z: 18, r: 1.4, color: 'rgba(170,225,255,0.4)', t: 0, dur: 0.28 });
    let hitAny = false;
    for (const m of MON) {
      if (m.dead || !m.alive) continue;
      const d = Math.hypot(m.fx - P.fx, m.fy - P.fy);
      if (d <= 2.3 + m.r) { hitMonster(m, 1.1, { ang: Math.atan2(m.fy - P.fy, m.fx - P.fx), knock: 1.5, slow: 3.5, quiet: hitAny }); m.slowT = Math.max(m.slowT, 3.5); hitAny = true; }
    }
    if (hitAny) { hitstop = Math.max(hitstop, 0.05); shake = Math.max(shake, 4); }
    sfx('frost'); vib(12);
    addLog('서리 파동! 주변 적을 얼립니다.', '#bfe6ff');
  } else if (S.cls === 'mage' && i === 2) { // 치유 주문
    P.mp -= mpCost; P.skillCd[2] = info.cd;
    const heal = Math.round(ST.maxHp * 0.3);
    const before = P.hp; P.hp = Math.min(ST.maxHp, P.hp + heal);
    const got = Math.round(P.hp - before);
    addFloat(P.fx, P.fy, 1.5, '+' + got, '#8fe08a', 17);
    for (let k = 0; k < 10; k++) spawnHealSpark();
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.2, t: 0, dur: 0.5, color: 'rgba(150,235,150,0.9)', lw: 3 });
    sfx('heal'); vib(10);
    addLog('치유 주문을 외웠습니다. HP를 회복했습니다.', '#a8e8a0');
  } else if (S.cls === 'darkelf' && i === 0) { // 그림자 연격
    P.mp -= mpCost; P.skillCd[0] = info.cd;
    moveEnt(P, Math.cos(ang) * 0.6, Math.sin(ang) * 0.6);
    for (let k = 0; k < 3; k++) {
      FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang: ang + (k - 1) * 0.42, r: 2.05 - k * 0.08, half: 0.9, step: k, t: 0, dur: 0.16 });
    }
    meleeArc(2.12, 1.02, 2.55, { knock: 2.5, hitstop: 0.06, shake: 4.5, stun: 0.15 });
    spawnDust(P.fx, P.fy, 6); sfx('slash'); sfx('dodge'); vib([10, 20, 20]);
    addLog('그림자 연격! 빠른 3연속 베기!', '#e8b8ff');
  } else if (S.cls === 'darkelf' && i === 1) { // 맹독 암습
    P.mp -= mpCost; P.skillCd[1] = info.cd;
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: 2.0, half: 0.95, step: 2, t: 0, dur: 0.24 });
    FX.push({ type: 'flash', fx: P.fx + Math.cos(ang) * 0.8, fy: P.fy + Math.sin(ang) * 0.8, z: 20, r: 1.0, color: 'rgba(190,120,255,0.5)', t: 0, dur: 0.22 });
    meleeArc(2.05, 0.95, 2.4, { crit: true, stun: 0.9, knock: 6.5, hitstop: 0.09, shake: 7.5 });
    sfx('crit'); vib([15, 25, 35]);
    addLog('맹독 암습! 치명타로 적을 꿰뚫습니다.', '#e8b8ff');
  } else if (S.cls === 'lord' && i === 0) { // 지휘의 함성
    P.mp -= mpCost; P.skillCd[0] = info.cd;
    P.buffs.command = 30; recalc(); clampVitals();
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 2.2, t: 0, dur: 0.5, color: 'rgba(255,220,120,0.95)', fill: 'rgba(255,200,90,0.14)', lw: 5 });
    FX.push({ type: 'burst', fx: P.fx, fy: P.fy, z: 20, r: 1.8, t: 0, dur: 0.45, color: 'rgba(255,220,120,0.6)' });
    addFloat(P.fx, P.fy, 2.0, '지휘의 함성!', '#ffe08a', 17, true);
    sfx('warhorn'); sfx('buff'); vib([15, 30, 25]);
    addLog('지휘의 함성! 30초간 공격력 +15%, 경험치·골드 획득 +20%.', '#ffe08a');
  } else if (S.cls === 'lord' && i === 1) { // 정의의 일격
    P.mp -= mpCost; P.skillCd[1] = info.cd;
    P.attackAnim = { type: 'atk', step: 2, t: 0, dur: 0.32 };
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.95, t: 0, dur: 0.32, color: 'rgba(255,225,160,0.95)', fill: 'rgba(255,200,120,0.14)', lw: 5 });
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: 2.05, half: 1.2, step: 2, t: 0, dur: 0.28, gold: true });
    meleeArc(2.1, 1.22, 1.8, { knock: 5.0, hitstop: 0.08, shake: 7 });
    sfx('slash'); sfx('boom'); vib([15, 25, 35]);
    addLog('정의의 일격!', '#ffe0a0');
  } else if (S.cls === 'dragoon' && i === 0) { // 용의 일격
    P.mp -= mpCost; P.skillCd[0] = info.cd;
    FX.push({ type: 'slash', fx: P.fx, fy: P.fy, ang, r: 2.95, half: 0.5, step: 2, t: 0, dur: 0.22, gold: true });
    let total = 0;
    for (const m of MON) {
      if (m.dead || !m.alive) continue;
      const dx = m.fx - P.fx, dy = m.fy - P.fy, dist = Math.hypot(dx, dy);
      if (dist > 2.95 + m.r) continue;
      if (dist > 0.4) { const da = angDiff(Math.atan2(dy, dx), ang); if (Math.abs(da) > 0.55 + m.r / Math.max(dist, 0.7)) continue; }
      const r = hitMonster(m, 1.7, { ang: Math.atan2(dy, dx), knock: 3.5, hitstop: 0, shake: 0, quiet: total > 0 });
      if (r) total += r.dmg;
    }
    if (total > 0) { const got = dragonHeal(total, 0.2); hitstop = Math.max(hitstop, 0.05); shake = Math.max(shake, 5); }
    sfx('slash'); vib([12, 20, 25]);
    addLog('용의 일격! 긴 창으로 꿰뚫고 체력을 흡수합니다.', '#ffb890');
  } else if (S.cls === 'dragoon' && i === 1) { // 용혈 폭발
    P.mp -= mpCost; P.skillCd[1] = info.cd;
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 2.35, t: 0, dur: 0.38, color: 'rgba(255,120,80,0.95)', fill: 'rgba(230,90,60,0.16)', lw: 5 });
    let total = 0;
    for (const m of MON) {
      if (m.dead || !m.alive) continue;
      const d = Math.hypot(m.fx - P.fx, m.fy - P.fy);
      if (d > 2.35 + m.r) continue;
      const r = hitMonster(m, 1.9, { ang: Math.atan2(m.fy - P.fy, m.fx - P.fx), knock: 4.5, hitstop: 0, shake: 0, quiet: total > 0 });
      if (r) total += r.dmg;
    }
    if (total > 0) { dragonHeal(total, 0.2); hitstop = Math.max(hitstop, 0.08); shake = Math.max(shake, 8); }
    sfx('boom'); sfx('fire'); vib([18, 30, 40]);
    addLog('용혈 폭발! 주변을 휩쓸고 체력을 흡수합니다.', '#ffb890');
  }
  saveAllSoon();
}

/* ---------- 회피 ---------- */
function dragonHeal(dmg, pct) {
  if (!(dmg > 0) || !(pct > 0)) return 0;
  const before = P.hp; P.hp = Math.min(ST.maxHp, P.hp + dmg * pct);
  const got = Math.round(P.hp - before);
  if (got >= 1) { addFloat(P.fx, P.fy, 1.7, '+' + got, '#8fe08a', 15); for (let k = 0; k < 4; k++) spawnHealSpark(); }
  return got;
}
function doDodge() {
  if (!running || P.dead || P.dodgeCd > 0 || P.dodgeT > 0 || P.stamina < 25) return;
  if (typeof modalIsOpen === 'function' && modalIsOpen()) return;
  let dir = null;
  const mv = getMoveVec(); const mag = Math.hypot(mv.x, mv.y);
  if (mag > 0.15) dir = screenDirToTile(mv.x / mag, mv.y / mag);
  else dir = [Math.cos(P.moveAngle), Math.sin(P.moveAngle)];
  P.dodgeT = 0.28; P.dodgeMax = 0.28; P.dodgeDX = dir[0]; P.dodgeDY = dir[1]; P.dodgeSpeed = 9.8;
  P.iframe = 0.38; P.stamina -= 25; P.staminaDelay = 0.55; P.dodgeCd = 0.42;
  spawnDust(P.fx, P.fy, 6);
  audioInit(); sfx('dodge'); vib(8);
}

/* ---------- 자동 사냥 (AUTO 토글) ---------- */
const AUTO = {
  on: false, target: null, waitLogged: false, manualT: 0, skillT: 0,
  moving: false, moveAng: 0, stuckT: 0, slideT: 0, slideAng: 0
};
function autoActive() {
  return AUTO.on && running && !P.dead && AUTO.manualT <= 0 && !(typeof modalIsOpen === 'function' && modalIsOpen());
}
function autoManualOverride(sec) {
  if (AUTO.on) AUTO.manualT = Math.max(AUTO.manualT, sec);
}
function setAuto(on, opts) {
  opts = opts || {};
  on = !!on;
  if (AUTO.on === on) { if (typeof uiUpdateAutoButton === 'function') uiUpdateAutoButton(true); return; }
  const prevTgt = AUTO.target;
  AUTO.on = on;
  AUTO.moving = false; AUTO.target = null; AUTO.stuckT = 0; AUTO.slideT = 0; AUTO.manualT = 0;
  AUTO.skillT = on ? 0.35 : 0;
  if (on) {
    AUTO.waitLogged = false;
    addLog('자동 사냥 시작', '#ffe0a0');
    if (zone && zone.safe) {
      AUTO.waitLogged = true;
      addLog('마을에서는 대기 중 (사냥터에서 자동으로 사냥합니다)', '#e8d8a8');
    }
    sfx('buff');
  } else {
    if (prevTgt && P.target === prevTgt) P.target = null;
    addLog(opts.reason === 'death' ? '자동 사냥 종료 (쓰러짐)' : '자동 사냥 종료', '#d8b890');
    sfx('ui');
  }
  if (typeof uiUpdateAutoButton === 'function') uiUpdateAutoButton(true);
  if (typeof saveAutoState === 'function') { try { saveAutoState(true); } catch (e) { } }
}
function toggleAuto() {
  if (!running || P.dead) return;
  if (typeof modalIsOpen === 'function' && modalIsOpen()) return;
  audioInit();
  setAuto(!AUTO.on);
}
function autoFindTarget() {
  let best = null, bestD = 1e9;
  for (const m of MON) {
    if (!m.alive || m.dead || m.dummy) continue;
    const d = Math.hypot(m.fx - P.fx, m.fy - P.fy) - m.r;
    if (d < bestD) { best = m; bestD = d; }
  }
  return best;
}
function autoSkillCost(i) {
  const info = CLASSES[S.cls] && CLASSES[S.cls].skillInfo[i];
  if (!info) return 9999;
  const tf = activeTransform();
  return Math.round(info.mp * ((tf && tf.skillCost) ? tf.skillCost : 1));
}
function autoTrySkill(tgt, gap) {
  const info = CLASSES[S.cls].skillInfo || [];
  const mpPct = ST.maxMp ? P.mp / ST.maxMp : 0;
  const ready = (i) => info[i] && P.skillCd[i] <= 0 && P.mp >= autoSkillCost(i);
  if (S.cls === 'knight') {
    if (mpPct < 0.25) return;
    if (gap <= 2.0 && ready(1)) { useSkill(1); AUTO.skillT = 1.0; return; }
    if (gap <= 1.9 && ready(0)) { useSkill(0); AUTO.skillT = 0.85; return; }
  } else if (S.cls === 'elf') {
    if (mpPct < 0.25) return;
    if (gap <= 8.2 && ready(1)) { useSkill(1); AUTO.skillT = 1.2; return; }
    if (gap <= 6.5 && ready(0) && P.hp > ST.maxHp * 0.45) { useSkill(0); AUTO.skillT = 0.9; return; }
  } else if (S.cls === 'darkelf') {
    if (mpPct < 0.25) return;
    if (gap <= 2.0 && ready(1)) { useSkill(1); AUTO.skillT = 0.85; return; }
    if (gap <= 1.9 && ready(0)) { useSkill(0); AUTO.skillT = 0.9; return; }
  } else if (S.cls === 'lord') {
    if (!(P.buffs.command > 0) && ready(0)) { useSkill(0); AUTO.skillT = 0.7; return; }
    if (mpPct < 0.25) return;
    if (gap <= 2.0 && ready(1)) { useSkill(1); AUTO.skillT = 1.0; return; }
  } else if (S.cls === 'dragoon') {
    if (mpPct < 0.25) return;
    if (P.hp < ST.maxHp * 0.6 && gap <= 3.0 && ready(0)) { useSkill(0); AUTO.skillT = 0.9; return; }
    if (gap <= 2.2 && ready(1)) { useSkill(1); AUTO.skillT = 1.0; return; }
    if (gap <= 2.6 && ready(0)) { useSkill(0); AUTO.skillT = 0.9; return; }
  } else if (S.cls === 'mage') {
    if (P.hp < ST.maxHp * 0.6 && ready(2)) { useSkill(2); AUTO.skillT = 0.8; return; }
    if (mpPct < 0.25) return;
    if (gap <= 2.2 && ready(1)) { useSkill(1); AUTO.skillT = 1.0; return; }
    if (gap <= 8.2 && ready(0)) { useSkill(0); AUTO.skillT = 0.9; return; }
  }
  AUTO.skillT = 0.25;
}
function autoUsePotions() {
  if (P.dead || P.potionCd > 0) return;
  const hpPct = ST.maxHp ? P.hp / ST.maxHp : 1;
  const mpPct = ST.maxMp ? P.mp / ST.maxMp : 1;
  if (hpPct < 0.55) {
    const hasRed = (S.potions.red || 0) > 0, hasOrg = (S.potions.orange || 0) > 0;
    if (hasOrg && (hpPct < 0.34 || !hasRed)) { usePotion('orange'); return; }
    if (hasRed) { usePotion('red'); return; }
    if (hasOrg) { usePotion('orange'); return; }
  }
  if (mpPct < 0.25 && (S.potions.blue || 0) > 0) usePotion('blue');
}
function updateAuto(dt) {
  if (!AUTO.on) { AUTO.moving = false; return; }
  if (AUTO.manualT > 0) AUTO.manualT = Math.max(0, AUTO.manualT - dt);
  if (AUTO.slideT > 0) AUTO.slideT -= dt;
  if (AUTO.skillT > 0) AUTO.skillT -= dt;
  if (P.dead) { AUTO.moving = false; return; }
  const inTown = !!(zone && zone.safe);
  if (!inTown) autoUsePotions();
  if (!autoActive()) { AUTO.moving = false; return; }
  if (inTown) {
    AUTO.moving = false; AUTO.target = null;
    if (!AUTO.waitLogged) {
      AUTO.waitLogged = true;
      addLog('마을에서는 대기 중 (사냥터에서 자동으로 사냥합니다)', '#e8d8a8');
    }
    return;
  }
  let tgt = AUTO.target;
  if (!tgt || tgt.dead || !tgt.alive || MON.indexOf(tgt) < 0) tgt = null;
  if (!tgt) { tgt = autoFindTarget(); AUTO.target = tgt; }
  if (!tgt) { AUTO.moving = false; if (P.target && !P.target.alive) P.target = null; return; }
  P.target = tgt;
  const dx = tgt.fx - P.fx, dy = tgt.fy - P.fy;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const gap = dist - tgt.r;
  const melee = isMeleeClass(S.cls);
  const reach = classReach(S.cls);
  const stopGap = melee ? (S.cls === 'dragoon' ? 1.95 : 1.22) : 5.4;
  const attackGap = melee ? (S.cls === 'dragoon' ? 2.3 : 1.45) : reach - 0.35;
  if (AUTO.skillT <= 0) autoTrySkill(tgt, gap);
  if (gap <= attackGap && P.atkT <= 0 && P.dodgeT <= 0) {
    AUTO.moving = false;
    P.aimX = dx / dist; P.aimY = dy / dist;
    tryPlayerAttack();
  }
  if (gap > stopGap && P.dodgeT <= 0) {
    if (P.moveDest || P.path) { P.moveDest = null; P.path = null; }
    AUTO.moving = true;
    AUTO.moveAng = Math.atan2(dy, dx);
  } else if (gap <= stopGap) {
    AUTO.moving = false;
    if (P.moveDest || P.path) { P.moveDest = null; P.path = null; }
    P.aimX = dx / dist; P.aimY = dy / dist;
  }
}

/* ---------- 오프라인 자동 사냥 정산 ---------- */
/* AUTO ON + 사냥터(마을 제외) 상태에서 마지막 활동 시각을 저장해 두고, 앱을 다시 열었을 때
   30초 이상 지났으면 최대 24시간까지 자동 사냥 결과를 정산한다. (30초 미만·시계 역행은 무시) */
const OFFLINE_MIN_SEC = 30;
const OFFLINE_MAX_SEC = 24 * 3600;
/* 부팅 직후 첫 프레임 전에 loadZone()의 saveAll이 offline_zone/offline_ts를 덮어쓰지 않도록 잠시 잠근다 */
let offlinePendingGuard = false;
function saveAutoState(forceTs) {
  if (!S.cls || typeof AUTO === 'undefined') return;
  if (offlinePendingGuard && !forceTs) { lsSet(KEYS.autoOn, AUTO.on ? '1' : '0'); return; }
  const inHunt = !!(typeof zone !== 'undefined' && zone && !zone.safe && zone.id && zone.id !== 'town');
  const active = !!(AUTO.on && running && !P.dead && inHunt);
  lsSet(KEYS.autoOn, AUTO.on ? '1' : '0');
  lsSet(KEYS.offlineZone, active ? zone.id : '');
  if (active) {
    const hidden = (typeof document !== 'undefined' && document.visibilityState === 'hidden');
    if (forceTs || !hidden) lsSet(KEYS.offlineTs, Date.now());
  }
  if (typeof syncActiveSlotMeta === 'function') { try { syncActiveSlotMeta(); } catch (e) { } }
}
function offlineReadPending() {
  return {
    autoOn: lsGet(KEYS.autoOn) === '1',
    zoneId: lsGet(KEYS.offlineZone) || '',
    ts: numOr(lsGet(KEYS.offlineTs), 0)
  };
}
function offlineFormatDuration(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h > 0) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
  if (m > 0) return (m < 10 && s > 0) ? `${m}분 ${s}초` : `${m}분`;
  return `${s}초`;
}
function offlineZoneProfile(zid) {
  const z = ZONES[zid];
  if (!z || !Array.isArray(z.spawns)) return null;
  const byType = {}; let total = 0;
  for (const s of z.spawns) {
    const d = MONSTERS[s.type];
    if (!d || d.boss || d.dummy) continue;
    if (!byType[s.type]) byType[s.type] = { type: s.type, d, n: 0 };
    byType[s.type].n++; total++;
  }
  if (!total) return null;
  const list = []; let avgExp = 0, avgHp = 0, gmin = 0, gmax = 0;
  for (const k in byType) {
    const t = byType[k], d = t.d, w = t.n / total;
    const scLo = scaledMonsterLv(d.lv, zid);
    const scHi = d.lvMax ? scaledMonsterLv(d.lvMax, zid) : scLo;
    const dl = Math.max(0, (scLo + scHi) / 2 - d.lv);
    t.w = w; t.avgExp = d.exp * (1 + 0.15 * dl); t.avgHp = d.hp * (1 + 0.22 * dl);
    avgExp += t.avgExp * w; avgHp += t.avgHp * w;
    const gmul = 1 + 0.12 * dl;
    gmin += d.gold[0] * gmul * w; gmax += d.gold[1] * gmul * w;
    list.push(t);
  }
  return { id: zid, name: z.name, list, total, avgExp, avgHp, avgGold: (gmin + gmax) / 2 };
}
function offlineKillsPerSec(prof) {
  if (!prof || !(prof.avgHp > 0)) return 0;
  const atk = Math.max(1, ST.atk || 1);
  const clsRate = S.cls === 'mage' ? 1.12 : S.cls === 'elf' ? 1.05 : S.cls === 'darkelf' ? 1.10 : S.cls === 'dragoon' ? 1.08 : 1.0;
  const crit = Math.min(0.75, ST.crit || 0);
  const critMult = ST.critMult || 1.75;
  // 평타(연타·치명타) + 직업 스킬 + 랜덤옵션/인형의 공속·추가피해를 합친 추정 초당 피해량
  const dps = atk * 2.5 * clsRate * (1 + crit * (critMult - 1)) * (1 + (ST.atkSpdPct || 0)) * (1 + (ST.monsterDmgPct || 0));
  // 이동·탐색·리스폰 대기 시간을 더해 처치 1마리당 시간 산정 (최소 1.6초)
  const secPerKill = Math.max(1.6, prof.avgHp / dps + 1.35);
  return 1 / secPerKill;
}
/* ---------- 오프라인 정산용 확률표 (spawnDrops() 비보스 분기와 동일) ---------- */
/* 오프라인 정산에서는 저등급(일반·고급·희귀) 장비를 아이템 객체로 만들지 않고 정확한 판매 골드로 합산하며,
   상위 등급(신화·전설·영웅)만 최대 OFFLINE_KEEP_MAX개까지 실제 아이템으로 가방에 담는다. */
const OFFLINE_KEEP_MAX = 100;
const OFFLINE_COMMON_DROPS = [
  ['potion', 'red', 0.10], ['potion', 'orange', 0.04], ['potion', 'blue', 0.06], ['potion', 'haste', 0.03],
  ['potion', 'move_haste', 0.02], ['potion', 'atk_haste', 0.02], ['potion', 'meat', 0.11],
  ['scroll', 'weapon', 0.05], ['scroll', 'armor', 0.05], ['scroll', 'teleport', 0.03], ['scroll', 'return', 0.03], ['scroll', 'transform', 0.012]
];
/* 일반 장비 10% × rollEquip(null,null) 등급 분포(희귀 6% · 고급 28% · 일반 66%) */
const OFFLINE_BASE_EQUIP = [['normal', 0.066], ['advanced', 0.028], ['rare', 0.006]];
/* 지역별 추가 드롭: (지역 분기 확률) × (분기 안 확률)로 합친 실효 확률 */
const OFFLINE_ZONE_EXTRA = {
  meadow: { equip: [['normal', 0.05]] },
  dungeon1: { equip: [['advanced', 0.07]] },
  dungeon2: { equip: [['rare', 0.0225], ['advanced', 0.0675]] },
  wasteland: { equip: [['rare', 0.0135], ['advanced', 0.0765]] },
  frostfield: {
    potion: [['blue', 0.012], ['haste', 0.005], ['move_haste', 0.0025], ['atk_haste', 0.0025]],
    equip: [['rare', 0.0035], ['advanced', 0.0065]]
  },
  lavacave: { equip: [['rare', 0.035], ['advanced', 0.065]] },
  abyss: { equip: [['rare', 0.066], ['advanced', 0.054]] }
};
/* 이항분포 표본: n번 시행·확률 p. 기댓값이 충분히 크면 정규근사, 작으면 직접 시행 (수백~수만 번 루프 대체) */
function binomSample(n, p) {
  if (!(n > 0) || !(p > 0)) return 0;
  if (p >= 1) return n;
  const mean = n * p, sd = Math.sqrt(n * p * (1 - p));
  if (n >= 60 && mean >= 10) {
    let u = 0;
    while (u === 0) u = Math.random();
    const v = Math.random();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
    return Math.max(0, Math.min(n, Math.round(mean + sd * z)));
  }
  let c = 0;
  for (let i = 0; i < n; i++) if (Math.random() < p) c++;
  return c;
}
function offlineSimulate(kills, prof, acc) {
  const zid = prof.id;
  const chaMul = 1 + ((S.stats && S.stats.CHA) || 10) * 0.004;
  // 1) 경험치·사냥 골드: 지역 몬스터 가중평균 × 처치 수 (개별 몬스터 루프 없이 한 번에 계산)
  acc.exp = Math.max(0, Math.round(kills * prof.avgExp * (1 + (ST.expBonusPct || 0))));
  acc.monsterGold = Math.max(0, Math.round(kills * prof.avgGold * chaMul * (1 + (ST.goldBonusPct || 0))));
  // 2) 물약·주문서: 처치 수 × 확률을 이항분포로 표본
  for (const [kind, key, p] of OFFLINE_COMMON_DROPS) {
    const c = binomSample(kills, p);
    if (c > 0) { if (kind === 'potion') acc.potions[key] = (acc.potions[key] || 0) + c; else acc.scrolls[key] = (acc.scrolls[key] || 0) + c; }
  }
  const extra = OFFLINE_ZONE_EXTRA[zid];
  if (extra && extra.potion) for (const [key, p] of extra.potion) { const c = binomSample(kills, p); if (c > 0) acc.potions[key] = (acc.potions[key] || 0) + c; }
  // 3) 장비 등급별 전체 드롭 수
  const counts = { normal: 0, advanced: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 };
  for (const [rar, p] of OFFLINE_BASE_EQUIP) counts[rar] += binomSample(kills, p);
  if (extra && extra.equip) for (const [rar, p] of extra.equip) counts[rar] += binomSample(kills, p);
  const hi = HIGH_DROP_RATES[zid];
  if (hi) {
    for (const rar of ['mythic', 'legendary', 'epic']) { const p = hi[rar] || 0; if (p > 0) counts[rar] += binomSample(kills, p); }
  }
  const sellMul = 1 + (((S.stats && S.stats.CHA) || 10) - 10) * 0.01;
  const priceOf = (rar) => Math.round(RARITY[rar].sell * sellMul);
  // 4) 저등급(일반·고급·희귀)은 즉시 판매 골드로 환전 — 드롭 손실 없음
  let lowCount = 0, lowGold = 0;
  for (const rar of ['normal', 'advanced', 'rare']) {
    const n = counts[rar]; if (!n) continue;
    acc.equipCounts[rar] = (acc.equipCounts[rar] || 0) + n; acc.totalEquip += n;
    lowCount += n; lowGold += n * priceOf(rar);
  }
  // 5) 상위 등급(신화 → 전설 → 영웅 순) 최대 OFFLINE_KEEP_MAX개만 실제 아이템으로 가방에 보관, 나머지는 판매
  //    자동 팔기 설정 등급 이하는 보관하지 않고 전부 판매한다.
  let keepLeft = OFFLINE_KEEP_MAX;
  let highCount = 0, highGold = 0;
  const asMode = autoSellMode();
  let autoTierCount = 0, autoTierGold = 0;
  for (const rar of ['mythic', 'legendary', 'epic']) {
    const n = counts[rar]; if (!n) continue;
    acc.equipCounts[rar] = (acc.equipCounts[rar] || 0) + n; acc.totalEquip += n;
    if (asMode !== 'off' && autoSellCoversRarity(rar, asMode)) { autoTierCount += n; autoTierGold += n * priceOf(rar); continue; }
    const keep = Math.min(n, keepLeft);
    if (keep > 0) {
      keepLeft -= keep;
      acc.keptCounts[rar] = (acc.keptCounts[rar] || 0) + keep; acc.keptEquip += keep;
      for (let i = 0; i < keep; i++) {
        const item = rollEquip(null, rar);
        if (!item || !ITEM_BASE[item.base]) continue;
        S.inventory.push(item);
        const b = ITEM_BASE[item.base], rc = (RARITY[b.rar] || RARITY[rar]).color;
        acc.notable.push({ base: item.base, name: b.name, rar: b.rar, color: rc });
      }
    }
    const sold = n - keep;
    if (sold > 0) { highCount += sold; highGold += sold * priceOf(rar); }
  }
  acc.autoSellLowCount = lowCount; acc.autoSellLowGold = lowGold;
  acc.autoSellHighCount = highCount; acc.autoSellHighGold = highGold;
  acc.autoSellTierCount = autoTierCount; acc.autoSellTierGold = autoTierGold; acc.autoSellTierMode = asMode;
  acc.autoSellCount = lowCount + highCount + autoTierCount;
  acc.autoSellGold = Math.round((lowGold + highGold + autoTierGold) * (1 + (ST.goldBonusPct || 0)));
  acc.gold = acc.monsterGold + acc.autoSellGold;
}
function offlineSettle(pend) {
  if (!pend || !pend.autoOn) return null;
  const zid = pend.zoneId;
  if (!zid || zid === 'town' || !ZONES[zid] || ZONES[zid].safe) return null;
  const now = Date.now();
  const rawElapsed = (now - (pend.ts || 0)) / 1000;
  if (!(rawElapsed > 0)) { lsSet(KEYS.offlineTs, now); return null; } // 시계 역행·조작 방어
  if (rawElapsed < OFFLINE_MIN_SEC) { lsSet(KEYS.offlineTs, now); return null; }
  const capped = rawElapsed > OFFLINE_MAX_SEC;
  const elapsed = Math.min(rawElapsed, OFFLINE_MAX_SEC);
  const prof = offlineZoneProfile(zid);
  if (!prof) { lsSet(KEYS.offlineTs, now); return null; }
  const rate = offlineKillsPerSec(prof);
  const kills = Math.floor(elapsed * rate);
  if (kills < 1) { lsSet(KEYS.offlineTs, now); return null; }
  const lvFrom = S.level;
  const acc = {
    zoneId: zid, zoneName: prof.name, elapsedSec: Math.round(elapsed), rawElapsedSec: Math.round(rawElapsed), capped,
    kills, exp: 0, gold: 0, monsterGold: 0, autoSellGold: 0, autoSellCount: 0,
    autoSellLowCount: 0, autoSellLowGold: 0, autoSellHighCount: 0, autoSellHighGold: 0,
    autoSellTierCount: 0, autoSellTierGold: 0, autoSellTierMode: 'off',
    keptEquip: 0, keptCounts: { epic: 0, legendary: 0, mythic: 0 }, keepMax: OFFLINE_KEEP_MAX, lvFrom, lvTo: lvFrom, statPoints: 0,
    potions: { red: 0, orange: 0, blue: 0, haste: 0, meat: 0, move_haste: 0, atk_haste: 0 },
    scrolls: { weapon: 0, armor: 0, teleport: 0, return: 0, transform: 0 },
    equipCounts: { normal: 0, advanced: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 },
    notable: [], totalEquip: 0
  };
  offlineSimulate(kills, prof, acc);
  // 보상 반영
  S.kills = (S.kills || 0) + kills;
  S.gold += acc.gold;
  S.alignment = Math.min(30000, (S.alignment || 0) + kills);
  for (const k in acc.potions) if (acc.potions[k]) S.potions[k] = (S.potions[k] || 0) + acc.potions[k];
  for (const k in acc.scrolls) if (acc.scrolls[k]) S.scrolls[k] = (S.scrolls[k] || 0) + acc.scrolls[k];
  S.exp += acc.exp;
  let lvUps = 0;
  while (S.exp >= expNeed(S.level) && S.level < MAX_LEVEL) { S.exp -= expNeed(S.level); S.level++; S.statPoints++; lvUps++; }
  acc.lvTo = S.level; acc.statPoints = lvUps;
  recalc(); P.hp = ST.maxHp; P.mp = ST.maxMp;
  // 같은 시간을 두 번 수령하지 못하도록 즉시 타임스탬프 갱신
  lsSet(KEYS.offlineTs, Date.now());
  acc.durationText = offlineFormatDuration(elapsed);
  return acc;
}
function offlineOnBoot(pend) {
  offlineBindEvents();
  let res = null;
  if (pend && pend.autoOn) res = offlineSettle(pend);
  offlinePendingGuard = false;
  // 자동 사냥 ON 상태 복원 (쓰러지지 않았을 때)
  if (pend && pend.autoOn && !P.dead && !AUTO.on) {
    try { setAuto(true, { restored: true }); } catch (e) { }
  }
  if (res) {
    const sold = res.autoSellCount ? ` · 장비 자동 판매 ${res.autoSellCount}개 (+${res.autoSellGold}G)` : '';
    addLog(`오프라인 자동 사냥 정산: ${res.zoneName} ${res.durationText} · ${res.kills}마리 처치 · +${res.exp} 경험치${res.lvTo > res.lvFrom ? ` (Lv.${res.lvFrom} → Lv.${res.lvTo})` : ''} · +${res.gold} 골드${sold} · 장비 ${res.keptEquip}개 보관`, '#ffd27a');
    if (typeof uiShowOfflineSettle === 'function') uiShowOfflineSettle(res);
  }
  try { saveAll(); } catch (e) { }
  return res;
}
function offlineResumeFromBackground() {
  if (!running || !S.cls || P.dead || !AUTO.on) return null;
  const zid = lsGet(KEYS.offlineZone) || '';
  if (!zid || zid === 'town' || !ZONES[zid]) { saveAutoState(true); return null; }
  const ts = numOr(lsGet(KEYS.offlineTs), 0);
  const res = offlineSettle({ autoOn: true, zoneId: zid, ts });
  if (res) {
    addLog(`오프라인 자동 사냥 정산: ${res.zoneName} ${res.durationText} · ${res.kills}마리 처치 · +${res.exp} 경험치 · +${res.gold} 골드 · 장비 ${res.keptEquip}개 보관`, '#ffd27a');
    try { saveAll(); } catch (e) { }
    if (typeof uiShowOfflineSettle === 'function') uiShowOfflineSettle(res);
  } else saveAutoState(true);
  return res;
}
let offlineEventsBound = false;
function offlineBindEvents() {
  if (offlineEventsBound) return;
  offlineEventsBound = true;
  const flush = () => { try { saveAutoState(true); } catch (e) { } };
  const flushAll = () => { try { flush(); flushSaveSoon(); } catch (e) { } try { if (typeof flushSlotsOnHide === 'function') flushSlotsOnHide(); } catch (e) { } };
  window.addEventListener('pagehide', flushAll);
  window.addEventListener('beforeunload', flushAll);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { try { if (typeof flushSlotsOnHide === 'function') flushSlotsOnHide(); } catch (e) { } flush(); flushAll(); return; }
    // 화면 복귀: 동시 육성 중이던 다른 슬롯 정산 → 활성 슬롯 오프라인 정산
    try { if (typeof slotOnResume === 'function') slotOnResume(); } catch (e) { }
    let ores = null;
    try { ores = offlineResumeFromBackground(); } catch (e) { }
    if (!ores && typeof slotShowPendingOffline === 'function') { try { slotShowPendingOffline(); } catch (e) { } }
  });
  setInterval(() => { if (running && S.cls) { try { saveAutoState(false); } catch (e) { } } }, 15000);
}

/* ---------- 아이템 사용 ---------- */
function useQuick(idx) {
  const q = QUICK_SLOTS[idx];
  if (!q) return;
  if (typeof modalIsOpen === 'function' && modalIsOpen()) return;
  if (q.kind === 'potion') usePotion(q.key); else useScroll(q.key);
}
function usePotion(key) {
  if (P.dead) return;
  if ((S.potions[key] || 0) <= 0) { sfx('deny'); addFloat(P.fx, P.fy, 1.6, CONSUMABLES[key].name + ' 없음', '#d8a080', 12); return; }
  const c = CONSUMABLES[key];
  audioInit();
  if (key === 'red' || key === 'orange') {
    if (P.potionCd > 0) return;
    if (P.hp >= ST.maxHp) { addFloat(P.fx, P.fy, 1.6, 'HP가 가득 찼습니다', '#cfe8c0', 12); return; }
    const amt = Math.round(ST.maxHp * c.heal);
    const before = P.hp; P.hp = Math.min(ST.maxHp, P.hp + amt);
    S.potions[key]--; P.potionCd = 1.0;
    addFloat(P.fx, P.fy, 1.5, '+' + Math.round(P.hp - before), '#8fe08a', 17);
    for (let k = 0; k < 7; k++) spawnHealSpark('#ff9a8a');
    sfx('potion'); vib(10);
    addLog(`${c.name}${josa(c.name, '을', '를')} 마셨습니다.`, '#f0c0b0');
  } else if (key === 'blue') {
    if (P.potionCd > 0) return;
    if (P.mp >= ST.maxMp) { addFloat(P.fx, P.fy, 1.6, 'MP가 가득 찼습니다', '#bfd0ff', 12); return; }
    const amt = Math.round(ST.maxMp * c.mp);
    const before = P.mp; P.mp = Math.min(ST.maxMp, P.mp + amt);
    S.potions[key]--; P.potionCd = 1.0;
    addFloat(P.fx, P.fy, 1.5, '+' + Math.round(P.mp - before), '#8fb4ff', 17);
    sfx('potion'); vib(10);
    addLog('파란 물약을 마셨습니다.', '#b8ccff');
  } else if (key === 'haste') {
    S.potions[key]--; P.buffs.haste = c.dur;
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.4, t: 0, dur: 0.45, color: 'rgba(255,215,120,0.9)', lw: 4 });
    sfx('buff'); vib(12);
    addLog('가속 물약을 마셨습니다. 1시간(60분) 동안 몸이 가벼워집니다!', '#ffe0a0');
  } else if (key === 'move_haste') {
    S.potions[key]--; P.buffs.moveHaste = c.dur;
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.4, t: 0, dur: 0.45, color: 'rgba(110,240,180,0.9)', fill: 'rgba(70,200,140,0.10)', lw: 4 });
    addFloat(P.fx, P.fy, 1.8, '이동 속도 ▲', '#9ff0c8', 14);
    sfx('buff'); vib(12);
    addLog('이동 가속 물약을 마셨습니다. 1시간(60분) 동안 발걸음이 가벼워집니다!', '#9ff0c8');
  } else if (key === 'atk_haste') {
    S.potions[key]--; P.buffs.atkHaste = c.dur;
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.4, t: 0, dur: 0.45, color: 'rgba(240,120,220,0.9)', fill: 'rgba(190,80,170,0.10)', lw: 4 });
    addFloat(P.fx, P.fy, 1.8, '공격 속도 ▲', '#f8b0e8', 14);
    sfx('buff'); vib(12);
    addLog('공격 가속 물약을 마셨습니다. 1시간(60분) 동안 공격이 빨라집니다!', '#f8b0e8');
  } else if (key === 'meat') {
    if (S.satiety >= 100) { addFloat(P.fx, P.fy, 1.6, '배부릅니다', '#e0c090', 12); return; }
    S.potions[key]--; S.satiety = Math.min(100, S.satiety + c.satiety);
    addFloat(P.fx, P.fy, 1.5, '포만감 +' + c.satiety + '%', '#f0c890', 15);
    sfx('eat'); vib(10);
    addLog('구운 고기를 먹었습니다. (포만감 +' + c.satiety + '%)', '#f0c890');
  }
  saveAllSoon();
}
function useScroll(key) {
  if (P.dead) return;
  if (key === 'transform') {
    // 변신 주문서: 원하는 변신을 고르는 선택 모달을 연다 (지속 1시간 · 10레벨마다 해금)
    audioInit(); sfx('ui');
    if (typeof openTransformModal === 'function') openTransformModal();
    return;
  }
  if ((S.scrolls[key] || 0) <= 0) { sfx('deny'); addFloat(P.fx, P.fy, 1.6, SCROLLS[key].name + ' 없음', '#d8a080', 12); return; }
  audioInit();
  if (key === 'return') {
    S.scrolls.return--; sfx('scroll');
    addLog('귀환 주문서를 사용했습니다. 회색 마을로 돌아갑니다.', '#cfe8ff');
    saveAll();
    travel('town', { from: zone.id });
  } else if (key === 'teleport') {
    if (zone.safe) { addLog('마을에서는 순간이동할 수 없습니다.', '#d8a080'); sfx('deny'); return; }
    S.scrolls.teleport--; sfx('teleport'); randomWarp(); saveAll();
  }
}
function randomWarp() {
  for (let i = 0; i < 80; i++) {
    const tx = Math.floor(Math.random() * zone.w), ty = Math.floor(Math.random() * zone.h);
    if (solidTile(tx, ty)) continue;
    const fx = tx + 0.5, fy = ty + 0.5;
    if (Math.hypot(fx - P.fx, fy - P.fy) < 7) continue;
    FX.push({ type: 'flash', fx: P.fx, fy: P.fy, z: 20, r: 1.6, color: 'rgba(190,150,255,0.6)', t: 0, dur: 0.3 });
    P.fx = fx; P.fy = fy; P.moveDest = null; P.path = null; P.target = null; P.pendingInteract = null;
    FX.push({ type: 'ring', fx, fy, r: 1.4, t: 0, dur: 0.4, color: 'rgba(190,150,255,0.9)', lw: 4 });
    spawnPuff(fx, fy);
    addLog('공간이 뒤틀리며 다른 곳으로 순간이동했습니다.', '#d0b0ff');
    return;
  }
}

/* ---------- 전리품 ---------- */
function randomPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function pickBaseByRar(kind, rar) {
  const all = basesOfKind(kind);
  let idx = RARITY_ORDER.indexOf(rar);
  if (idx < 0) idx = 0;
  for (let i = idx; i >= 0; i--) {
    const list = all.filter(b => b.rar === RARITY_ORDER[i]);
    if (list.length) return randomPick(list);
  }
  for (let i = idx + 1; i < RARITY_ORDER.length; i++) {
    const list = all.filter(b => b.rar === RARITY_ORDER[i]);
    if (list.length) return randomPick(list);
  }
  return randomPick(all);
}
function rollEquip(kindPref, rarPref, clsOverride) {
  let rar = rarPref;
  if (!rar) { const r = Math.random(); rar = r < 0.06 ? 'rare' : r < 0.34 ? 'advanced' : 'normal'; }
  let kind = kindPref;
  if (!kind) {
    const r = Math.random();
    kind = r < 0.22 ? 'weapon' : r < 0.44 ? 'armor' : r < 0.55 ? 'shirt' : r < 0.66 ? 'gloves' : r < 0.77 ? 'cloak' : r < 0.91 ? 'ring' : 'amulet';
  }
  if (kind === 'weapon') {
    // clsOverride: 백그라운드 부캐릭터 드롭을 만들 때 활성 캐릭터가 아닌 그 슬롯의 직업을 기준으로 한다
    const myCls = clsOverride || S.cls;
    let cls = myCls;
    if (Math.random() < 0.22) { const others = CLASS_IDS.filter(c => c !== myCls); cls = others[Math.floor(Math.random() * others.length)]; }
    const wpool = WEAPON_BASES[cls] || WEAPON_BASES.knight;
    let idx = RARITY_ORDER.indexOf(rar);
    if (idx < 0) idx = 0;
    let list = [];
    for (let i = idx; i >= 0 && !list.length; i--) list = wpool.filter(b => b.rar === RARITY_ORDER[i]);
    if (!list.length) list = wpool;
    const b = list[Math.floor(Math.random() * list.length)] || wpool[0];
    return { uid: uidSeq++, kind: 'weapon', base: b.id, cls, enh: 0, opts: rollRandomOptions(b.rar, b.kind) };
  }
  const b = pickBaseByRar(kind, rar);
  return { uid: uidSeq++, kind: b.kind, base: b.id, cls: 'any', enh: 0, opts: rollRandomOptions(b.rar, b.kind) };
}
/* 보스 확정 신화 드랍: 신화 장비 7부위(무기·갑옷·티·장갑·망토·반지·목걸이)에서 균등하게 1개 */
const MYTHIC_DROP_KINDS = ['weapon', 'armor', 'shirt', 'gloves', 'cloak', 'ring', 'amulet'];
function rollMythicEquip() {
  const kind = randomPick(MYTHIC_DROP_KINDS);
  return rollEquip(kind, 'mythic');
}
/* 지역별 영웅(epic)·전설(legendary)·신화(mythic) 드롭 확률 */
const HIGH_DROP_RATES = {
  meadow: { epic: 0.004 },
  dungeon1: { epic: 0.008 },
  dungeon2: { epic: 0.015, legendary: 0.003 },
  wasteland: { epic: 0.015, legendary: 0.003 },
  frostfield: { epic: 0.018, legendary: 0.004 },
  lavacave: { epic: 0.035, legendary: 0.009 },
  abyss: { epic: 0.05, legendary: 0.018, mythic: 0.0035 }
};
function rollHighRarity(zid) {
  const t = HIGH_DROP_RATES[zid];
  if (!t) return null;
  const r = Math.random();
  const m = t.mythic || 0, l = t.legendary || 0, e = t.epic || 0;
  if (m && r < m) return 'mythic';
  if (l && r < m + l) return 'legendary';
  if (e && r < m + l + e) return 'epic';
  return null;
}
function spawnDrops(m) {
  if (m.dummy) return;
  const d = MONSTERS[m.type];
  const drops = [];
  if (m.boss) {
    if (m.type === 'ignis') {
      // 화염 군주 이그니스: 대량 골드 + 강화 주문서 + 희귀 장비/장신구 확정 드롭
      drops.push({ kind: 'gold', amount: 420 }, { kind: 'gold', amount: 320 }, { kind: 'gold', amount: 240 }, { kind: 'gold', amount: 160 });
      drops.push({ kind: 'scroll', key: 'weapon' }, { kind: 'scroll', key: 'weapon' }, { kind: 'scroll', key: 'weapon' });
      drops.push({ kind: 'scroll', key: 'armor' }, { kind: 'scroll', key: 'armor' }, { kind: 'scroll', key: 'armor' });
      drops.push({ kind: 'scroll', key: 'transform' }, { kind: 'scroll', key: 'teleport' }, { kind: 'scroll', key: 'return' });
      drops.push({ kind: 'potion', key: 'orange' }, { kind: 'potion', key: 'orange' }, { kind: 'potion', key: 'blue' }, { kind: 'potion', key: 'meat' });
      drops.push({ kind: 'potion', key: 'move_haste' }, { kind: 'potion', key: 'atk_haste' });
      // 상위 등급: 영웅 확정 + 전설 높은 확률 + 신화 소확률
      drops.push({ kind: 'equip', item: rollEquip(['weapon', 'armor', 'shirt', 'gloves', 'cloak', 'ring'], 'epic') });
      drops.push({ kind: 'equip', item: rollEquip(randomPick(['ring', 'cloak', 'gloves', 'shirt', 'armor']), 'epic') });
      drops.push({ kind: 'equip', item: rollEquip(randomPick(['ring', 'cloak']), Math.random() < 0.35 ? 'legendary' : 'epic') });
      drops.push({ kind: 'equip', item: rollEquip(randomPick(['ring', 'cloak', 'gloves', 'shirt']), 'rare') });
      drops.push({ kind: 'equip', item: rollEquip(randomPick(['amulet', 'ring', 'cloak']), Math.random() < 0.06 ? 'mythic' : 'advanced') });
    } else if (m.type === 'abyssking') {
      // 심연의 제왕: 최상급 골드 + 강화 주문서 다량 + 희귀 장비/장신구 확정 드롭
      drops.push({ kind: 'gold', amount: 620 }, { kind: 'gold', amount: 480 }, { kind: 'gold', amount: 360 }, { kind: 'gold', amount: 260 }, { kind: 'gold', amount: 180 });
      drops.push({ kind: 'scroll', key: 'weapon' }, { kind: 'scroll', key: 'weapon' }, { kind: 'scroll', key: 'weapon' }, { kind: 'scroll', key: 'weapon' });
      drops.push({ kind: 'scroll', key: 'armor' }, { kind: 'scroll', key: 'armor' }, { kind: 'scroll', key: 'armor' }, { kind: 'scroll', key: 'armor' });
      drops.push({ kind: 'scroll', key: 'transform' }, { kind: 'scroll', key: 'teleport' }, { kind: 'scroll', key: 'teleport' }, { kind: 'scroll', key: 'return' }, { kind: 'scroll', key: 'return' });
      drops.push({ kind: 'potion', key: 'orange' }, { kind: 'potion', key: 'orange' }, { kind: 'potion', key: 'blue' }, { kind: 'potion', key: 'blue' }, { kind: 'potion', key: 'meat' });
      drops.push({ kind: 'potion', key: 'move_haste' }, { kind: 'potion', key: 'atk_haste' });
      // 상위 등급: 영웅~전설 확정 + 신화 체감 확률
      drops.push({ kind: 'equip', item: rollEquip(['weapon', 'armor', 'shirt', 'gloves', 'cloak', 'ring'], Math.random() < 0.65 ? 'legendary' : 'epic') });
      drops.push({ kind: 'equip', item: rollEquip(['armor', 'shirt', 'gloves', 'cloak', 'ring'], 'epic') });
      drops.push({ kind: 'equip', item: rollEquip(randomPick(['ring', 'cloak', 'gloves', 'shirt']), Math.random() < 0.12 ? 'mythic' : 'epic') });
      drops.push({ kind: 'equip', item: rollEquip(randomPick(['ring', 'cloak', 'gloves', 'shirt']), Math.random() < 0.8 ? 'legendary' : 'epic') });
      drops.push({ kind: 'equip', item: rollEquip(randomPick(['amulet', 'ring', 'cloak']), Math.random() < 0.10 ? 'mythic' : 'legendary') });
    } else {
    drops.push({ kind: 'gold', amount: 280 }, { kind: 'gold', amount: 180 }, { kind: 'gold', amount: 110 });
    drops.push({ kind: 'scroll', key: 'weapon' }, { kind: 'scroll', key: 'weapon' }, { kind: 'scroll', key: 'armor' }, { kind: 'scroll', key: 'armor' });
    drops.push({ kind: 'scroll', key: 'transform' }, { kind: 'scroll', key: 'teleport' }, { kind: 'scroll', key: 'return' });
    drops.push({ kind: 'potion', key: 'orange' }, { kind: 'potion', key: 'orange' }, { kind: 'potion', key: 'meat' });
    drops.push({ kind: 'potion', key: 'move_haste' }, { kind: 'potion', key: 'atk_haste' });
    // 희귀~영웅 확정 + 전설 확률
    drops.push({ kind: 'equip', item: rollEquip(null, Math.random() < 0.4 ? 'epic' : 'rare') });
    drops.push({ kind: 'equip', item: rollEquip(randomPick(['ring', 'amulet', 'cloak', 'gloves', 'shirt', 'armor']), Math.random() < 0.12 ? 'legendary' : Math.random() < 0.5 ? 'epic' : 'rare') });
    drops.push({ kind: 'equip', item: rollEquip(randomPick(['amulet', 'ring', 'cloak']), 'advanced') });
    }
    // 모든 보스 처치 시 신화 등급 장비 최소 1개 확정 드랍 (기존 보스·투기장 보스 공통)
    drops.push({ kind: 'equip', item: rollMythicEquip() });
  } else {
    const g0 = d.gold[0], g1 = d.gold[1];
    const gdl = Math.max(0, (m.lv || d.lv) - d.lv);
    const total = Math.round((g0 + Math.floor(Math.random() * (g1 - g0 + 1))) * (1 + (S.stats.CHA || 10) * 0.004) * (1 + 0.12 * gdl));
    if (total > 0) {
      const n = Math.min(3, 1 + Math.floor(total / 16));
      let left = total;
      for (let i = 0; i < n; i++) {
        const amt = i === n - 1 ? left : Math.min(left, Math.max(1, Math.round(total / n * (0.7 + Math.random() * 0.6))));
        drops.push({ kind: 'gold', amount: amt }); left -= amt;
        if (left <= 0) break;
      }
    }
    const R = Math.random;
    if (R() < 0.10) drops.push({ kind: 'potion', key: 'red' });
    if (R() < 0.04) drops.push({ kind: 'potion', key: 'orange' });
    if (R() < 0.06) drops.push({ kind: 'potion', key: 'blue' });
    if (R() < 0.03) drops.push({ kind: 'potion', key: 'haste' });
    if (R() < 0.02) drops.push({ kind: 'potion', key: 'move_haste' });
    if (R() < 0.02) drops.push({ kind: 'potion', key: 'atk_haste' });
    if (R() < 0.11) drops.push({ kind: 'potion', key: 'meat' });
    if (R() < 0.05) drops.push({ kind: 'scroll', key: 'weapon' });
    if (R() < 0.05) drops.push({ kind: 'scroll', key: 'armor' });
    if (R() < 0.03) drops.push({ kind: 'scroll', key: 'teleport' });
    if (R() < 0.03) drops.push({ kind: 'scroll', key: 'return' });
    if (R() < 0.012) drops.push({ kind: 'scroll', key: 'transform' });
    if (R() < 0.10) drops.push({ kind: 'equip', item: rollEquip(null, null) });
    // 지역별 장신구·방어구 추가 드롭 (초원: 기본 / 던전1: 중급 / 던전2: 중급·희귀)
    const zid = zone ? zone.id : '';
    if (zid === 'meadow' && R() < 0.05) drops.push({ kind: 'equip', item: rollEquip(randomPick(['shirt', 'gloves', 'cloak', 'ring', 'amulet']), 'normal') });
    else if (zid === 'dungeon1' && R() < 0.07) drops.push({ kind: 'equip', item: rollEquip(randomPick(['shirt', 'gloves', 'cloak', 'ring', 'amulet']), 'advanced') });
    else if (zid === 'dungeon2' && R() < 0.09) drops.push({ kind: 'equip', item: rollEquip(randomPick(['shirt', 'gloves', 'cloak', 'ring', 'amulet', 'armor']), R() < 0.25 ? 'rare' : 'advanced') });
    // 신규 4개 지역 추가 드롭
    // 황무지: 골드·물약·주문서(기본 풀) + 중~상급 장비
    else if (zid === 'wasteland' && R() < 0.09) drops.push({ kind: 'equip', item: rollEquip(randomPick(['shirt', 'gloves', 'cloak', 'ring', 'amulet', 'armor', 'weapon']), R() < 0.15 ? 'rare' : 'advanced') });
    // 설원 협곡: 가속/마나 물약 + 고급~희귀 장비
    else if (zid === 'frostfield') {
      if (R() < 0.12) drops.push({ kind: 'potion', key: 'blue' });
      if (R() < 0.05) drops.push({ kind: 'potion', key: 'haste' });
      if (R() < 0.05) drops.push({ kind: 'potion', key: R() < 0.5 ? 'move_haste' : 'atk_haste' });
      if (R() < 0.10) drops.push({ kind: 'equip', item: rollEquip(randomPick(['shirt', 'gloves', 'cloak', 'ring', 'amulet', 'armor', 'weapon']), R() < 0.35 ? 'rare' : 'advanced') });
    } else if (zid === 'lavacave' && R() < 0.10) drops.push({ kind: 'equip', item: rollEquip(randomPick(['shirt', 'gloves', 'cloak', 'ring', 'amulet', 'armor', 'weapon']), R() < 0.35 ? 'rare' : 'advanced') });
    else if (zid === 'abyss' && R() < 0.12) drops.push({ kind: 'equip', item: rollEquip(randomPick(['shirt', 'gloves', 'cloak', 'ring', 'amulet', 'armor', 'weapon']), R() < 0.55 ? 'rare' : 'advanced') });
    // 상위 등급(영웅·전설·신화) 드롭 — 지역별 확률
    const hiRar = rollHighRarity(zid);
    if (hiRar) drops.push({ kind: 'equip', item: rollEquip(null, hiRar) });
  }
  // 모든 드롭은 잠깐(약 0.35~0.5초) 바닥에 튕긴 뒤 플레이어 쪽으로 자동으로 빨려 들어온다.
  for (let di = 0; di < drops.length; di++) {
    const dr = drops[di];
    const a = Math.random() * Math.PI * 2, sp = 0.8 + Math.random() * 1.7;
    LOOT.push({
      id: uidSeq++, alive: true, fx: m.fx, fy: m.fy,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 10, vz: 70 + Math.random() * 45, t: 0,
      kind: dr.kind, key: dr.key, amount: dr.amount, item: dr.item,
      fly: false, spd: 0,
      hold: Math.min(0.5, 0.36 + Math.random() * 0.08 + di * 0.01)
    });
  }
}
// 획득 성공하면 true
function tryPickup(l) {
  if (l.kind === 'gold') {
    let amt = Math.max(1, Math.round(l.amount));
    if (ST.goldBonusPct) amt = Math.max(1, Math.round(amt * (1 + ST.goldBonusPct)));
    S.gold += amt; l.alive = false;
    addFloat(P.fx, P.fy, 1.4, '+' + amt + ' 골드', '#ffd166', 13);
    sfx('coin');
    addLog(`골드 ${amt}${josa(String(amt), '을', '를')} 획득했습니다.`, '#d8c08a');
    saveAllSoon(); return true;
  }
  if (l.kind === 'potion') {
    const c = CONSUMABLES[l.key];
    S.potions[l.key] = (S.potions[l.key] || 0) + 1; l.alive = false;
    sfx('item'); addLog(`${c.name}${josa(c.name, '을', '를')} 획득했습니다.`, '#cfe0b0');
    addFloat(P.fx, P.fy, 1.4, c.name + ' +1', '#cfe0b0', 12); saveAllSoon(); return true;
  }
  if (l.kind === 'scroll') {
    const c = SCROLLS[l.key];
    S.scrolls[l.key] = (S.scrolls[l.key] || 0) + 1; l.alive = false;
    sfx('item'); addLog(`${c.name}${josa(c.name, '을', '를')} 획득했습니다.`, '#d8cfa8');
    addFloat(P.fx, P.fy, 1.4, c.name + ' +1', '#d8cfa8', 12); saveAllSoon(); return true;
  }
  if (l.kind === 'equip') {
    const b = ITEM_BASE[l.item.base];
    const rar = RARITY[b.rar] || RARITY.normal;
    l.alive = false;
    // 자동 팔기 ON: 기준 등급 이하 장비는 가방에 넣지 않고 즉시 골드로 전환한다.
    if (autoSellIncomingEquip(l.item, '전리품')) { saveAllSoon(); return true; }
    S.inventory.push(l.item);
    if (b.rar === 'epic' || b.rar === 'legendary' || b.rar === 'mythic') {
      addLog(`[${rar.name}] ${itemName(l.item)}${josa(itemName(l.item), '을', '를')} 획득했습니다!`, rar.color);
      addFloat(P.fx, P.fy, 2.4, `[${rar.name}] ${itemName(l.item)}`, rar.color, b.rar === 'mythic' ? 20 : b.rar === 'legendary' ? 18 : 16, true);
      FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 1.9, t: 0, dur: 0.55, color: rar.color, lw: 4 });
      FX.push({ type: 'burst', fx: P.fx, fy: P.fy, z: 16, r: 1.5, t: 0, dur: 0.45, color: rar.color });
      sfx('enh_ok'); vib([18, 30, 40]);
      goldFlash = Math.max(goldFlash, b.rar === 'mythic' ? 0.9 : b.rar === 'legendary' ? 0.7 : 0.5);
      if (typeof onlineSystem === 'function') { try { onlineSystem('rare_drop', { item: b.name, rar: b.rar }); } catch (e) { } }
      if (b.rar === 'mythic' && typeof uiShowBanner === 'function') uiShowBanner(`[신화] ${itemName(l.item)} 획득!`, '전설을 뛰어넘은 최상급 장비', 2.2, rar.color);
      else if (b.rar === 'legendary' && typeof uiShowBanner === 'function') uiShowBanner(`[전설] ${itemName(l.item)} 획득!`, '강력한 전설 장비가 손에 들어왔습니다', 1.9, rar.color);
    } else {
      sfx('item');
      addLog(`${itemName(l.item)}${josa(itemName(l.item), '을', '를')} 획득했습니다.`, rar.color);
      addFloat(P.fx, P.fy, 1.5, itemName(l.item), rar.color, 13);
    }
    saveAllSoon(); return true;
  }
  return false;
}

/* ---------- 경험치 / 레벨업 ---------- */
function expNeed(lv) { return Math.round(45 * Math.pow(lv, 1.42)); }
function gainExp(n, quiet) {
  if (n <= 0 || P.dead) return;
  // 랜덤옵션·인형·군주 지휘 함성의 경험치 획득량 보너스
  if (ST.expBonusPct) n = Math.max(1, Math.round(n * (1 + ST.expBonusPct)));
  S.exp += n;
  let leveled = false;
  while (S.exp >= expNeed(S.level) && S.level < MAX_LEVEL) { S.exp -= expNeed(S.level); S.level++; S.statPoints++; leveled = true; }
  if (leveled) {
    recalc();
    P.hp = ST.maxHp; P.mp = ST.maxMp;
    FX.push({ type: 'beam', fx: P.fx, fy: P.fy, t: 0, dur: 1.4 });
    FX.push({ type: 'ring', fx: P.fx, fy: P.fy, r: 2.4, t: 0, dur: 0.7, color: 'rgba(255,230,150,0.95)', lw: 4 });
    addFloat(P.fx, P.fy, 2.2, 'LEVEL UP!', '#ffe27a', 24, true);
    for (let i = 0; i < 18; i++) PARTS.push({ fx: P.fx + (Math.random() - 0.5) * 0.8, fy: P.fy + (Math.random() - 0.5) * 0.8, z: 4 + Math.random() * 40, vx: (Math.random() - 0.5) * 1.4, vy: (Math.random() - 0.5) * 1.4, vz: 40 + Math.random() * 40, life: 0.9 + Math.random() * 0.5, maxLife: 1.2, color: '#ffe8a0', size: 4, grav: -20 });
    sfx('levelup'); vib([30, 40, 60]);
    goldFlash = Math.max(goldFlash, 0.6);
    addLog(`레벨이 올랐습니다! Lv.${S.level} (스탯 포인트 +1)`, '#ffe27a');
    if (!quiet && typeof uiShowBanner === 'function') uiShowBanner('레벨 업! Lv.' + S.level, '스탯 포인트를 배분하세요', 1.8, '#ffe27a');
    if (typeof onlineSystem === 'function') { try { onlineSystem('levelup', { lv: S.level }); } catch (e) { } }
    if (typeof onlineSyncProfile === 'function') { try { onlineSyncProfile(); } catch (e) { } }
    saveAll();
  }
}
function applyStatPoint(key) {
  if ((S.statPoints || 0) <= 0 || !S.stats || !(key in S.stats)) return false;
  S.statPoints--; S.stats[key]++; recalc(); clampVitals();
  addLog(`${key} 능력치가 1 올랐습니다.`, '#cfe0b0');
  sfx('item');
  saveAll();
  return true;
}

/* ---------- 피해 / 사망 ---------- */
function pushPlayer(ang, force) { P.pushX += Math.cos(ang) * force; P.pushY += Math.sin(ang) * force; }
function damagePlayer(amount, src) {
  if (P.dead || P.iframe > 0) return false;
  // 랜덤옵션·인형의 회피 확률 (피해를 완전히 피함)
  if ((ST.dodgePct || 0) > 0 && Math.random() < ST.dodgePct) {
    addFloat(P.fx, P.fy, 1.6, '회피!', '#bfe8ff', 15, true);
    sfx('dodge');
    return false;
  }
  const def = ST.def || 0;
  const mr = ST.mr || 0;
  const isMagic = src === 'nova' || src === 'ghost' || src === 'earrow' || src === 'dorb';
  const dmg = Math.max(1, Math.round(amount * (1 - def / (def + 70)) * (1 - (isMagic ? mr : 0) / 100) * (0.92 + Math.random() * 0.16)));
  P.hp -= dmg; P.lastCombatT = gTime; hurtVig = 0.8; shake = Math.max(shake, 5.5); P.hurtFlash = 0.22;
  hitstop = Math.max(hitstop, 0.035);
  addFloat(P.fx, P.fy, 1.4, '-' + dmg, '#ff6a55', 16, false);
  spawnSparks(P.fx, P.fy, 7, '#ff8a70');
  sfx('hurt'); vib(28);
  if (P.hp <= 0) { P.hp = 0; playerDie(); }
  return true;
}
function playerDie() {
  if (P.dead) return;
  P.dead = true; P.volley = null;
  if (AUTO.on) setAuto(false, { reason: 'death' });
  const loss = Math.floor(expNeed(S.level) * 0.05);
  S.exp = Math.max(0, S.exp - loss);
  addLog(`쓰러졌습니다… 경험치 ${loss}${josa(String(loss), '을', '를')} 잃었습니다.`, '#ff8a7a');
  sfx('boss_die'); vib([70, 60, 110]);
  saveAll();
  if (typeof uiShowDeath === 'function') uiShowDeath(loss);
}
function reviveInTown() {
  if (typeof uiHideDeath === 'function') uiHideDeath();
  travel('town', { from: zone.id, respawn: true });
}

/* ---------- 아이템/장비 동작 (UI에서 호출) ---------- */
function equipItem(item, slotPref) {
  if (!item) return false;
  const b = ITEM_BASE[item.base];
  if (!b) return false;
  if (b.kind === 'weapon' && item.cls && item.cls !== S.cls) { addLog('이 무기는 다른 직업만 사용할 수 있습니다.', '#d8a080'); sfx('deny'); return false; }
  const idx = S.inventory.indexOf(item);
  if (idx < 0) return false;
  let slot;
  if (b.kind === 'ring') {
    slot = (slotPref === 'ring1' || slotPref === 'ring2') ? slotPref : (!S.ring1 ? 'ring1' : !S.ring2 ? 'ring2' : 'ring1');
  } else slot = KIND_SLOT[b.kind];
  if (!slot) return false;
  const cur = S[slot];
  if (cur) S.inventory.push(cur);
  S.inventory.splice(S.inventory.indexOf(item), 1);
  S[slot] = item;
  recalc(); clampVitals();
  addLog(`${itemName(item)}${josa(itemName(item), '을', '를')} 장착했습니다.`, RARITY[b.rar].color);
  sfx('item'); vib(10); saveAll();
  if (typeof onlineSyncProfile === 'function') { try { onlineSyncProfile(); } catch (e) { } }
  return true;
}
function unequipItem(slot) {
  if (!EQUIP_SLOTS.some(s => s.key === slot)) slot = KIND_SLOT[slot] || null;
  if (!slot) return false;
  const item = S[slot];
  if (!item) return false;
  const b = ITEM_BASE[item.base];
  S.inventory.push(item);
  S[slot] = null;
  recalc(); clampVitals();
  addLog(`${itemName(item)}${josa(itemName(item), '을', '를')} 해제했습니다.`, RARITY[b.rar].color);
  sfx('ui'); saveAll();
  return true;
}
function equippedSlotOf(item) {
  for (const sl of EQUIP_SLOTS) if (S[sl.key] === item) return sl.key;
  return null;
}
function discardItem(item) {
  const idx = S.inventory.indexOf(item);
  if (idx < 0) return false;
  S.inventory.splice(idx, 1);
  addLog(`${itemName(item)}${josa(itemName(item), '을', '를')} 버렸습니다.`, '#b8a890');
  sfx('ui'); saveAll();
  return true;
}
function sellItem(item) {
  const idx = S.inventory.indexOf(item);
  if (idx < 0) return 0;
  const price = sellPrice(item);
  S.inventory.splice(idx, 1); S.gold += price;
  addLog(`${itemName(item)}${josa(itemName(item), '을', '를')} ${price} 골드에 팔았습니다.`, '#ffd166');
  sfx('coin'); saveAll();
  return price;
}
function buyItem(kind, key, price) {
  let qty = arguments.length > 3 ? parseInt(arguments[3], 10) : 1;
  if (!(qty >= 1)) qty = 1;
  if (qty > 99) qty = 99;
  const total = price * qty;
  if (S.gold < total) { addLog('골드가 부족합니다.', '#d8a080'); sfx('deny'); return false; }
  if (kind === 'equip') {
    const b = ITEM_BASE[key];
    if (!b) return false;
    S.gold -= total;
    for (let i = 0; i < qty; i++) {
      const item = { uid: uidSeq++, kind: b.kind, base: b.id, cls: b.kind === 'weapon' ? S.cls : 'any', enh: 0, opts: rollRandomOptions(b.rar, b.kind) };
      S.inventory.push(item);
    }
    addLog(`${b.name}${qty > 1 ? ' ×' + qty : ''} 구매했습니다. (-${total} 골드)`, '#d8ccb0');
    sfx('coin'); saveAll();
    return true;
  }
  S.gold -= total;
  if (kind === 'potion') S.potions[key] = (S.potions[key] || 0) + qty; else S.scrolls[key] = (S.scrolls[key] || 0) + qty;
  const nm = kind === 'potion' ? CONSUMABLES[key].name : SCROLLS[key].name;
  addLog(`${nm}${qty > 1 ? ' ×' + qty : ''}${josa(nm, '을', '를')} 구매했습니다. (-${total} 골드)`, '#d8ccb0');
  sfx('coin'); saveAll();
  return true;
}
function maxEnhOfEquipped() {
  let m = 0;
  for (const sl of EQUIP_SLOTS) if (S[sl.key]) m = Math.max(m, S[sl.key].enh || 0);
  return m;
}
/* 대장장이 강화 실행: 결과 객체 반환. 실패 시 장비 증발
   opts: { quiet: 로그/연출 생략, noSave: 저장 생략, noRecalc: 스탯 재계산 생략, noOnline: 온라인 알림 생략 } */
function doEnhance(item, opts) {
  opts = opts || {};
  if (!item) return { ok: false, reason: 'none' };
  const target = item.enh + 1;
  const info = enhInfo(item.kind, target);
  if (!info) return { ok: false, reason: 'max' };
  const scKey = enhCat(item.kind);
  if ((S.scrolls[scKey] || 0) <= 0) return { ok: false, reason: 'no_scroll' };
  S.scrolls[scKey]--;
  const nm = itemName(item);
  const success = Math.random() < info.rate;
  let destroyed = false;
  if (success) {
    item.enh = target;
    if (!opts.noRecalc) { recalc(); clampVitals(); }
    if (!opts.quiet) {
      if (target >= 7) addLog(`${enhCat(item.kind) === 'weapon' ? '무기에' : '장비에'} 푸른 빛이 감돕니다! (+${target} ${ITEM_BASE[item.base].name})`, '#8fb8ff');
      addLog(`강화에 성공했습니다! (+${target} ${ITEM_BASE[item.base].name})`, '#8fb8ff');
    }
    if (!opts.noOnline && typeof onlineSystem === 'function' && target >= 6) { try { onlineSystem('enh_success', { item: ITEM_BASE[item.base].name, enh: target }); } catch (e) { } }
  } else {
    destroyed = true;
    const eqSlot = equippedSlotOf(item);
    if (eqSlot) S[eqSlot] = null;
    else { const i = S.inventory.indexOf(item); if (i >= 0) S.inventory.splice(i, 1); }
    if (!opts.noRecalc) { recalc(); clampVitals(); }
    if (!opts.quiet) addLog(`${nm} 강화에 실패하여 장비가 증발했습니다…`, '#ff8a7a');
    if (!opts.noOnline && typeof onlineSystem === 'function' && target >= 6) { try { onlineSystem('enh_fail', { item: ITEM_BASE[item.base].name, enh: target }); } catch (e) { } }
  }
  if (!opts.noSave) {
    saveAll();
    if (typeof onlineSyncProfile === 'function') { try { onlineSyncProfile(); } catch (e) { } }
  }
  return { ok: true, success, destroyed, target, name: nm, baseName: ITEM_BASE[item.base].name, kind: item.kind, item };
}

/* ---------- 대량 판매 (미장착 장비 일괄) ---------- */
/* 장착 중인 8개 슬롯 장비는 어떤 모드에서도 판매 대상에서 제외된다. 신화(mythic) 장비는 all 모드에서만 포함된다.
   normal / normal_advanced 모드: 강화(+1 이상) 장비를 보호한다.
   rare_down / epic_down / legendary_down / mythic_down(희귀·영웅·전설·신화 이하) 모드: 미장착 장비 중 해당 등급 이하를 강화 여부와 관계없이 포함한다(확인 모달에서 강화 개수·보호 등급 안내).
   all 모드: 희귀·강화 포함 미장착 전체(확인 모달에서 안내) */
const BULK_SELL_MODES = {
  normal: { label: '일반(+0) 팔기', rars: ['normal'], keepEnhanced: true },
  normal_advanced: { label: '일반+고급(+0) 팔기', rars: ['normal', 'advanced'], keepEnhanced: true },
  rare_down: { label: '희귀 이하 팔기', rars: ['normal', 'advanced', 'rare'], keepEnhanced: false },
  epic_down: { label: '영웅 이하 팔기', rars: ['normal', 'advanced', 'rare', 'epic'], keepEnhanced: false },
  legendary_down: { label: '전설 이하 팔기', rars: ['normal', 'advanced', 'rare', 'epic', 'legendary'], keepEnhanced: false },
  mythic_down: { label: '신화 이하 팔기', rars: ['normal', 'advanced', 'rare', 'epic', 'legendary', 'mythic'], keepEnhanced: false },
  all: { label: '미장착 전체 팔기', rars: ['normal', 'advanced', 'rare', 'epic', 'legendary', 'mythic'], keepEnhanced: false }
};
const BULK_SELL_ORDER = ['normal', 'normal_advanced', 'rare_down', 'epic_down', 'legendary_down', 'mythic_down', 'all'];
const BULK_SELL_RAR_KEYS = ['normal', 'advanced', 'rare', 'epic', 'legendary', 'mythic'];
function bulkSellCandidates(mode) {
  const m = BULK_SELL_MODES[mode];
  if (!m || !S.inventory) return [];
  const out = [];
  for (const it of S.inventory) {
    const b = ITEM_BASE[it.base];
    if (!b) continue;
    if (m.rars.indexOf(b.rar) < 0) continue;
    if (m.keepEnhanced && (it.enh || 0) > 0) continue;
    if (equippedSlotOf(it)) continue; // 장착 장비 이중 보호
    out.push(it);
  }
  return out;
}
function bulkSellEquip(mode) {
  const list = bulkSellCandidates(mode);
  if (!list.length) { addLog('일괄 판매할 장비가 없습니다.', '#d8a080'); sfx('deny'); return { count: 0, gold: 0 }; }
  const uids = new Set(list.map(it => it.uid));
  let count = 0, total = 0;
  for (let i = S.inventory.length - 1; i >= 0; i--) {
    const it = S.inventory[i];
    if (!uids.has(it.uid) || equippedSlotOf(it)) continue;
    total += sellPrice(it);
    S.inventory.splice(i, 1); count++;
  }
  S.gold += total;
  addLog(`장비 ${count}개 일괄 판매 (+${total}G)`, '#ffd166');
  sfx('coin'); vib([12, 30, 20]);
  saveAll();
  return { count, gold: total };
}

/* ---------- 대량 강화 (안전 일괄 / 목표까지 연속) ---------- */
function statSnapshot() { return { atk: ST.atk, ac: ST.ac, maxHp: ST.maxHp, maxMp: ST.maxMp, def: ST.def }; }
/* 장착 중인 모든 장비 중 안전선 미만(무기 < +6, 방어구·장신구 < +4)을 보유 주문서 한도 내에서 안전선까지 일괄 강화 */
function bulkEnhanceToSafeEquipped() {
  const before = statSnapshot();
  const res = { type: 'safe', items: [], steps: 0, usedW: 0, usedA: 0, short: null, before };
  for (const sl of EQUIP_SLOTS) {
    const it = S[sl.key]; if (!it) continue;
    const cat = enhCat(it.kind), cap = ENH_SAFE[cat];
    if ((it.enh || 0) >= cap) continue;
    const cur0 = it.enh || 0;
    let n = 0;
    while ((it.enh || 0) < cap) {
      if ((S.scrolls[cat] || 0) <= 0) {
        if (!res.short) res.short = { slot: sl.label, name: itemName(it), need: cap - (it.enh || 0), scKey: cat };
        break;
      }
      const r = doEnhance(it);
      if (!r.ok || !r.success) break;
      n++; res.steps++;
      if (cat === 'weapon') res.usedW++; else res.usedA++;
    }
    if (n > 0) res.items.push({ slot: sl.label, name: itemName(it), base: ITEM_BASE[it.base].name, from: cur0, to: it.enh, n });
  }
  res.after = statSnapshot();
  if (res.steps > 0) {
    addLog(`장착 장비 안전 강화 ${res.steps}회 완료 (무기 주문서 ${res.usedW}장 · 방어구 주문서 ${res.usedA}장)`, '#8fb8ff');
    sfx('enh_ok'); vib([15, 30, 30]);
    goldFlash = Math.max(goldFlash, 0.4);
    saveAll();
  } else sfx('deny');
  return res;
}
/* 선택한 장비를 목표 강화 수치까지 보유 주문서가 있는 한 연속 시도. 실패(증발)·주문서 소진·최대치에서 즉시 중단 */
function bulkEnhanceToTarget(item, target) {
  const before = statSnapshot();
  if (!item) return { type: 'target', name: '', baseName: '', kind: '', target, from: 0, attempts: 0, successes: 0, failures: 0, finalEnh: 0, destroyed: false, reason: 'none', used: 0, before, after: before };
  const baseName = ITEM_BASE[item.base].name;
  const from = item.enh || 0;
  const cat = enhCat(item.kind), cap = ENH_SAFE[cat];
  const res = { type: 'target', name: itemName(item), baseName, kind: item.kind, target, from, attempts: 0, successes: 0, failures: 0, finalEnh: from, destroyed: false, reason: 'complete', used: 0, before, cap };
  if (target > MAX_ENH) target = MAX_ENH;
  res.target = target;
  for (let guard = 0; guard < 30; guard++) {
    const cur = item.enh || 0;
    if (cur >= target) { res.reason = 'complete'; break; }
    if (cur >= MAX_ENH) { res.reason = 'max'; break; }
    if ((S.scrolls[cat] || 0) <= 0) { res.reason = 'no_scroll'; break; }
    const r = doEnhance(item);
    res.attempts++; res.used++;
    if (!r.ok) { res.reason = r.reason || 'error'; break; }
    if (r.success) { res.successes++; res.finalEnh = item.enh; }
    else { res.failures++; res.destroyed = true; res.finalEnh = cur; res.reason = 'destroyed'; break; }
  }
  res.after = statSnapshot();
  const tail = res.destroyed ? '증발' : ('+' + res.finalEnh);
  addLog(`연속 강화 「${baseName}」: ${res.attempts}회 시도 · 성공 ${res.successes}회 · 실패 ${res.failures}회 · 최종 ${tail}`, res.destroyed ? '#ff8a7a' : '#8fb8ff');
  if (res.destroyed) { sfx('enh_destroy'); vib([90, 50, 120]); hurtVig = Math.max(hurtVig, 0.9); }
  else if (res.successes > 0) { sfx('enh_ok'); vib([15, 30, 30]); goldFlash = Math.max(goldFlash, res.finalEnh >= 7 ? 0.8 : 0.4); }
  else sfx('deny');
  saveAll();
  return res;
}

/* ---------- 가방(미장착) 포함 일괄 강화 (대상·등급·부위 필터 + 목표 선택) ---------- */
const BULK_ENH_SCOPES = [['bag', '가방(미장착)만'], ['all', '장착 + 가방'], ['equipped', '장착 장비만']];
const BULK_ENH_RARS = [['all', '전체'], ['normal', '일반'], ['advanced', '고급'], ['rare', '희귀'], ['epic', '영웅'], ['legendary', '전설'], ['mythic', '신화']];
const BULK_ENH_KINDS = [['all', '전체'], ['weapon', '무기'], ['armor', '방어구'], ['shirt', '티셔츠'], ['gloves', '장갑'], ['cloak', '망토'], ['ring', '반지'], ['amulet', '목걸이']];
function bulkEnhDefaultFilter() { return { scope: 'bag', rar: 'all', kind: 'all', target: 'safe' }; }
function bulkEnhTargetFor(item, filter) {
  const cap = ENH_SAFE[enhCat(item.kind)];
  if (!filter || filter.target === 'safe') return cap;
  const t = parseInt(filter.target, 10);
  return isFinite(t) ? Math.max(1, Math.min(MAX_ENH, t)) : cap;
}
function bulkEnhGather(filter) {
  filter = filter || bulkEnhDefaultFilter();
  const out = [];
  const kindOk = (b) => filter.kind === 'all' || b.kind === filter.kind;
  const rarOk = (b) => filter.rar === 'all' || b.rar === filter.rar;
  const push = (it, eq, slot) => {
    const b = ITEM_BASE[it.base]; if (!b) return;
    if (b.kind === 'weapon' && it.cls && it.cls !== S.cls) return; // 다른 직업 전용 무기는 제외
    const target = bulkEnhTargetFor(it, filter);
    if ((it.enh || 0) >= target) return;
    out.push({ item: it, eq: !!eq, slot: slot || null, cat: enhCat(b.kind), cap: ENH_SAFE[enhCat(b.kind)], target });
  };
  if (filter.scope === 'equipped' || filter.scope === 'all') {
    for (const sl of EQUIP_SLOTS) if (S[sl.key]) push(S[sl.key], true, sl.label);
  }
  if (filter.scope === 'bag' || filter.scope === 'all') {
    const inv = [];
    for (const it of S.inventory) {
      const b = ITEM_BASE[it.base]; if (!b) continue;
      if (!kindOk(b) || !rarOk(b)) continue;
      if (b.kind === 'weapon' && it.cls && it.cls !== S.cls) continue;
      if ((it.enh || 0) >= bulkEnhTargetFor(it, filter)) continue;
      inv.push(it);
    }
    // 주문서가 부족할 때를 대비해 높은 등급 → 낮은 강화 순으로 처리
    inv.sort((a, b) => {
      const ra = RARITY_ORDER.indexOf(ITEM_BASE[a.base].rar), rb = RARITY_ORDER.indexOf(ITEM_BASE[b.base].rar);
      if (ra !== rb) return rb - ra;
      const ea = a.enh || 0, eb = b.enh || 0; if (ea !== eb) return ea - eb;
      return (a.uid || 0) - (b.uid || 0);
    });
    for (const it of inv) push(it, false, null);
  }
  return out;
}
function bulkEnhancePlan(filter) {
  filter = filter || bulkEnhDefaultFilter();
  const list = bulkEnhGather(filter);
  let needW = 0, needA = 0, riskyItems = 0, riskySteps = 0, safeSteps = 0;
  let leftW = S.scrolls.weapon || 0, leftA = S.scrolls.armor || 0;
  let doableItems = 0, doableSteps = 0;
  for (const c of list) {
    const cur = c.item.enh || 0, steps = Math.max(0, c.target - cur);
    if (steps <= 0) continue;
    const safeOfItem = Math.max(0, Math.min(c.target, c.cap) - cur);
    const riskyOfItem = Math.max(0, steps - safeOfItem);
    if (c.cat === 'weapon') needW += steps; else needA += steps;
    if (riskyOfItem > 0) { riskyItems++; riskySteps += riskyOfItem; }
    safeSteps += safeOfItem;
    const avail = c.cat === 'weapon' ? leftW : leftA;
    const canSteps = Math.min(steps, avail);
    if (c.cat === 'weapon') leftW -= canSteps; else leftA -= canSteps;
    if (canSteps > 0) { doableItems++; doableSteps += canSteps; }
  }
  return { filter, list, items: list.length, needW, needA, haveW: S.scrolls.weapon || 0, haveA: S.scrolls.armor || 0, doableItems, doableSteps, risky: riskyItems > 0, riskyItems, riskySteps, safeSteps, canDo: doableSteps > 0 };
}
function bulkEnhanceApply(filter) {
  filter = filter || bulkEnhDefaultFilter();
  const plan = bulkEnhancePlan(filter);
  const before = statSnapshot();
  const res = {
    type: 'batch', filter: Object.assign({}, filter), risky: plan.risky, totalItems: plan.items,
    started: 0, completed: 0, partial: 0, steps: 0, usedW: 0, usedA: 0, destroyed: [], short: false,
    byRar: {}, byKind: {}, before, after: before
  };
  for (const c of plan.list) {
    const it = c.item, cat = c.cat, target = c.target;
    let okAny = false, destroyed = false;
    res.started++;
    while ((it.enh || 0) < target && (it.enh || 0) < MAX_ENH) {
      if ((S.scrolls[cat] || 0) <= 0) { res.short = true; break; }
      const r = doEnhance(it, { quiet: true, noSave: true, noRecalc: true, noOnline: true });
      if (!r.ok) break;
      res.steps++;
      if (cat === 'weapon') res.usedW++; else res.usedA++;
      if (r.success) okAny = true;
      else { destroyed = true; res.destroyed.push({ name: ITEM_BASE[it.base].name, rar: ITEM_BASE[it.base].rar, target: r.target }); break; }
    }
    if (destroyed) continue;
    if (okAny) {
      const b = ITEM_BASE[it.base];
      if ((it.enh || 0) >= target) res.completed++; else res.partial++;
      res.byRar[b.rar] = (res.byRar[b.rar] || 0) + 1;
      res.byKind[b.kind] = (res.byKind[b.kind] || 0) + 1;
    }
  }
  recalc(); clampVitals();
  res.after = statSnapshot();
  if (res.steps > 0) {
    addLog(`일괄 강화: ${res.steps}회 시도 · ${res.completed}개 완성${res.destroyed.length ? ` · 증발 ${res.destroyed.length}개` : ''} · 무기 주문서 ${res.usedW}장 · 방어구 주문서 ${res.usedA}장`, res.destroyed.length ? '#ff8a7a' : '#8fb8ff');
    if (res.destroyed.length) { sfx('enh_destroy'); vib([90, 50, 120]); hurtVig = Math.max(hurtVig, 0.7); }
    else { sfx('enh_ok'); vib([15, 30, 30]); goldFlash = Math.max(goldFlash, 0.4); }
    saveAll();
    if (typeof onlineSyncProfile === 'function') { try { onlineSyncProfile(); } catch (e) { } }
  } else sfx('deny');
  return res;
}

/* ---------- 마법인형 소환 (게임 골드 전용 · 일반~신화) ---------- */
function rollDoll() {
  const r = Math.random();
  let acc = 0, rar = 'normal';
  for (const k of RARITY_ORDER) {
    acc += DOLL_RATES[k] || 0;
    rar = k;
    if (r < acc) break;
  }
  const pool = DOLLS.filter(d => d.rar === rar);
  return pool[Math.floor(Math.random() * pool.length)] || DOLLS[0];
}
function ensureDollState() {
  if (!S.dolls || typeof S.dolls !== 'object') S.dolls = { owned: {}, active: null };
  if (!S.dolls.owned || typeof S.dolls.owned !== 'object') S.dolls.owned = {};
  if (S.dolls.active && (!DOLL_MAP[S.dolls.active] || !(S.dolls.owned[S.dolls.active] > 0))) S.dolls.active = null;
  return S.dolls;
}
function drawDolls(count) {
  count = count === 10 ? 10 : 1;
  const cost = count === 10 ? DOLL_COST10 : DOLL_COST;
  if ((S.gold || 0) < cost) { addLog('골드가 부족합니다.', '#d8a080'); sfx('deny'); return { ok: false, reason: 'gold', cost, results: [] }; }
  const ds = ensureDollState();
  S.gold -= cost;
  const results = [];
  for (let i = 0; i < count; i++) {
    const d = rollDoll();
    results.push(d);
    ds.owned[d.id] = (ds.owned[d.id] || 0) + 1;
  }
  const top = results.filter(d => d.rar === 'mythic');
  const leg = results.filter(d => d.rar === 'legendary');
  addLog(`마법인형 소환 ${count}회 (-${cost}G)${top.length ? ' — [신화] ' + top.map(d => d.name).join(', ') : leg.length ? ' — [전설] ' + leg.map(d => d.name).join(', ') : ''}`, top.length ? '#fb7185' : leg.length ? '#fbbf24' : '#d8ccb0');
  if (top.length) { sfx('enh_ok'); vib([25, 40, 60]); goldFlash = Math.max(goldFlash, 0.9); if (typeof uiShowBanner === 'function') uiShowBanner('[신화] ' + top[0].name + ' 등장!', '마법인형 소환', 2.2, RARITY.mythic.color); }
  else if (leg.length) { sfx('enh_ok'); vib([15, 30, 30]); goldFlash = Math.max(goldFlash, 0.5); }
  else sfx('item');
  saveAll();
  return { ok: true, cost, results };
}
function equipDoll(id) {
  const ds = ensureDollState();
  if (!DOLL_MAP[id] || !(ds.owned[id] > 0)) return false;
  ds.active = id;
  recalc(); clampVitals();
  addLog(`마법인형 「${DOLL_MAP[id].name}」 소환(동행)!`, RARITY[DOLL_MAP[id].rar].color);
  sfx('buff'); vib(12); saveAll();
  if (typeof onlineSyncProfile === 'function') { try { onlineSyncProfile(); } catch (e) { } }
  return true;
}
function unequipDoll() {
  const ds = ensureDollState();
  if (!ds.active) return false;
  const nm = DOLL_MAP[ds.active] ? DOLL_MAP[ds.active].name : '마법인형';
  ds.active = null; recalc(); clampVitals();
  addLog(`마법인형 「${nm}」 동행을 해제했습니다.`, '#b8a890');
  sfx('ui'); saveAll();
  return true;
}
function dismantleDollExtras(id) {
  const d = DOLL_MAP[id]; const ds = ensureDollState();
  if (!d || !(ds.owned[id] > 1)) return { ok: false, count: 0, gold: 0 };
  const extra = ds.owned[id] - 1;
  const gold = (DOLL_SELL[d.rar] || 0) * extra;
  ds.owned[id] = 1;
  S.gold += gold;
  addLog(`중복 마법인형 「${d.name}」 ${extra}개 분해 (+${gold}G)`, '#ffd166');
  sfx('coin'); saveAll();
  return { ok: true, count: extra, gold };
}

/* ---------- 파티클/이펙트 유틸 ---------- */
function addFloat(fx, fy, z, text, color, size, crit) {
  FLOATS.push({ fx: fx + (Math.random() - 0.5) * 0.3, fy: fy + (Math.random() - 0.5) * 0.3, z, text, color: color || '#fff', size: size || 14, crit: !!crit, life: 0.95, maxLife: 0.95 });
  if (FLOATS.length > 60) FLOATS.shift();
}
function spawnSparks(fx, fy, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.2;
    PARTS.push({ fx, fy, z: 18 + Math.random() * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 30 + Math.random() * 70, life: 0.22 + Math.random() * 0.22, maxLife: 0.44, color: color || '#ffe0a0', size: 2.5 + Math.random() * 2.5, grav: 220 });
  }
}
function spawnDust(fx, fy, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.3 + Math.random() * 0.8;
    PARTS.push({ fx, fy, z: 2 + Math.random() * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 12 + Math.random() * 16, life: 0.35 + Math.random() * 0.25, maxLife: 0.6, color: 'rgba(190,170,140,0.6)', size: 4 + Math.random() * 3, grav: 20 });
  }
}
function spawnWindTrail() {
  const back = (P.moveAngle || 0) + Math.PI + (Math.random() - 0.5) * 0.9;
  PARTS.push({ fx: P.fx + Math.cos(back) * 0.25, fy: P.fy + Math.sin(back) * 0.25, z: 4 + Math.random() * 22, vx: Math.cos(back) * 1.6, vy: Math.sin(back) * 1.6, vz: 10 + Math.random() * 12, life: 0.3 + Math.random() * 0.2, maxLife: 0.5, color: Math.random() < 0.5 ? 'rgba(120,245,185,0.8)' : 'rgba(200,255,225,0.7)', size: 3 + Math.random() * 2.5, grav: -8 });
}
function spawnPuff(fx, fy) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * 1.2;
    PARTS.push({ fx, fy, z: 6 + Math.random() * 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 20 + Math.random() * 20, life: 0.4 + Math.random() * 0.3, maxLife: 0.7, color: 'rgba(170,220,220,0.6)', size: 4 + Math.random() * 3, grav: -10 });
  }
}
function spawnHealSpark(color) {
  const a = Math.random() * Math.PI * 2, d = Math.random() * 0.4;
  PARTS.push({ fx: P.fx + Math.cos(a) * d, fy: P.fy + Math.sin(a) * d, z: 4 + Math.random() * 30, vx: 0, vy: 0, vz: 30 + Math.random() * 30, life: 0.45 + Math.random() * 0.3, maxLife: 0.75, color: color || '#9ff09a', size: 3 + Math.random() * 2.5, grav: -20 });
}
function spawnSoulBurst(m) {
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2, sp = 0.5 + Math.random() * 1.8;
    PARTS.push({ fx: m.fx, fy: m.fy, z: 10 + Math.random() * 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 30 + Math.random() * 60, life: 0.35 + Math.random() * 0.35, maxLife: 0.7, color: m.boss ? '#ffb070' : '#d8c8a8', size: 3 + Math.random() * 3, grav: 120 });
  }
}

/* ---------- 몬스터 AI ---------- */
function cancelWindup(m) {
  if (m.teleRef) { const i = TEL.indexOf(m.teleRef); if (i >= 0) TEL.splice(i, 1); m.teleRef = null; }
  if (m.state === 'windup' || m.state === 'dash' || m.state === 'slamgap') { m.state = 'recover'; m.stateT = 0.25; }
}
function removeTele(m) { if (m.teleRef) { const i = TEL.indexOf(m.teleRef); if (i >= 0) TEL.splice(i, 1); m.teleRef = null; } }
function moveToward(m, ang, spd, dt) { moveEnt(m, Math.cos(ang) * spd * dt, Math.sin(ang) * spd * dt); }
function spawnEnemyProj(kind, fx, fy, ang, spd, dmg) {
  PROJ.push({ kind, fx: fx + Math.cos(ang) * 0.4, fy: fy + Math.sin(ang) * 0.4, z: 22, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 2.2, from: 'enemy', dmg, r: 0.24, hitSet: null });
}
function startAttack(m, d, ang) {
  let def, kind;
  if (d.ai === 'slam') { def = d.tele; kind = 'slam'; m.slamFx = m.fx + Math.cos(ang) * (def.front || 0); m.slamFy = m.fy + Math.sin(ang) * (def.front || 0); }
  else if (d.ai === 'lunge') { def = d.tele; kind = 'dash'; }
  else if (d.ai === 'cone') { def = d.tele; kind = 'cone'; }
  else if (d.ai === 'archer') { def = d.tele; kind = 'archer'; }
  else if (d.ai === 'ghost') {
    const ox = m.fx, oy = m.fy;
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, dd = 1.5 + Math.random() * 0.4;
      const nx = P.fx + Math.cos(a) * dd, ny = P.fy + Math.sin(a) * dd;
      if (canStand(nx, ny, m.r)) { m.fx = nx; m.fy = ny; break; }
    }
    spawnPuff(ox, oy); spawnPuff(m.fx, m.fy);
    def = d.tele; kind = 'nova'; ang = Math.atan2(P.fy - m.fy, P.fx - m.fx);
    m.slamFx = m.fx; m.slamFy = m.fy;
  } else if (d.ai === 'bknight') {
    if (m.pat === 0) { def = d.tele; kind = 'cone'; } else { def = d.tele2; kind = 'dash'; }
    m.pat ^= 1;
  } else { def = d.tele || { shape: 'circle', r: 0.8, dur: 0.5, dmg: 1 }; kind = 'slam'; m.slamFx = m.fx; m.slamFy = m.fy; }
  m.curDef = def; m.curKind = kind; m.aimAng = ang;
  m.state = 'windup'; m.stateT = def.dur;
  m.cd = d.cd + Math.random() * 0.5;
  let tfx = m.fx, tfy = m.fy;
  if (kind === 'slam' || kind === 'nova') { tfx = m.slamFx; tfy = m.slamFy; }
  const tel = { shape: def.shape, fx: tfx, fy: tfy, ang, r: def.r || 0, half: def.half || 0, len: def.len || 0, wid: def.wid || 0, t: 0, dur: def.dur, owner: m, kind };
  TEL.push(tel); m.teleRef = tel;
}
function executeAttack(m, d) {
  removeTele(m);
  const k = m.curKind, def = m.curDef;
  if (k === 'slam') {
    const r = def.r;
    if (Math.hypot(P.fx - m.slamFx, P.fy - m.slamFy) < r + P.r * 0.35) {
      if (damagePlayer(m.atk * def.dmg, 'slam') && def.knock) pushPlayer(Math.atan2(P.fy - m.slamFy, P.fx - m.slamFx), def.knock);
    }
    FX.push({ type: 'ring', fx: m.slamFx, fy: m.slamFy, r, color: 'rgba(255,140,80,0.85)', fill: 'rgba(255,110,60,0.2)', t: 0, dur: 0.32 });
    spawnSparks(m.slamFx, m.slamFy, 8, '#ffb06a');
    shake = Math.max(shake, m.type === 'orc' ? 6.5 : 4.5);
    sfx('enemy_swing');
    m.state = 'recover'; m.stateT = 0.35;
  } else if (k === 'cone') {
    const dA = angDiff(Math.atan2(P.fy - m.fy, P.fx - m.fx), m.aimAng);
    const dd = Math.hypot(P.fx - m.fx, P.fy - m.fy);
    if (dd < def.r + P.r * 0.3 && Math.abs(dA) < def.half + 0.12) {
      if (damagePlayer(m.atk * def.dmg, 'cone') && def.knock) pushPlayer(Math.atan2(P.fy - m.fy, P.fx - m.fx), def.knock);
    }
    FX.push({ type: 'slash', fx: m.fx, fy: m.fy, ang: m.aimAng, r: def.r * 0.85, half: def.half, step: 0, t: 0, dur: 0.2, red: true });
    sfx('enemy_swing');
    if (d.ai === 'bknight' && !m.didFollow) {
      m.didFollow = true;
      const a2 = Math.atan2(P.fy - m.fy, P.fx - m.fx);
      m.aimAng = a2;
      m.curDef = { shape: 'cone', r: def.r, half: def.half, dur: 0.30, dmg: 1.0, knock: 2 };
      m.state = 'windup'; m.stateT = 0.30;
      const tel = { shape: 'cone', fx: m.fx, fy: m.fy, ang: a2, r: def.r, half: def.half, t: 0, dur: 0.30, owner: m, kind: 'cone' };
      TEL.push(tel); m.teleRef = tel;
      return;
    }
    m.didFollow = false;
    m.state = 'recover'; m.stateT = 0.3;
  } else if (k === 'dash') {
    m.dashX = Math.cos(m.aimAng); m.dashY = Math.sin(m.aimAng);
    m.dashSpeed = def.dashSpeed; m.dashT = def.len / def.dashSpeed; m.stateT = m.dashT;
    m.dashHit = false; m.dashMult = def.dmg; m.state = 'dash';
    sfx('enemy_swing');
  } else if (k === 'archer') {
    spawnEnemyProj('earrow', m.fx, m.fy, m.aimAng, def.projSpeed, m.atk * def.dmg);
    m.state = 'recover'; m.stateT = 0.3; sfx('bow');
  } else if (k === 'nova') {
    const dd = Math.hypot(P.fx - m.fx, P.fy - m.fy);
    if (dd < def.r + P.r * 0.35) damagePlayer(m.atk * def.dmg, 'nova');
    FX.push({ type: 'ring', fx: m.fx, fy: m.fy, r: def.r, color: 'rgba(150,220,220,0.85)', fill: 'rgba(120,200,210,0.18)', t: 0, dur: 0.34 });
    sfx('frost');
    m.state = 'recover'; m.stateT = 0.35;
  }
}
function updateMonster(m, dt) {
  if (m.dummy) {
    m.hitFlash = Math.max(0, m.hitFlash - dt);
    m.hp = Math.min(m.maxHp, m.hp + 800 * dt);
    m.face = Math.atan2(P.fy - m.fy, P.fx - m.fx);
    return;
  }
  if (m.dead) {
    m.deadT -= dt;
    if (m.deadT <= 0) {
      m.alive = false;
      if (m.spawnRec) { m.spawnRec.alive = null; m.spawnRec.timer = 6 + Math.random() * 5; }
    }
    return;
  }
  m.hitFlash = Math.max(0, m.hitFlash - dt);
  if (m.slowT > 0) m.slowT -= dt;
  if (Math.abs(m.kx) > 0.01 || Math.abs(m.ky) > 0.01) {
    moveEnt(m, m.kx * dt, m.ky * dt);
    const dec = Math.pow(0.0005, dt); m.kx *= dec; m.ky *= dec;
  }
  if (m.stunT > 0) { m.stunT -= dt; return; }
  const d = MONSTERS[m.type];
  const dx = P.fx - m.fx, dy = P.fy - m.fy, dist = Math.hypot(dx, dy), angToP = Math.atan2(dy, dx);
  if (m.boss) { updateBoss(m, dt, d, dist, angToP); return; }
  if (P.dead) {
    if (m.state === 'windup' || m.state === 'dash') cancelWindup(m);
    if (m.state === 'recover') { m.stateT -= dt; if (m.stateT <= 0) m.state = 'idle'; }
    return;
  }
  if (!m.aggro && dist < d.aggro) { m.aggro = true; if (m.cd > 0.5) m.cd = 0.5; }
  if (m.aggro && dist > d.aggro * 2.3) { m.aggro = false; cancelWindup(m); m.state = 'idle'; }
  const spd = d.spd * (m.slowT > 0 ? 0.45 : 1);
  switch (m.state) {
    case 'idle':
      m.face = angToP;
      if (m.aggro) m.state = 'chase';
      break;
    case 'chase': {
      m.face = angToP; m.cd -= dt;
      if (d.ai === 'archer') {
        if (dist < 2.6) moveToward(m, angToP + Math.PI + 0.3, spd, dt);
        else if (dist > 5.4) moveToward(m, angToP, spd, dt);
        else moveToward(m, angToP + Math.PI / 2 * m.strafeDir, spd * 0.5, dt);
        if (m.cd <= 0 && dist < d.atkRange && dist > 1.5) startAttack(m, d, angToP);
      } else if (d.ai === 'ghost') {
        if (dist > 1.8) moveToward(m, angToP, spd, dt);
        if (m.cd <= 0 && dist < 3.4) startAttack(m, d, angToP);
      } else {
        const stop = d.ai === 'lunge' ? 1.9 : (d.atkRange + 0.15);
        if (dist > stop) moveToward(m, angToP, spd, dt);
        if (m.cd <= 0 && dist <= d.atkRange + 0.5) startAttack(m, d, angToP);
      }
      break;
    }
    case 'windup':
      m.stateT -= dt;
      if (m.stateT <= 0) executeAttack(m, d);
      break;
    case 'recover':
      m.stateT -= dt;
      if (m.stateT <= 0) m.state = 'chase';
      break;
    case 'dash': {
      m.stateT -= dt;
      const px0 = m.fx, py0 = m.fy;
      moveEnt(m, m.dashX * m.dashSpeed * dt, m.dashY * m.dashSpeed * dt);
      if (!m.dashHit && Math.hypot(P.fx - m.fx, P.fy - m.fy) < P.r + m.r + 0.12) {
        m.dashHit = true;
        if (damagePlayer(m.atk * m.dashMult, 'dash') && d.ai === 'bknight') pushPlayer(Math.atan2(P.fy - m.fy, P.fx - m.fx), 2.5);
      }
      if (m.stateT <= 0 || (Math.abs(m.fx - px0) < 1e-4 && Math.abs(m.fy - py0) < 1e-4)) { m.state = 'recover'; m.stateT = 0.4; }
      break;
    }
  }
}
/* ---------- 보스: 성터의 군주 (2단계 패턴) ---------- */
function bossEnrage(m) {
  const bmeta = MONSTERS[m.type] || {};
  m.phase2 = true; m.enraged = true;
  cancelWindup(m);
  m.state = 'enrage'; m.stateT = 1.1;
  FX.push({ type: 'ring', fx: m.fx, fy: m.fy, r: 4.2, color: 'rgba(255,90,60,0.95)', fill: 'rgba(255,70,40,0.2)', t: 0, dur: 0.6 });
  FX.push({ type: 'burst', fx: m.fx, fy: m.fy, z: 24, r: 3.2, t: 0, dur: 0.5, color: 'rgba(255,80,50,0.55)' });
  shake = Math.max(shake, 12); sfx('roar'); vib([40, 40, 90]);
  if (typeof uiShowBanner === 'function') uiShowBanner(`${m.name} · 분노`, '2단계 — 내려찍기 연속과 어둠의 탄막', 2.2, '#ff7a5a');
  addLog(`${m.name}${josa(m.name, '이', '가')} 분노합니다! 공격이 거세집니다.`, '#ff8a6a');
}
function bossStartSlam(m, d, dur) {
  m.curKind = 'bslam'; m.curDef = { shape: 'circle', r: 1.95, dur, dmg: 1.3 };
  let tfx = P.fx, tfy = P.fy;
  if (!canStand(tfx, tfy, 0.1)) { tfx = P.fx; tfy = P.fy; }
  m.slamFx = tfx; m.slamFy = tfy; m.aimAng = Math.atan2(tfy - m.fy, tfx - m.fx);
  const tel = { shape: 'circle', fx: tfx, fy: tfy, r: 1.95, t: 0, dur, owner: m, kind: 'bslam' };
  TEL.push(tel); m.teleRef = tel;
  m.state = 'windup'; m.stateT = dur;
  addLog(`${m.name}${josa(m.name, '이', '가')} 대검을 치켜듭니다! 붉은 자리를 피하세요!`, '#ff9a7a');
  sfx('enemy_swing');
}
function bossStartCharge(m, d, ang) {
  m.curKind = 'bcharge'; m.curDef = { shape: 'line', len: 9.0, wid: 1.15, dur: 0.82, dmg: 1.3 };
  const tel = { shape: 'line', fx: m.fx, fy: m.fy, ang, len: 9.0, wid: 1.15, t: 0, dur: 0.82, owner: m, kind: 'bcharge' };
  TEL.push(tel); m.teleRef = tel; m.aimAng = ang;
  m.state = 'windup'; m.stateT = 0.82;
  addLog(`${m.name}${josa(m.name, '이', '가')} 돌진을 준비합니다! 옆으로 피하세요!`, '#ff9a7a');
  sfx('enemy_swing');
}
function bossStartBolts(m, d) {
  m.curKind = 'bbolts'; m.curDef = { shape: 'circle', r: 1.0, dur: 0.62 };
  const tel = { shape: 'circle', fx: m.fx, fy: m.fy, r: 1.0, t: 0, dur: 0.62, owner: m, kind: 'bbolts' };
  TEL.push(tel); m.teleRef = tel; m.aimAng = Math.atan2(P.fy - m.fy, P.fx - m.fx);
  m.state = 'windup'; m.stateT = 0.62;
  const bmeta = MONSTERS[m.type] || {};
  addLog(`${m.name}${josa(m.name, '이', '가')} ${bmeta.boltLog || '어둠의 기운을 모읍니다!'}`, '#d08aff');
  sfx('magic');
}
function bossExecute(m, d) {
  removeTele(m);
  const k = m.curKind;
  if (k === 'bslam') {
    if (Math.hypot(P.fx - m.slamFx, P.fy - m.slamFy) < 1.95 + P.r * 0.35) damagePlayer(m.atk * 1.3, 'bslam');
    FX.push({ type: 'ring', fx: m.slamFx, fy: m.slamFy, r: 1.95, color: 'rgba(255,120,70,0.9)', fill: 'rgba(255,90,40,0.25)', t: 0, dur: 0.4, lw: 4 });
    FX.push({ type: 'burst', fx: m.slamFx, fy: m.slamFy, z: 10, r: 2.2, t: 0, dur: 0.34, color: 'rgba(255,120,50,0.6)' });
    spawnSparks(m.slamFx, m.slamFy, 16, '#ffb06a');
    shake = Math.max(shake, 11); sfx('boom'); vib([25, 30, 25]);
    if (m.seq > 1) { m.seq--; m.state = 'slamgap'; m.stateT = 0.18; }
    else { m.state = 'recover'; m.stateT = 0.5; }
  } else if (k === 'bcharge') {
    m.dashX = Math.cos(m.aimAng); m.dashY = Math.sin(m.aimAng);
    m.dashSpeed = 10.8; m.stateT = 0.75; m.dashHit = false; m.dashMult = 1.3; m.state = 'dash';
    sfx('roar'); shake = Math.max(shake, 5);
  } else if (k === 'bbolts') {
    for (let i = 0; i < 12; i++) { const a = m.aimAng + i * (Math.PI * 2 / 12); spawnEnemyProj('dorb', m.fx, m.fy, a, 5.0, m.atk * 0.7); }
    for (let i = -1; i <= 1; i++) spawnEnemyProj('dorb', m.fx, m.fy, m.aimAng + i * 0.22, 6.4, m.atk * 0.8);
    sfx('magic');
    FX.push({ type: 'flash', fx: m.fx, fy: m.fy, z: 30, r: 4, color: 'rgba(200,90,120,0.5)', t: 0, dur: 0.25 });
    m.state = 'recover'; m.stateT = 0.45;
  }
}
function updateBoss(m, dt, d, dist, angToP) {
  const spdMul = (m.slowT > 0 ? 0.45 : 1) * (m.enraged ? 1.22 : 1);
  if (m.state === 'idle') {
    m.face = angToP;
    const hd = Math.hypot(m.homeX - m.fx, m.homeY - m.fy);
    if (hd > 0.4) moveToward(m, Math.atan2(m.homeY - m.fy, m.homeX - m.fx), d.spd * spdMul, dt);
    if (!P.dead && dist < d.aggro) {
      m.aggro = true; m.state = 'chase'; m.cd = 1.0;
      addLog(`${d.name}${josa(d.name, '이', '가')} 깨어났습니다!`, '#ff8a6a');
      sfx('roar'); vib([30, 50, 40]);
      if (typeof uiShowBanner === 'function') uiShowBanner(d.name, d.bossSub || '검은 성터의 지배자', 1.8, d.bossColor || '#ff9a7a');
    }
    return;
  }
  if (P.dead || dist > 16) {
    cancelWindup(m);
    m.aggro = false; m.state = 'idle'; m.hp = m.maxHp; m.phase2 = false; m.enraged = false; m.didFollow = false;
    return;
  }
  if (m.state === 'enrage') { m.stateT -= dt; if (m.stateT <= 0) { m.state = 'chase'; m.cd = 0.5; } return; }
  if (m.state === 'chase') {
    m.face = angToP; m.cd -= dt;
    if (dist > 2.4) moveToward(m, angToP, d.spd * spdMul, dt);
    if (m.cd <= 0) {
      const roll = Math.random();
      if (m.phase2 && roll < 0.30) bossStartBolts(m, d);
      else if (dist > 5.5 && roll < 0.72) bossStartCharge(m, d, angToP);
      else if (dist < 5.4) { m.seq = m.phase2 ? 3 : 1; bossStartSlam(m, d, 0.95); }
      else bossStartCharge(m, d, angToP);
    }
    return;
  }
  if (m.state === 'slamgap') { m.stateT -= dt; if (m.stateT <= 0) bossStartSlam(m, d, m.phase2 ? 0.72 : 0.82); return; }
  if (m.state === 'windup') { m.stateT -= dt; if (m.stateT <= 0) bossExecute(m, d); return; }
  if (m.state === 'dash') {
    m.stateT -= dt;
    const px0 = m.fx, py0 = m.fy;
    moveEnt(m, m.dashX * m.dashSpeed * dt, m.dashY * m.dashSpeed * dt);
    if (!m.dashHit && Math.hypot(P.fx - m.fx, P.fy - m.fy) < P.r + m.r + 0.28) { m.dashHit = true; damagePlayer(m.atk * m.dashMult, 'charge'); }
    if (m.stateT <= 0 || (Math.abs(m.fx - px0) < 1e-4 && Math.abs(m.fy - py0) < 1e-4)) { m.state = 'recover'; m.stateT = 0.55; }
    return;
  }
  if (m.state === 'recover') { m.stateT -= dt; if (m.stateT <= 0) { m.state = 'chase'; m.cd = m.phase2 ? 1.05 : 1.6; } return; }
}

/* ---------- 몬스터 분리 & 리스폰 ---------- */
function monsterSeparation(dt) {
  for (let i = 0; i < MON.length; i++) {
    const a = MON[i]; if (a.dead || a.dummy) continue;
    for (let j = i + 1; j < MON.length; j++) {
      const b = MON[j]; if (b.dead || b.dummy) continue;
      const dx = b.fx - a.fx, dy = b.fy - a.fy, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d < min && d > 0.001) {
        const push = (min - d) * 0.5 * Math.min(1, dt * 14);
        moveEnt(a, -dx / d * push, -dy / d * push);
        moveEnt(b, dx / d * push, dy / d * push);
      }
    }
  }
  // 플레이어 vs 몬스터 부드러운 밀어내기
  if (!P.dead && P.dodgeT <= 0) {
    for (const m of MON) {
      if (m.dead || m.dummy) continue;
      const dx = P.fx - m.fx, dy = P.fy - m.fy, d = Math.hypot(dx, dy), min = P.r + m.r;
      if (d < min && d > 0.001) moveEnt(P, dx / d * (min - d) * 0.6, dy / d * (min - d) * 0.6);
    }
  }
}
function updateSpawners(dt) {
  for (const st of zone.spawnState) {
    if (st.alive && !st.alive.alive) st.alive = null; // 제거된 참조 정리
    if (st.alive) continue;
    if (st.timer > 0) {
      st.timer -= dt;
      if (st.timer <= 0) spawnFromState(st, false);
    } else spawnFromState(st, false);
  }
  if (zone.bossState && !zone.bossState.alive) {
    zone.bossState.timer -= dt;
    if (zone.bossState.timer <= 0) {
      const bs = zone.boss;
      const bd = MONSTERS[bs.type] || MONSTERS.boss;
      if (Math.hypot(P.fx - bs.fx, P.fy - bs.fy) > 6) {
        spawnMonster(bs.type, bs.fx, bs.fy, scaledMonsterLv(bd.lv, zone.id), {});
        zone.bossState.alive = true;
        addLog(`${bd.name}${josa(bd.name, '이', '가')} 다시 깨어났습니다!`, '#ff8a6a');
        if (typeof uiShowBanner === 'function') uiShowBanner(bd.name, '어둠이 다시 몰려옵니다', 1.6, bd.bossColor || '#ff9a7a');
      } else zone.bossState.timer = 3;
    }
  }
  // 보스 전용 맵: 로스터 보스 개별 리스폰
  if (zone.bossStates) {
    for (let i = 0; i < zone.bossStates.length; i++) {
      const bst = zone.bossStates[i];
      if (bst.alive) continue;
      bst.timer -= dt;
      if (bst.timer <= 0) {
        const bs = zone.bossRoster[i]; const bd = MONSTERS[bs.type] || MONSTERS.boss;
        if (Math.hypot(P.fx - bs.fx, P.fy - bs.fy) > 6) {
          spawnMonster(bs.type, bs.fx, bs.fy, scaledMonsterLv(bd.lv, zone.id), { bossSlot: i });
          bst.alive = true;
          addLog(`${bd.name}${josa(bd.name, '이', '가')} 다시 깨어났습니다!`, '#ff8a6a');
        } else bst.timer = 2;
      }
    }
  }
}

/* ---------- 투사체 업데이트 ---------- */
function explodeFireball(pr) {
  const r = pr.aoe || 1.5, mult = pr.aoeMult || 1.7;
  FX.push({ type: 'burst', fx: pr.fx, fy: pr.fy, z: 14, r: r + 0.6, t: 0, dur: 0.4, color: 'rgba(255,130,45,0.65)' });
  FX.push({ type: 'ring', fx: pr.fx, fy: pr.fy, r, t: 0, dur: 0.35, color: 'rgba(255,170,80,0.9)', fill: 'rgba(255,120,40,0.2)', lw: 4 });
  spawnSparks(pr.fx, pr.fy, 16, '#ffb060');
  shake = Math.max(shake, 6); sfx('boom'); vib(14);
  let first = true;
  for (const m of MON) {
    if (m.dead || !m.alive) continue;
    const d = Math.hypot(m.fx - pr.fx, m.fy - pr.fy);
    if (d <= r + m.r) {
      hitMonster(m, m === pr.direct ? 1.7 : mult, { ang: Math.atan2(m.fy - pr.fy, m.fx - pr.fx), knock: 3.2, quiet: !first });
      first = false;
    }
  }
  hitstop = Math.max(hitstop, 0.05);
}
function updateProjectiles(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const pr = PROJ[i];
    pr.life -= dt;
    pr.fx += pr.vx * dt; pr.fy += pr.vy * dt;
    let dead = pr.life <= 0;
    if (solidTile(Math.floor(pr.fx), Math.floor(pr.fy))) {
      if (pr.kind === 'fireball' || pr.kind === 'bolt') { if (pr.kind === 'fireball') explodeFireball(pr); else { FX.push({ type: 'flash', fx: pr.fx, fy: pr.fy, z: 20, r: 0.7, color: 'rgba(160,190,255,0.45)', t: 0, dur: 0.16 }); } }
      dead = true;
    }
    if (!dead && pr.from === 'player') {
      if (!pr.hitSet) pr.hitSet = new Set();
      for (const m of MON) {
        if (m.dead || !m.alive || pr.hitSet.has(m.uid)) continue;
        if (Math.hypot(m.fx - pr.fx, m.fy - pr.fy) < m.r + pr.r + 0.05) {
          if (pr.kind === 'fireball') { pr.direct = m; pr.fx = m.fx; pr.fy = m.fy; explodeFireball(pr); dead = true; break; }
          else if (pr.kind === 'bolt') {
            hitMonster(m, pr.mult, { ang: Math.atan2(pr.vy, pr.vx), knock: 1.2, quiet: pr.hitSet.size > 0 });
            if (pr.aoe) { FX.push({ type: 'flash', fx: pr.fx, fy: pr.fy, z: 22, r: 0.5, color: 'rgba(150,190,255,0.4)', t: 0, dur: 0.14 }); for (const m2 of MON) { if (m2 === m || m2.dead || !m2.alive) continue; if (Math.hypot(m2.fx - pr.fx, m2.fy - pr.fy) < pr.aoe + m2.r) hitMonster(m2, pr.aoeMult, { ang: Math.atan2(m2.fy - pr.fy, m2.fx - pr.fx), knock: 0.6, quiet: true }); } }
            if (pr.hitSet.size === 0) { hitstop = Math.max(hitstop, 0.03); shake = Math.max(shake, 1.5); vib(6); }
            dead = true; break;
          } else {
            hitMonster(m, pr.mult, { ang: Math.atan2(pr.vy, pr.vx), knock: 0.8, quiet: pr.hitSet.size > 0 });
            if (pr.hitSet.size === 0) { hitstop = Math.max(hitstop, 0.025); shake = Math.max(shake, 1.2); vib(5); }
            pr.hitSet.add(m.uid); dead = true; break;
          }
        }
      }
    } else if (!dead && pr.from === 'enemy') {
      if (P.iframe <= 0 && !P.dead && Math.hypot(P.fx - pr.fx, P.fy - pr.fy) < P.r + pr.r + 0.08) {
        damagePlayer(pr.dmg, pr.kind); dead = true;
      }
    }
    if (dead) PROJ.splice(i, 1);
  }
}

/* ---------- 전리품 업데이트 (오토 루팅) ---------- */
function updateLoot(dt) {
  for (const l of LOOT) {
    if (!l.alive) continue;
    l.t += dt;
    // 1) 드롭 직후 0.35~0.5초: 바닥에 잠깐 튕기는 연출
    if (l.t < (l.hold || 0.4)) {
      const nfx = l.fx + l.vx * dt, nfy = l.fy + l.vy * dt;
      if (!solidTile(Math.floor(nfx), Math.floor(nfy))) { l.fx = nfx; l.fy = nfy; }
      const dec = Math.pow(0.03, dt); l.vx *= dec; l.vy *= dec;
      l.z += l.vz * dt; l.vz -= 300 * dt;
      if (l.z < 0) { l.z = 0; l.vz = 0; }
      continue;
    }
    if (P.dead) continue;
    const dx = P.fx - l.fx, dy = P.fy - l.fy;
    const d0 = Math.hypot(dx, dy);
    // 2) 오토 루팅: 모든 드롭이 플레이어 쪽으로 자석처럼 빨려 들어온다
    l.fly = true;
    l.spd = Math.min(26, (l.spd || 5.5) + 36 * dt);
    if (d0 > 0.0001) {
      const step = Math.min(d0, l.spd * dt);
      l.fx += dx / d0 * step; l.fy += dy / d0 * step;
    }
    l.z = Math.min(26, (l.z || 0) + 70 * dt); // 끌려가며 살짝 떠오름
    const d = Math.hypot(P.fx - l.fx, P.fy - l.fy);
    if (d <= 0.45) tryPickup(l);
  }
  for (let i = LOOT.length - 1; i >= 0; i--) if (!LOOT[i].alive) LOOT.splice(i, 1);
}
function updateParticles(dt) {
  for (let i = PARTS.length - 1; i >= 0; i--) {
    const p = PARTS[i];
    p.life -= dt;
    if (p.life <= 0) { PARTS.splice(i, 1); continue; }
    p.fx += p.vx * dt; p.fy += p.vy * dt;
    p.z += p.vz * dt; p.vz -= (p.grav || 0) * dt;
    if (p.z < 0) { p.z = 0; p.vz = 0; }
  }
}

/* ---------- 프레임 업데이트 ---------- */
function updatePlayerMove(dt) {
  if (P.dodgeT > 0) {
    P.dodgeT -= dt;
    moveEnt(P, P.dodgeDX * P.dodgeSpeed * dt, P.dodgeDY * P.dodgeSpeed * dt);
    if (Math.random() < dt * 24) spawnDust(P.fx, P.fy, 1);
    if (P.dodgeT <= 0) P.iframe = Math.min(P.iframe, 0.06);
    return;
  }
  const mv = getMoveVec();
  const mag = Math.hypot(mv.x, mv.y);
  if (mag > 0.08) {
    if (AUTO.on) autoManualOverride(0.75);
    P.moveDest = null; P.path = null; P.pendingInteract = null;
    const td = screenDirToTile(mv.x / mag, mv.y / mag);
    const sp = moveSpeedNow();
    const vx = td[0] * sp * Math.min(1, mag), vy = td[1] * sp * Math.min(1, mag);
    const k = 1 - Math.exp(-dt * 20);
    P.vx += (vx - P.vx) * k; P.vy += (vy - P.vy) * k;
    moveEnt(P, P.vx * dt, P.vy * dt);
    P.moveAngle = Math.atan2(td[1], td[0]);
    P.aimX = td[0]; P.aimY = td[1];
    P.moving = true; P.walkT += dt * (0.5 + mag * 0.5) * (sp / 3.6);
    if (P.buffs.moveHaste > 0 && Math.random() < dt * 22) spawnWindTrail();
  } else if (P.moveDest) {
    followPath(dt);
  } else if (AUTO.on && AUTO.moving && AUTO.manualT <= 0) {
    const ang = AUTO.moveAng + (AUTO.slideT > 0 ? AUTO.slideAng : 0);
    const sp = moveSpeedNow();
    const k = 1 - Math.exp(-dt * 20);
    P.vx += (Math.cos(ang) * sp - P.vx) * k; P.vy += (Math.sin(ang) * sp - P.vy) * k;
    const px0 = P.fx, py0 = P.fy;
    moveEnt(P, P.vx * dt, P.vy * dt);
    P.moveAngle = ang;
    if (!(P.target && P.target.alive && !P.target.dead)) { P.aimX = Math.cos(ang); P.aimY = Math.sin(ang); }
    P.moving = true; P.walkT += dt * (sp / 3.6);
    if (P.buffs.moveHaste > 0 && Math.random() < dt * 22) spawnWindTrail();
    if (Math.hypot(P.fx - px0, P.fy - py0) < sp * dt * 0.25) {
      AUTO.stuckT += dt;
      if (AUTO.stuckT > 0.35) { AUTO.stuckT = 0; AUTO.slideT = 0.55; AUTO.slideAng = (Math.random() < 0.5 ? 1 : -1) * 1.1; }
    } else AUTO.stuckT = 0;
  } else {
    P.vx *= Math.pow(0.0001, dt); P.vy *= Math.pow(0.0001, dt);
    P.moving = false;
  }
}
function updateCamera(dt) {
  const p = project(P.fx, P.fy);
  const ma = P.moveAngle || 0;
  const lookX = P.moving ? (Math.cos(ma) - Math.sin(ma)) * 12 : 0;
  const lookY = P.moving ? (Math.cos(ma) + Math.sin(ma)) * 6 : 0;
  const k = 1 - Math.exp(-dt * 8);
  camWX += (p[0] + lookX - camWX) * k;
  camWY += (p[1] + lookY - camWY) * k;
  updateShake(dt);
  if (hurtVig > 0) hurtVig = Math.max(0, hurtVig - dt * 2.2);
  if (goldFlash > 0) goldFlash = Math.max(0, goldFlash - dt * 2);
  const halfW = (view.w / 2) / view.zoom, halfH = (view.h / 2) / view.zoom;
  const minX = 16, maxX = (zone.w + zone.h) * TILE_W / 2 + 80;
  if (maxX - minX > halfW * 2) camWX = clamp(camWX, minX + halfW, maxX - halfW); else camWX = (minX + maxX) / 2;
  const minY = 0, maxY = (zone.w + zone.h) * TILE_H / 2 + 56;
  if (maxY - minY > halfH * 2) camWY = clamp(camWY, minY + halfH, maxY - halfH); else camWY = (minY + maxY) / 2;
}
function updateShake(dt) {
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 34);
    const a = Math.random() * Math.PI * 2;
    shakeX = Math.cos(a) * shake; shakeY = Math.sin(a) * shake * 0.7;
  } else { shakeX = 0; shakeY = 0; }
}
function update(dt) {
  gTime += dt;
  if (P.potionCd > 0) P.potionCd -= dt;
  if (P.atkT > 0) P.atkT -= dt;
  if (P.comboT > 0) { P.comboT -= dt; if (P.comboT <= 0) P.chain = 0; }
  if (P.dodgeCd > 0) P.dodgeCd -= dt;
  if (P.iframe > 0) P.iframe -= dt;
  if (P.hurtFlash > 0) P.hurtFlash -= dt;
  for (let i = 0; i < 3; i++) if (P.skillCd[i] > 0) P.skillCd[i] -= dt;
  if (P.attackAnim) { P.attackAnim.t += dt; if (P.attackAnim.t >= P.attackAnim.dur) P.attackAnim = null; }
  for (const k in P.buffs) {
    if (P.buffs[k] > 0) {
      P.buffs[k] = Math.max(0, P.buffs[k] - dt);
      if (P.buffs[k] <= 0) {
        if (k === 'transform') {
        const endedTf = activeTransform();
        const tname = endedTf ? endedTf.name : '변신';
        P.transformKey = null;
        recalc(); clampVitals();
        addLog(`${tname} 변신의 효과가 사라졌습니다.`, '#b8a890');
        if (typeof saveAllSoon === 'function') { try { saveAllSoon(); } catch (e) { } }
        if (typeof pushPresence === 'function') { try { pushPresence(); } catch (e) { } }
      } else if (k === 'command') {
        recalc(); clampVitals();
        addLog('지휘의 함성 효과가 사라졌습니다.', '#b8a890');
      } else {
        const endMsg = k === 'haste' ? '가속 물약의 효과가 사라졌습니다.'
          : k === 'moveHaste' ? '이동 가속 물약의 효과가 사라졌습니다.'
          : '공격 가속 물약의 효과가 사라졌습니다.';
        addLog(endMsg, '#b8a890');
      }
      }
    }
  }
  if (Math.abs(P.pushX) > 0.01 || Math.abs(P.pushY) > 0.01) {
    moveEnt(P, P.pushX * dt, P.pushY * dt);
    const dec = Math.pow(0.001, dt); P.pushX *= dec; P.pushY *= dec;
  }
  if (P.staminaDelay > 0) P.staminaDelay -= dt; else P.stamina = Math.min(100, P.stamina + 28 * dt);
  if (!P.dead) {
    const satBefore = S.satiety;
    S.satiety = Math.max(0, S.satiety - dt * (zone.safe ? 0.012 : 0.05));
    if (satBefore > 20 && S.satiety <= 20) addLog('배가 고픕니다. 구운 고기를 먹어야 합니다.', '#e0b070');
    if (satBefore > 0 && S.satiety <= 0) addLog('굶주림으로 자연 회복이 멈췄습니다.', '#e08a6a');
    if (gTime - (P.lastSatSave || 0) > 20) { P.lastSatSave = gTime; saveAll(); }
  }
  if (!P.dead) {
    if (AUTO.on) updateAuto(dt);
    updatePlayerMove(dt);
    if (attackHeldNow() && P.atkT <= 0 && P.dodgeT <= 0) tryPlayerAttack();
    if (P.volley) {
      P.volley.t -= dt; P.volley.acc -= dt;
      if (P.volley.acc <= 0) {
        P.volley.acc = 0.092;
        const tgt = P.target && P.target.alive && !P.target.dead ? P.target : nearestMonster(9);
        const ang = tgt ? Math.atan2(tgt.fy - P.fy, tgt.fx - P.fx) : Math.atan2(P.aimY, P.aimX);
        fireArrow(ang + (Math.random() - 0.5) * 0.09, 0.62);
        sfx('bow');
      }
      if (P.volley.t <= 0) P.volley = null;
    }
  }
  for (const m of MON) updateMonster(m, dt);
  monsterSeparation(dt);
  updateSpawners(dt);
  updateProjectiles(dt);
  for (const tl of TEL) tl.t += dt;
  updateLoot(dt);
  updateParticles(dt);
  for (let i = FLOATS.length - 1; i >= 0; i--) { FLOATS[i].life -= dt; FLOATS[i].z += dt * 9; if (FLOATS[i].life <= 0) FLOATS.splice(i, 1); }
  for (let i = FX.length - 1; i >= 0; i--) { FX[i].t += dt; if (FX[i].t >= FX[i].dur) FX.splice(i, 1); }
  for (let i = MON.length - 1; i >= 0; i--) {
    if (!MON[i].alive) { if (P.target === MON[i]) P.target = null; MON.splice(i, 1); }
  }
  // 회복 샘터
  if (zone.fountain && !P.dead) {
    const d = Math.hypot(P.fx - zone.fountain.fx, P.fy - zone.fountain.fy);
    if (d < 1.9) {
      if (P.hp < ST.maxHp) { P.hp = Math.min(ST.maxHp, P.hp + ST.maxHp * 0.14 * dt); P.mp = Math.min(ST.maxMp, P.mp + ST.maxMp * 0.10 * dt); if (Math.random() < dt * 6) spawnHealSpark('#a8e8f0'); }
      if (!P.fountainLogged) { P.fountainLogged = true; addLog('회복의 샘터에서 생기가 솟아납니다.', '#bfe8ee'); }
    } else if (d > 2.6) P.fountainLogged = false;
  }
  // 자연 회복
  if (!P.dead && gTime - P.lastCombatT > 5) {
    const okRegen = S.satiety > 0;
    if (okRegen) P.hp = Math.min(ST.maxHp, P.hp + ST.hpRegen * dt);
    P.mp = Math.min(ST.maxMp, P.mp + ST.mpRegen * dt * (okRegen ? 1 : 0.35));
  }
  updateInteraction();
  updateCamera(dt);
  // 동료(온라인) 보간
  if (typeof onlinePeersTick === 'function') { try { onlinePeersTick(dt); } catch (e) { } }
}
function attackHeldNow() { return attackTouchHeld || attackKeyHeld; }

/* ---------- 캔버스 크기/줌 · 절전(저발열) 설정 ---------- */
function powerSaveOn() { return !!(S && S.powerSave); }
function renderDprCap() { return powerSaveOn() ? 1.0 : 1.25; }
function setPowerSave(on) {
  S.powerSave = !!on;
  lsSet(KEYS.powerSave, S.powerSave ? '1' : '0');
  resizeCanvas();
  if (typeof updatePowerBtn === 'function') updatePowerBtn();
  addLog(S.powerSave ? '절전(저발열) 모드 켜짐 · 24fps · 해상도 낮춤 · 장식 이펙트 최소화' : '절전 모드 꺼짐 · 30fps · 선명한 화면 · 이펙트 전체', '#cfe0b0');
  saveAll();
}
function resizeCanvas() {
  const canvas = document.getElementById('gameCanvas');
  if (!canvas) return;
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(renderDprCap(), window.devicePixelRatio || 1);
  view.w = W; view.h = H; view.dpr = dpr;
  view.zoom = clamp(Math.min(W / 430, H / 600), 0.72, 1.5);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  if (!ctx) ctx = canvas.getContext('2d');
  const mm = document.getElementById('minimap');
  if (mm && !miniCtx) miniCtx = mm.getContext('2d');
}

/* ---------- 입력 ---------- */
function screenToWorld(clientX, clientY) {
  const px = clientX, py = clientY;
  const wx = (px - view.w / 2) / view.zoom + camWX - shakeX;
  const wy = (py - view.h / 2) / view.zoom + camWY - shakeY;
  const u = wx - OX, v = wy - OY;
  return { fx: u / 64 + v / 32, fy: -u / 64 + v / 32, wx, wy };
}
function handleWorldTap(clientX, clientY) {
  if (P.dead) return;
  if (typeof modalIsOpen === 'function' && modalIsOpen()) return;
  if (AUTO.on) autoManualOverride(2.2);
  const w = screenToWorld(clientX, clientY);
  // 1) 몬스터 탭 → 타깃 고정(+ 사거리 안이면 한 번 공격)
  let bestM = null, bestD = 1e9;
  for (const m of MON) {
    if (m.dead || !m.alive) continue;
    const [mx, my] = project(m.fx, m.fy);
    const d = Math.hypot(w.wx - mx, (w.wy - (my - 18)) * 0.72);
    const lim = m.boss ? 64 : 36;
    if (d < lim && d < bestD) { bestD = d; bestM = m; }
  }
  if (bestM) {
    P.target = bestM; P.moveDest = null; P.path = null; P.pendingInteract = null;
    sfx('ui');
    const reach = classReach(S.cls);
    if (Math.hypot(bestM.fx - P.fx, bestM.fy - P.fy) - bestM.r <= reach) tryPlayerAttack();
    else addLog(`${bestM.name}${josa(bestM.name, '을', '를')} 대상으로 고정했습니다. 가까이 다가가 공격하세요.`, '#e8d8b0');
    return;
  }
  // 2) NPC 탭 → 이동 후 대화
  for (const n of zone.npcs) {
    const [nx, ny] = project(n.fx, n.fy);
    if (Math.hypot(w.wx - nx, (w.wy - (ny - 18)) * 0.72) < 44) {
      const ang = Math.atan2(P.fy - n.fy, P.fx - n.fx);
      const fx = n.fx + Math.cos(ang) * 1.15, fy = n.fy + Math.sin(ang) * 1.15;
      P.target = null; P.pendingInteract = 'npc:' + n.id;
      setMoveDest(canStand(fx, fy, P.r) ? fx : n.fx, canStand(fx, fy, P.r) ? fy : n.fy);
      updateInteraction();
      if (currentInteract && currentInteract.key === P.pendingInteract) triggerInteract(currentInteract);
      return;
    }
  }
  // 3) 포탈 탭 → 이동 후 이동
  for (const p of zone.portals) {
    if (p.hidden) continue;
    const [px, py] = project(p.fx, p.fy);
    if (Math.hypot((w.wx - px) * 0.75, w.wy - py) < 42) {
      P.target = null; P.pendingInteract = 'portal:' + p.id;
      setMoveDest(p.fx, p.fy);
      updateInteraction();
      if (currentInteract && currentInteract.key === P.pendingInteract) triggerInteract(currentInteract);
      return;
    }
  }
  // 4) 땅 탭 → 이동
  P.target = null; P.pendingInteract = null;
  setMoveDest(w.fx, w.fy);
  sfx('ui');
}
function setupInput() {
  const canvas = document.getElementById('gameCanvas');
  // 캔버스 탭 (이동/타깃)
  let tap = null;
  canvas.addEventListener('pointerdown', (ev) => {
    audioInit();
    tap = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now() };
  });
  canvas.addEventListener('pointerup', (ev) => {
    if (!tap || tap.id !== ev.pointerId) return;
    const dx = ev.clientX - tap.x, dy = ev.clientY - tap.y, dtm = performance.now() - tap.t;
    tap = null;
    if (dx * dx + dy * dy < 14 * 14 && dtm < 400) handleWorldTap(ev.clientX, ev.clientY);
  });
  canvas.addEventListener('pointercancel', () => { tap = null; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // 조이스틱
  const zoneEl = document.getElementById('joyZone');
  const base = document.getElementById('joyBase'), knob = document.getElementById('joyKnob');
  let jid = null;
  const resetJoy = () => {
    jid = null; joy.active = false; joy.dx = 0; joy.dy = 0;
    base.classList.remove('active');
    base.style.left = ''; base.style.top = '';
    knob.style.transform = 'translate(-50%,-50%)';
  };
  zoneEl.addEventListener('pointerdown', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    audioInit();
    if (jid !== null) return;
    jid = ev.pointerId; joy.id = jid;
    try { zoneEl.setPointerCapture(ev.pointerId); } catch (e) { }
    const r = zoneEl.getBoundingClientRect();
    const lx = clamp(ev.clientX - r.left, 66, Math.max(66, r.width - 26));
    const ly = clamp(ev.clientY - r.top, 66, Math.max(66, r.height - 26));
    joy.bx = lx; joy.by = ly;
    base.style.left = lx + 'px'; base.style.top = ly + 'px';
    base.classList.add('active');
    joy.active = true; joy.dx = 0; joy.dy = 0;
    if (P.moveDest) { P.moveDest = null; P.path = null; P.pendingInteract = null; }
  });
  zoneEl.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== jid) return;
    ev.preventDefault();
    const r = zoneEl.getBoundingClientRect();
    let dx = (ev.clientX - r.left) - joy.bx, dy = (ev.clientY - r.top) - joy.by;
    const len = Math.hypot(dx, dy), R = 48;
    if (len > R) { dx = dx / len * R; dy = dy / len * R; }
    let nx = dx / R, ny = dy / R;
    if (Math.hypot(nx, ny) < 0.14) { nx = 0; ny = 0; }
    joy.dx = nx; joy.dy = ny;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const jup = (ev) => { if (ev.pointerId === jid) resetJoy(); };
  zoneEl.addEventListener('pointerup', jup);
  zoneEl.addEventListener('pointercancel', jup);
  zoneEl.addEventListener('lostpointercapture', jup);

  // 공격 (홀드 콤보)
  const btnAtk = document.getElementById('btnAttack');
  const atkDown = (ev) => { ev.preventDefault(); audioInit(); attackTouchHeld = true; tryPlayerAttack(); };
  const atkUp = (ev) => { attackTouchHeld = false; };
  btnAtk.addEventListener('pointerdown', atkDown);
  btnAtk.addEventListener('pointerup', atkUp);
  btnAtk.addEventListener('pointercancel', atkUp);
  btnAtk.addEventListener('pointerleave', atkUp);
  // 회피
  document.getElementById('btnDodge').addEventListener('pointerdown', (ev) => { ev.preventDefault(); doDodge(); });
  // 스킬
  for (let i = 0; i < 3; i++) {
    const b = document.getElementById('btnSkill' + i);
    if (b) b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); useSkill(i); });
  }
  // 퀵슬롯
  document.querySelectorAll('.qslot').forEach((el) => {
    const qi = parseInt(el.dataset.q, 10);
    const q = (typeof QUICK_SLOTS !== 'undefined') ? QUICK_SLOTS[qi] : null;
    if (q && q.kind === 'scroll' && q.key === 'transform') {
      // 변신 주문서는 선택 모달을 여는 버튼이므로 pointerdown이 아니라 click에서 한 번만 연다.
      // (pointerdown에서 모달을 열면 같은 탭의 뒤따르는 click이 방금 열린 모달의 변신 카드에 떨어져
      //  한 번 눌렀는데 주문서가 소비되고 변신이 적용되는 중복 반응이 일어난다.)
      el.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); audioInit(); useQuick(qi); });
    } else {
      el.addEventListener('pointerdown', (ev) => { ev.preventDefault(); audioInit(); useQuick(qi); });
    }
  });
  // 키보드
  window.addEventListener('keydown', (ev) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10'].includes(ev.code)) ev.preventDefault();
    if (!running) return;
    if (ev.repeat) return;
    keys[ev.code] = true;
    if (typeof modalIsOpen === 'function' && modalIsOpen()) {
      if (ev.code === 'Escape' && typeof closeModal === 'function') closeModal();
      return;
    }
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    audioInit();
    if (ev.code === 'Space' || ev.code === 'KeyJ') { attackKeyHeld = true; tryPlayerAttack(); }
    else if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight' || ev.code === 'KeyK') doDodge();
    else if (ev.code === 'KeyU') useSkill(0);
    else if (ev.code === 'KeyI') useSkill(1);
    else if (ev.code === 'KeyO') useSkill(2);
    else if (/^F([1-9]|10)$/.test(ev.code)) useQuick(parseInt(ev.code.slice(1), 10) - 1);
    else if (ev.code === 'KeyB') { if (typeof openBag === 'function') openBag(); }
    else if (ev.code === 'KeyC') { if (typeof toggleChat === 'function') toggleChat(); }
    else if (ev.code === 'KeyT') toggleAuto();
  });
  window.addEventListener('keyup', (ev) => {
    keys[ev.code] = false;
    if (ev.code === 'Space' || ev.code === 'KeyJ') attackKeyHeld = false;
  });
  window.addEventListener('blur', () => { keys = {}; attackKeyHeld = false; attackTouchHeld = false; });
  window.addEventListener('resize', () => { resizeCanvas(); });
}

/* ---------- 게임 시작 ---------- */
function startNewGame(clsId) {
  const c = CLASSES[clsId];
  if (!c) return;
  S.cls = clsId; S.level = 1; S.exp = 0; S.gold = 120; S.map = 'town';
  S.potions = { red: 3, orange: 0, blue: 0, haste: 0, meat: 2, move_haste: 1, atk_haste: 1 };
  S.scrolls = { weapon: 1, armor: 0, teleport: 2, return: 1, transform: 0 };
  S.stats = Object.assign({}, c.stats); S.statPoints = 0;
  S.satiety = 100; S.alignment = 0; S.bossKills = 0; S.bestZone = 0; S.kills = 0;
  S.inventory = [];
  S.dolls = { owned: {}, active: null };
  S.weapon = { uid: uidSeq++, kind: 'weapon', base: c.starterWeapon, cls: clsId, enh: 0 };
  S.armor = { uid: uidSeq++, kind: 'armor', base: 'a1', cls: 'any', enh: 0 };
  S.shirt = null; S.gloves = null; S.cloak = null; S.ring1 = null; S.ring2 = null; S.amulet = null;
  P.cls = clsId; P.buffs = { haste: 0, transform: 0, moveHaste: 0, atkHaste: 0, command: 0 }; P.transformKey = null; P.skillCd = [0, 0, 0]; P.dead = false; P.stamina = 100;
  recalc();
  P.hp = ST.maxHp; P.mp = ST.maxMp;
  saveAll();
  try { if (typeof resetActiveSlotAfterNewGame === 'function') resetActiveSlotAfterNewGame(); } catch (e) { }
}
function continueGame() {
  if (!S.cls) return false;
  // loadAll에서 복원한 변신 상태는 유지하고, 물약 버프·스킬 쿨만 초기화한다
  const tfKey = (P.transformKey && TRANSFORMS[P.transformKey] && P.buffs && P.buffs.transform > 0) ? P.transformKey : null;
  const tfRemain = tfKey ? P.buffs.transform : 0;
  P.cls = S.cls; P.buffs = { haste: 0, transform: tfRemain, moveHaste: 0, atkHaste: 0, command: 0 }; P.transformKey = tfKey; P.skillCd = [0, 0, 0]; P.dead = false; P.stamina = 100;
  recalc(); clampVitals();
  P.hp = Math.max(1, P.hp);
  return true;
}
function beginPlay() {
  running = true;
  resizeCanvas();
  // 첫 프레임을 먼저 띄우도록 바닥 캔버스는 유휴 시간에 만든다 (loadZone → scheduleGroundBuild)
  loadZone(S.map || 'town', null, { deferGround: true });
  addLog(`${CLASSES[S.cls].name}의 모험이 시작됩니다.`, '#e8d8b0');
  if (typeof uiOnPlayStart === 'function') uiOnPlayStart();
  // 온라인 채팅·레이드·접속자 폴링은 첫 프레임 뒤로 미뤄 시작 렉을 막는다
  if (typeof onlineOnPlayStart === 'function') {
    requestAnimationFrame(() => setTimeout(() => { try { onlineOnPlayStart(); } catch (e) { } }, 40));
  }
}

/* ---------- 메인 루프 ----------
   발열 절감: 기본 30fps 상한(절전 모드 24fps), 화면이 숨겨지면(document.hidden) 루프 정지,
   모달이 열려 있는 동안에는 월드 렌더를 건너뛴다. */
const FPS_NORMAL = 30, FPS_POWER = 24;
let lastTs = 0, lastRenderTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (typeof document !== 'undefined' && document.hidden) { lastTs = ts / 1000; return; }
  const minGap = 1000 / (powerSaveOn() ? FPS_POWER : FPS_NORMAL);
  if (lastRenderTs && ts - lastRenderTs < minGap - 2) return;
  lastRenderTs = ts;
  if (!running) { lastTs = ts / 1000; return; }
  const now = ts / 1000;
  let dt = now - lastTs; lastTs = now;
  if (!(dt > 0)) dt = 0.016;
  dt = Math.min(0.05, dt);
  if (typeof modalIsOpen === 'function' && modalIsOpen()) {
    updateShake(dt * 0.5);
    // 모달이 월드 화면을 가리므로 뒤쪽 월드 렌더는 생략한다(상단 HUD·배너만 갱신)
    if (typeof uiFrame === 'function') uiFrame(dt);
    return;
  }
  if (hitstop > 0) {
    hitstop -= dt;
    updateShake(dt);
    if (hurtVig > 0) hurtVig = Math.max(0, hurtVig - dt * 2.2);
    render();
    if (typeof uiFrame === 'function') uiFrame(dt);
    return;
  }
  update(dt);
  render();
  if (typeof uiFrame === 'function') uiFrame(dt);
}
let loopStarted = false;
function startLoop() {
  if (loopStarted) return;
  loopStarted = true;
  requestAnimationFrame(frame);
}

/* ---------- 저장 디바운스(쓰로틀) ---------- */
/* 전투 중 픽업·처치마다 전체 상태를 쓰지 않도록 0.7초에 한 번만 저장한다. (pagehide/숨김 시 flush) */
let saveTimer = null;
function saveAllSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveAll(false); }, 700);
}
function flushSaveSoon() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  saveAll();
}
