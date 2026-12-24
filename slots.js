'use strict';
/* ============================================================
   검은 성터 연대기 — 다캐릭터 슬롯 (최대 4) + 동시 육성(백그라운드 자동 사냥)
   · 슬롯 1은 기존 저장 키(dark_ruin_rpg_*)를 그대로 사용한다 (기존 저장값 무손실).
   · 슬롯 2~4는 dark_ruin_rpg_s2_* 처럼 접두어가 붙은 독립 키에 저장한다 (골드·장비·가방·인형·변신·자동팔기 모두 슬롯별 독립).
   · 활성(메인) 슬롯이 아닌 "동시 육성 ON" 슬롯들은 1.5초마다 가벼운 수식 시뮬레이션으로 경험치·골드·아이템을
     획득한다. 캔버스에 따로 그리지 않으며(발열 최소), 저장 쓰기도 5초에 한 번으로 묶는다.
   ============================================================ */

const SLOT_BG_TICK_MS = 1500;    // 백그라운드 동시 육성 계산 주기
const SLOT_BG_WRITE_MS = 5000;   // 백그라운드 슬롯 저장 쓰기 주기 (모바일 저장 부담 최소화)
const SLOT_HUNT_ZONES = ['meadow', 'dungeon1', 'dungeon2', 'wasteland', 'frostfield', 'lavacave', 'abyss'];
let SLOTS_META = { v: 1, active: 1, slots: {} };
const SLOT_BG = {};              // n -> { st, inv, invDirty, dirty, killAcc, maxUid, keptN }
const SLOT_OFFLINE_RESULTS = []; // 부팅/복귀 시 동시 육성 슬롯 정산 결과 (오프라인 정산 모달에 표시)
let slotBgTimer = null;
let slotBgLastWrite = 0;
let slotsMetaDirty = false;
let slotActiveTrack = null;      // 활성 슬롯의 세션 획득 추적용 스냅샷
let slotsBooted = false;

/* ---------- 메타 ---------- */
function getSlotMeta(n, create) {
  let m = SLOTS_META.slots[n];
  if (!m && create) {
    m = SLOTS_META.slots[n] = { huntOn: false, zone: '', lastTs: 0, hpPct: 100, sess: { exp: 0, gold: 0, kills: 0, items: 0, sold: 0, startTs: 0 } };
  }
  if (m && !m.sess) m.sess = { exp: 0, gold: 0, kills: 0, items: 0, sold: 0, startTs: 0 };
  return m;
}
function resetSlotSess(m, now) {
  if (!m) return;
  m.sess = { exp: 0, gold: 0, kills: 0, items: 0, sold: 0, startTs: now || Date.now() };
}
function saveSlotsMetaNow() {
  try { SLOTS_META.active = activeSlot; lsSetRaw(SLOTS_META_KEY, JSON.stringify(SLOTS_META)); } catch (e) { }
  slotsMetaDirty = false;
}
function slotExists(n) {
  const cls = lsGetRaw(slotKey(KEYS.cls, n));
  return !!(cls && CLASSES[cls]);
}
function firstExistingSlot() {
  for (let n = 1; n <= SLOT_MAX; n++) if (slotExists(n)) return n;
  return 0;
}
function clearSaveMirror() {
  try { for (const k in SAVE_MIRROR) delete SAVE_MIRROR[k]; } catch (e) { }
  try { if (typeof invWriteTimer !== 'undefined' && invWriteTimer) { clearTimeout(invWriteTimer); invWriteTimer = null; } } catch (e) { }
  try { invLastWrite = 0; } catch (e) { }
}
function getNickOfSlot(n) {
  let v = null;
  try { v = localStorage.getItem(slotKey(NICK_KEY, n)); } catch (e) { }
  v = normalizeNick(v).slice(0, NICK_MAX);
  return v || NICK_DEFAULT;
}
function recommendZoneForSlot(lv) {
  lv = lv || 1;
  if (lv < 10) return 'meadow';
  if (lv < 22) return 'dungeon1';
  if (lv < 36) return 'dungeon2';
  if (lv < 60) return 'wasteland';
  if (lv < 90) return 'frostfield';
  if (lv < 130) return 'lavacave';
  return 'abyss';
}
function isHuntZone(zid) { return SLOT_HUNT_ZONES.indexOf(zid) >= 0; }

/* ---------- 초기화 (uiBoot에서 loadAll보다 먼저 호출) ---------- */
function initSlots() {
  let m = null;
  try { const raw = lsGetRaw(SLOTS_META_KEY); m = raw ? JSON.parse(raw) : null; } catch (e) { m = null; }
  if (!m || typeof m !== 'object') m = {};
  if (!m.slots || typeof m.slots !== 'object') m.slots = {};
  m.v = 1;
  SLOTS_META = m;
  let act = Math.round(numOr(m.active, 1));
  if (!(act >= 1 && act <= SLOT_MAX) || !slotExists(act)) act = slotExists(1) ? 1 : (firstExistingSlot() || 1);
  activeSlot = act;
  m.active = act;
  // 활성 슬롯 메타 기본값 준비
  const am = getSlotMeta(act, true);
  if (!am.sess.startTs) am.sess.startTs = Date.now();
  if (!am.lastTs) am.lastTs = Date.now();
  slotActiveTrack = null;
  return SLOTS_META;
}

/* ---------- 활성 슬롯 메타 동기화 (saveAll / saveAutoState에서 호출) ---------- */
function syncActiveSlotMeta() {
  if (!S || !S.cls || typeof SLOTS_META === 'undefined') return;
  const m = getSlotMeta(activeSlot, true);
  const hasZone = !!(typeof zone !== 'undefined' && zone && zone.id);
  // 활성 슬롯: 자동 사냥 ON 여부와 현재 지역을 그대로 메타에 반영 (메인 화면 자동 사냥 상태 복원용)
  m.huntOn = !!(typeof AUTO !== 'undefined' && AUTO.on && !P.dead);
  if (hasZone) m.zone = zone.id;
  if (ST && ST.maxHp > 0) m.hpPct = Math.round(clamp(P.hp / ST.maxHp, 0, 1) * 100);
  // 활성 슬롯은 백그라운드 계산 대상이 아니므로 기준 시각을 지금으로 유지
  m.lastTs = Date.now();
  slotsMetaDirty = true;
}

/* ---------- 슬롯 상태 읽기 (백그라운드 시뮬레이션용) ---------- */
function readSlotState(n) {
  const g = (k) => lsGetRaw(slotKey(k, n));
  const cls = g(KEYS.cls);
  if (!cls || !CLASSES[cls]) return null;
  const c = CLASSES[cls];
  const st = {
    slot: n, cls, name: c.name,
    level: clamp(Math.round(numOr(g(KEYS.level), 1)), 1, MAX_LEVEL),
    exp: Math.max(0, numOr(g(KEYS.exp), 0)),
    gold: Math.max(0, Math.round(numOr(g(KEYS.gold), 0))),
    stats: Object.assign({}, c.stats),
    statPoints: Math.max(0, Math.round(numOr(g(KEYS.statPoints), 0))),
    kills: Math.max(0, Math.round(numOr(g(KEYS.kills), 0))),
    alignment: Math.round(numOr(g(KEYS.alignment), 0)),
    bossKills: Math.max(0, Math.round(numOr(g(KEYS.bossKills), 0))),
    bestZone: Math.max(0, Math.round(numOr(g(KEYS.bestZone), 0))),
    satiety: clamp(numOr(g(KEYS.satiety), 100), 0, 100),
    potions: { red: 0, orange: 0, blue: 0, haste: 0, meat: 0, move_haste: 0, atk_haste: 0 },
    scrolls: { weapon: 0, armor: 0, teleport: 0, return: 0, transform: 0 },
    autoSell: normalizeAutoSellMode(g(KEYS.autoSell)),
    weapon: jsonOr(g(KEYS.weapon), null), armor: jsonOr(g(KEYS.armor), null),
    shirt: jsonOr(g(KEYS.shirt), null), gloves: jsonOr(g(KEYS.gloves), null),
    cloak: jsonOr(g(KEYS.cloak), null), ring1: jsonOr(g(KEYS.ring1), null), ring2: jsonOr(g(KEYS.ring2), null), amulet: jsonOr(g(KEYS.amulet), null),
    dolls: jsonOr(g(KEYS.dolls), null),
    tf: jsonOr(g(KEYS.transform), null)
  };
  const s = jsonOr(g(KEYS.stats), null);
  if (s) for (const k in st.stats) st.stats[k] = clamp(Math.round(numOr(s[k], st.stats[k])), 1, 500);
  const po = jsonOr(g(KEYS.potions), null);
  if (po) for (const k in st.potions) st.potions[k] = Math.max(0, Math.round(numOr(po[k], 0)));
  const sc = jsonOr(g(KEYS.scrolls), null);
  if (sc) for (const k in st.scrolls) st.scrolls[k] = Math.max(0, Math.round(numOr(sc[k], 0)));
  for (const sl of EQUIP_SLOTS) {
    const it = st[sl.key];
    if (!(it && ITEM_BASE[it.base] && sl.kinds.indexOf(ITEM_BASE[it.base].kind) >= 0)) st[sl.key] = null;
  }
  return st;
}
function ensureBgSlot(n) {
  let bg = SLOT_BG[n];
  if (bg) return bg;
  const st = readSlotState(n);
  if (!st) return null;
  bg = SLOT_BG[n] = { st, inv: null, invDirty: false, dirty: false, killAcc: 0, maxUid: 0, keptN: 0 };
  return bg;
}
function ensureBgInv(bg) {
  if (bg.inv) return bg.inv;
  const raw = lsGetRaw(slotKey(KEYS.inventory, bg.st.slot));
  const arr = jsonOr(raw, []);
  bg.inv = Array.isArray(arr) ? arr.filter(it => it && ITEM_BASE[it.base]) : [];
  let mx = 0;
  for (const it of bg.inv) if (it.uid > mx) mx = it.uid;
  for (const sl of EQUIP_SLOTS) { const it = bg.st[sl.key]; if (it && it.uid > mx) mx = it.uid; }
  bg.maxUid = mx;
  return bg.inv;
}

/* ---------- 백그라운드 전투력 추정 (recalc와 같은 공식 계열의 경량 계산) ---------- */
function slotCombat(st) {
  const c = CLASSES[st.cls], lv = st.level;
  const wb = (st.weapon && ITEM_BASE[st.weapon.base]) ? ITEM_BASE[st.weapon.base] : null;
  const wEnh = st.weapon ? enhBonus('weapon', st.weapon.enh || 0) : { atk: 0 };
  const wAtk = wb ? (wb.atk + (wEnh.atk || 0)) : 0;
  const wCrit = wb && wb.crit ? wb.crit : 0;
  const b = { atk: 0, def: 0, hp: 0, mp: 0, crit: 0, atkSpd: 0, moveSpd: 0, dodge: 0, hpDrain: 0, mpDrain: 0, monsterDmg: 0, expBonus: 0, goldBonus: 0, mr: 0 };
  for (const sl of EQUIP_SLOTS) { const it = st[sl.key]; if (it) randOptCombatTotals(it, b); }
  const dl = (st.dolls && st.dolls.active && DOLL_MAP[st.dolls.active]) ? DOLL_MAP[st.dolls.active] : null;
  if (dl) dollCombatTotals(dl, b);
  const est = { STR: st.stats.STR, DEX: st.stats.DEX, CON: st.stats.CON, INT: st.stats.INT, WIS: st.stats.WIS, CHA: st.stats.CHA };
  for (const sl of EQUIP_SLOTS) {
    const it = st[sl.key]; if (!it) continue;
    const base = ITEM_BASE[it.base]; if (!base || base.kind === 'weapon') continue;
    if (base.str) est.STR += base.str; if (base.dex) est.DEX += base.dex; if (base.con) est.CON += base.con;
    if (base.int) est.INT += base.int; if (base.wis) est.WIS += base.wis; if (base.cha) est.CHA += base.cha;
  }
  if (wb) { if (wb.str) est.STR += wb.str; if (wb.dex) est.DEX += wb.dex; if (wb.con) est.CON += wb.con; if (wb.int) est.INT += wb.int; if (wb.wis) est.WIS += wb.wis; if (wb.cha) est.CHA += wb.cha; }
  let atkRaw = 4 + c.atkG * (lv - 1) + wAtk + b.atk;
  if (st.cls === 'knight') atkRaw += est.STR * 0.6 + est.DEX * 0.15;
  else if (st.cls === 'elf' || st.cls === 'darkelf') atkRaw += est.DEX * 0.6 + est.STR * 0.15;
  else if (st.cls === 'lord') atkRaw += est.STR * 0.5 + est.CHA * 0.35;
  else if (st.cls === 'dragoon') atkRaw += est.STR * 0.7 + est.CON * 0.12;
  else atkRaw += est.INT * 0.65 + est.WIS * 0.15;
  const tf = (st.tf && st.tf.key && TRANSFORMS[st.tf.key] && st.tf.remain > 1) ? TRANSFORMS[st.tf.key] : null;
  if (tf && tf.atkPct) atkRaw *= (1 + tf.atkPct);
  let crit = Math.min(0.65, 0.08 + est.DEX * 0.006 + wCrit + b.crit + (c.critBonus || 0));
  if (tf) crit = Math.min(0.9, crit + (tf.crit || 0));
  const atkSpdPct = Math.min(0.5, b.atkSpd) + (tf ? Math.max(0, (tf.atkSpd || 1) - 1) : 0);
  return {
    atk: atkRaw, crit, critMult: 1.75, atkSpdPct,
    monsterDmg: Math.min(0.6, b.monsterDmg),
    expBonus: Math.min(1.5, b.expBonus), goldBonus: Math.min(1.5, b.goldBonus),
    cha: est.CHA, def: 0
  };
}
function bgScaledMonsterLv(baseLv, zid, lv) {
  if (!HIGH_SCALE_ZONES[zid]) return baseLv;
  const add = Math.max(0, (lv || 1) - HIGH_SCALE_START);
  return Math.min(MAX_LEVEL, baseLv + add);
}
/* offlineZoneProfile과 같은 계산이지만, 활성 캐릭터가 아닌 "그 슬롯의 레벨"로 몬스터 스케일을 맞춘다 */
function bgZoneProfile(zid, lv) {
  const z = ZONES[zid];
  if (!z || z.safe || zid === 'town' || zid === 'bossarena' || !Array.isArray(z.spawns)) return null;
  const byType = {}; let total = 0;
  for (const s of z.spawns) {
    const d = MONSTERS[s.type];
    if (!d || d.boss || d.dummy) continue;
    if (!byType[s.type]) byType[s.type] = { type: s.type, d, n: 0 };
    byType[s.type].n++; total++;
  }
  if (!total) return null;
  let avgExp = 0, avgHp = 0, gmin = 0, gmax = 0;
  for (const k in byType) {
    const t = byType[k], d = t.d, w = t.n / total;
    const scLo = bgScaledMonsterLv(d.lv, zid, lv);
    const scHi = d.lvMax ? bgScaledMonsterLv(d.lvMax, zid, lv) : scLo;
    const dl = Math.max(0, (scLo + scHi) / 2 - d.lv);
    t.w = w; t.avgExp = d.exp * (1 + 0.15 * dl); t.avgHp = d.hp * (1 + 0.22 * dl);
    avgExp += t.avgExp * w; avgHp += t.avgHp * w;
    const gmul = 1 + 0.12 * dl;
    gmin += d.gold[0] * gmul * w; gmax += d.gold[1] * gmul * w;
  }
  return { id: zid, name: z.name, total, avgExp, avgHp, avgGold: (gmin + gmax) / 2 };
}
function bgKillsPerSec(prof, combat, cls) {
  if (!prof || !(prof.avgHp > 0)) return 0;
  const atk = Math.max(1, combat.atk || 1);
  const clsRate = cls === 'mage' ? 1.12 : cls === 'elf' ? 1.05 : cls === 'darkelf' ? 1.10 : cls === 'dragoon' ? 1.08 : 1.0;
  const crit = Math.min(0.75, combat.crit || 0);
  const critMult = combat.critMult || 1.75;
  const dps = atk * 2.5 * clsRate * (1 + crit * (critMult - 1)) * (1 + (combat.atkSpdPct || 0)) * (1 + (combat.monsterDmg || 0));
  const secPerKill = Math.max(1.6, prof.avgHp / dps + 1.35);
  return 1 / secPerKill;
}

/* ---------- 백그라운드 처치 보상 반영 (오프라인 정산과 같은 확률표 사용) ---------- */
function bgApplyKills(bg, meta, prof, kills, combat, dtSec) {
  const st = bg.st;
  const zid = prof.id;
  const chaMul = 1 + ((combat.cha || 10) * 0.004);
  const exp = Math.max(0, Math.round(kills * prof.avgExp * (1 + (combat.expBonus || 0))));
  const monsterGold = Math.max(0, Math.round(kills * prof.avgGold * chaMul * (1 + (combat.goldBonus || 0))));
  // 물약·주문서
  for (const [kind, key, p] of OFFLINE_COMMON_DROPS) {
    const c = binomSample(kills, p);
    if (c > 0) { if (kind === 'potion') st.potions[key] = (st.potions[key] || 0) + c; else st.scrolls[key] = (st.scrolls[key] || 0) + c; }
  }
  const extra = OFFLINE_ZONE_EXTRA[zid];
  if (extra && extra.potion) for (const [key, p] of extra.potion) { const c = binomSample(kills, p); if (c > 0) st.potions[key] = (st.potions[key] || 0) + c; }
  // 장비 등급별 드롭
  const counts = { normal: 0, advanced: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 };
  for (const [rar, p] of OFFLINE_BASE_EQUIP) counts[rar] += binomSample(kills, p);
  if (extra && extra.equip) for (const [rar, p] of extra.equip) counts[rar] += binomSample(kills, p);
  const hi = HIGH_DROP_RATES[zid];
  if (hi) for (const rar of ['mythic', 'legendary', 'epic']) { const p = hi[rar] || 0; if (p > 0) counts[rar] += binomSample(kills, p); }
  const sellMul = 1 + (((combat.cha || 10)) - 10) * 0.01;
  const priceOf = (rar) => Math.round(RARITY[rar].sell * sellMul);
  let soldN = 0, soldGold = 0, keptN = 0;
  const notable = [];
  for (const rar of ['normal', 'advanced', 'rare']) { const c = counts[rar]; if (c) { soldN += c; soldGold += c * priceOf(rar); } }
  const keepLeftMax = Math.max(0, OFFLINE_KEEP_MAX - (bg.keptN || 0));
  let keepLeft = keepLeftMax;
  const asMode = st.autoSell;
  for (const rar of ['mythic', 'legendary', 'epic']) {
    const c = counts[rar]; if (!c) continue;
    if (asMode !== 'off' && autoSellCoversRarity(rar, asMode)) { soldN += c; soldGold += c * priceOf(rar); continue; }
    const keep = Math.min(c, keepLeft); keepLeft -= keep;
    if (keep > 0) {
      const inv = ensureBgInv(bg);
      if (uidSeq <= bg.maxUid) uidSeq = bg.maxUid + 1;
      for (let i = 0; i < keep; i++) {
        const item = rollEquip(null, rar, st.cls);
        if (!item || !ITEM_BASE[item.base]) continue;
        if (item.uid > bg.maxUid) bg.maxUid = item.uid;
        inv.push(item); keptN++;
        const bb = ITEM_BASE[item.base];
        if (notable.length < 12) notable.push({ name: bb.name + (item.enh > 0 ? ' +' + item.enh : ''), rar: bb.rar, color: (RARITY[bb.rar] || RARITY[rar]).color });
      }
      bg.invDirty = true;
    }
    const sold = c - keep;
    if (sold > 0) { soldN += sold; soldGold += sold * priceOf(rar); }
  }
  const soldGoldBonus = Math.round(soldGold * (1 + (combat.goldBonus || 0)));
  const gold = monsterGold + soldGoldBonus;
  // 반영
  st.kills += kills;
  st.alignment = Math.min(30000, (st.alignment || 0) + kills);
  st.gold += gold;
  st.exp += exp;
  const lvFrom = st.level;
  let ups = 0;
  while (st.exp >= expNeed(st.level) && st.level < MAX_LEVEL) { st.exp -= expNeed(st.level); st.level++; st.statPoints++; ups++; }
  const lvTo = st.level;
  bg.keptN = (bg.keptN || 0) + keptN;
  bg.dirty = true;
  meta.sess.exp += exp; meta.sess.gold += gold; meta.sess.kills += kills; meta.sess.items += keptN; meta.sess.sold += soldN;
  return { kills, exp, gold, lvFrom, lvTo, statPoints: ups, keptN, soldN, soldGold: soldGoldBonus, notable };
}

/* ---------- 동시 육성 틱 ---------- */
function slotBgTick(opts) {
  opts = opts || {};
  const force = !!opts.force, collect = !!opts.collect;
  if (!force && typeof document !== 'undefined' && document.hidden) return;
  const now = Date.now();
  let anyDirty = false;
  for (let n = 1; n <= SLOT_MAX; n++) {
    if (n === activeSlot) continue;
    const meta = getSlotMeta(n, false);
    if (!meta) continue;
    if (!slotExists(n)) { if (meta.huntOn) { meta.huntOn = false; slotsMetaDirty = true; } continue; }
    if (!meta.huntOn || !isHuntZone(meta.zone)) { meta.lastTs = now; continue; }
    if (!meta.lastTs) meta.lastTs = now - SLOT_BG_TICK_MS;
    const el = (now - meta.lastTs) / 1000;
    if (el < 0.35) continue;
    const bg = ensureBgSlot(n);
    if (!bg) { meta.lastTs = now; continue; }
    const elapsed = Math.min(el, OFFLINE_MAX_SEC);
    meta.lastTs = now;
    const prof = bgZoneProfile(meta.zone, bg.st.level);
    if (!prof) continue;
    const combat = slotCombat(bg.st);
    // 변신 남은 시간 감소 (슬롯별 독립)
    if (bg.st.tf && bg.st.tf.remain > 0) {
      bg.st.tf.remain = Math.max(0, bg.st.tf.remain - elapsed);
      if (bg.st.tf.remain <= 1 || !TRANSFORMS[bg.st.tf.key]) bg.st.tf = null;
      bg.dirty = true;
    }
    const rate = bgKillsPerSec(prof, combat, bg.st.cls);
    bg.killAcc = (bg.killAcc || 0) + rate * elapsed;
    const kills = Math.floor(bg.killAcc);
    bg.killAcc -= kills;
    // 표시용 HP바 (가벼운 등락)
    meta.hpPct = Math.round(clamp((meta.hpPct == null ? 100 : meta.hpPct) + (Math.random() * 16 - 8), 55, 100));
    let res = null;
    if (kills >= 1) res = bgApplyKills(bg, meta, prof, kills, combat, elapsed);
    if (collect && elapsed >= OFFLINE_MIN_SEC && res) {
      SLOT_OFFLINE_RESULTS.push({
        slot: n, nick: getNickOfSlot(n), clsName: CLASSES[bg.st.cls].name,
        zoneName: prof.name, durationText: offlineFormatDuration(elapsed), elapsedSec: Math.round(elapsed),
        kills: res.kills, exp: res.exp, gold: res.gold, lvFrom: res.lvFrom, lvTo: res.lvTo, statPoints: res.statPoints,
        keptEquip: res.keptN, soldCount: res.soldN, soldGold: res.soldGold, notable: res.notable, level: bg.st.level
      });
    }
    anyDirty = true;
  }
  // 활성 슬롯의 세션 획득 추적
  trackActiveSlotGains(now);
  slotsMetaDirty = true;
  if (anyDirty || slotsMetaDirty) {
    if (force || now - slotBgLastWrite >= SLOT_BG_WRITE_MS) flushSlotsAll(now);
  }
}
function trackActiveSlotGains(now) {
  if (!S || !S.cls) return;
  const m = getSlotMeta(activeSlot, true);
  const totalExp = (function () { let t = S.exp; for (let i = 1; i < S.level; i++) t += expNeed(i); return t; })();
  if (!slotActiveTrack) { slotActiveTrack = { totalExp, gold: S.gold, kills: S.kills || 0 }; return; }
  const de = totalExp - slotActiveTrack.totalExp;
  const dg = S.gold - slotActiveTrack.gold;
  const dk = (S.kills || 0) - slotActiveTrack.kills;
  if (de > 0) m.sess.exp += de;
  if (dg > 0) m.sess.gold += dg;
  if (dk > 0) m.sess.kills += dk;
  slotActiveTrack = { totalExp, gold: S.gold, kills: S.kills || 0 };
  if (ST && ST.maxHp > 0) m.hpPct = Math.round(clamp(P.hp / ST.maxHp, 0, 1) * 100);
}
function bgFlushSlot(n) {
  const bg = SLOT_BG[n];
  if (!bg || !bg.dirty) return;
  const st = bg.st;
  const w = (k, v) => lsSetRaw(slotKey(k, n), v);
  w(KEYS.level, st.level); w(KEYS.exp, Math.round(st.exp)); w(KEYS.gold, Math.round(st.gold));
  w(KEYS.statPoints, st.statPoints); w(KEYS.kills, st.kills); w(KEYS.alignment, st.alignment);
  w(KEYS.potions, JSON.stringify(st.potions)); w(KEYS.scrolls, JSON.stringify(st.scrolls));
  w(KEYS.transform, (st.tf && st.tf.key && st.tf.remain > 1 && TRANSFORMS[st.tf.key]) ? JSON.stringify({ key: st.tf.key, remain: Math.round(st.tf.remain) }) : '');
  if (bg.invDirty && bg.inv) { w(KEYS.inventory, JSON.stringify(bg.inv)); bg.invDirty = false; }
  bg.dirty = false;
}
function flushSlotsAll(now) {
  for (let n = 1; n <= SLOT_MAX; n++) if (n !== activeSlot) { try { bgFlushSlot(n); } catch (e) { } }
  try { if (slotsMetaDirty || true) saveSlotsMetaNow(); } catch (e) { }
  slotBgLastWrite = now || Date.now();
}
function startSlotBgLoop() {
  if (slotBgTimer) return;
  slotBgTimer = setInterval(() => { try { slotBgTick(); } catch (e) { } }, SLOT_BG_TICK_MS);
}
function slotBootCatchup() {
  if (slotsBooted) return;
  slotsBooted = true;
  try { slotBgTick({ force: true, collect: true }); } catch (e) { }
  // 세션 누적은 이번 접속부터 새로 계산 (오프라인 정산분은 별도 표시)
  const now = Date.now();
  for (let n = 1; n <= SLOT_MAX; n++) { const m = getSlotMeta(n, false); if (m) resetSlotSess(m, now); }
  slotActiveTrack = null;
  flushSlotsAll(now);
  startSlotBgLoop();
}
function slotOnResume() {
  // 화면이 다시 보일 때: 백그라운드 슬롯 정산(숨김 동안 멈춰 있던 시간 포함)
  if (!slotsBooted) return;
  try { slotBgTick({ force: true, collect: true }); } catch (e) { }
  flushSlotsAll();
}
function slotShowPendingOffline() {
  if (SLOT_OFFLINE_RESULTS.length && typeof uiShowOfflineSettle === 'function') { uiShowOfflineSettle(null); return true; }
  return false;
}

/* ---------- 메인 슬롯 전환 ---------- */
function switchSlot(n) {
  n = Math.round(n);
  if (n === activeSlot) return { ok: false, reason: 'same' };
  if (!(n >= 1 && n <= SLOT_MAX)) return { ok: false, reason: 'range' };
  if (!slotExists(n)) return { ok: false, reason: 'empty' };
  const prevSlot = activeSlot;
  // 1) 현재 활성 캐릭터 저장 + 메타 갱신
  try { syncActiveSlotMeta(); } catch (e) { }
  try { saveAll(true); } catch (e) { }
  const prevMeta = getSlotMeta(prevSlot, true);
  prevMeta.lastTs = Date.now();
  delete SLOT_BG[prevSlot];
  delete SLOT_BG[n];
  // 2) 저장 미러 초기화 후 활성 슬롯 변경
  clearSaveMirror();
  activeSlot = n; SLOTS_META.active = n;
  // 3) 대상 슬롯 로드
  const ok = loadAll();
  if (!ok) {
    activeSlot = prevSlot; SLOTS_META.active = prevSlot;
    clearSaveMirror(); loadAll();
    saveSlotsMetaNow();
    return { ok: false, reason: 'load' };
  }
  // 4) 월드 재시작
  running = true;
  continueGame();
  const m = getSlotMeta(n, true);
  // loadZone의 saveAll(syncActiveSlotMeta)이 메타를 덮어쓰기 전에 이 슬롯의 원래 상태를 읽어 둔다
  const wantHunt = !!m.huntOn;
  const dest = (m.zone && ZONES[m.zone]) ? m.zone : (S.map || 'town');
  S.map = dest;
  loadZone(dest, null, { deferGround: true });
  P.hp = ST.maxHp; P.mp = ST.maxMp; P.dead = false;
  m.hpPct = 100;
  // 떠나기 전 이 슬롯의 자동 사냥 상태를 그대로 이어받는다
  const wantAuto = wantHunt && dest !== 'town';
  try { if (wantAuto && !AUTO.on) setAuto(true, { restored: true }); else if (!wantAuto && AUTO.on) setAuto(false); } catch (e) { }
  resetSlotSess(m, Date.now());
  slotActiveTrack = null;
  m.lastTs = Date.now();
  syncActiveSlotMeta();
  saveAll(true);
  saveSlotsMetaNow();
  // 5) UI·온라인 갱신
  try { addLog(`슬롯 ${n} 「${getNick()}」(${CLASSES[S.cls].name} Lv.${S.level})(으)로 메인 전환했습니다.`, '#ffe27a'); } catch (e) { }
  try { if (typeof uiOnSlotSwitched === 'function') uiOnSlotSwitched(); } catch (e) { }
  try { if (typeof uiShowBanner === 'function') uiShowBanner(`슬롯 ${n} 메인 전환`, `${getNick()} · ${CLASSES[S.cls].name} Lv.${S.level}`, 1.6, '#ffe27a'); } catch (e) { }
  try { if (typeof syncProfile === 'function' && ON.available !== false) syncProfile(); } catch (e) { }
  try { if (typeof pushPresence === 'function' && ON.available !== false) pushPresence(); } catch (e) { }
  return { ok: true, slot: n };
}

/* ---------- 새 캐릭터 생성 (슬롯 2~4, 빈 슬롯) ---------- */
function createSlotCharacter(n, clsId, nick) {
  n = Math.round(n);
  if (!(n >= 1 && n <= SLOT_MAX)) return { ok: false, reason: 'range' };
  if (slotExists(n)) return { ok: false, reason: 'exists' };
  const c = CLASSES[clsId];
  if (!c) return { ok: false, reason: 'class' };
  const vr = validateNick(nick == null || nick === '' ? NICK_DEFAULT : nick);
  if (!vr.ok) return { ok: false, reason: 'nick', error: vr.error };
  const w = (k, v) => lsSetRaw(slotKey(k, n), v);
  if (uidSeq < 1000) uidSeq = 1000;
  const wUid = uidSeq++, aUid = uidSeq++;
  w(KEYS.cls, clsId);
  w(KEYS.level, 1); w(KEYS.exp, 0); w(KEYS.gold, 120); w(KEYS.map, 'town');
  w(KEYS.potions, JSON.stringify({ red: 3, orange: 0, blue: 0, haste: 0, meat: 2, move_haste: 1, atk_haste: 1 }));
  w(KEYS.scrolls, JSON.stringify({ weapon: 1, armor: 0, teleport: 2, return: 1, transform: 0 }));
  w(KEYS.stats, JSON.stringify(Object.assign({}, c.stats))); w(KEYS.statPoints, 0);
  w(KEYS.satiety, 100); w(KEYS.alignment, 0); w(KEYS.bossKills, 0); w(KEYS.bestZone, 0); w(KEYS.kills, 0);
  w(KEYS.sound, '1'); w(KEYS.powerSave, '1'); w(KEYS.autoSell, 'off');
  w(KEYS.dolls, JSON.stringify({ owned: {}, active: null }));
  w(KEYS.weapon, JSON.stringify({ uid: wUid, kind: 'weapon', base: c.starterWeapon, cls: clsId, enh: 0 }));
  w(KEYS.armor, JSON.stringify({ uid: aUid, kind: 'armor', base: 'a1', cls: 'any', enh: 0 }));
  w(KEYS.shirt, ''); w(KEYS.gloves, ''); w(KEYS.cloak, ''); w(KEYS.ring1, ''); w(KEYS.ring2, ''); w(KEYS.amulet, '');
  w(KEYS.inventory, '[]'); w(KEYS.transform, '');
  w(KEYS.hp, ''); w(KEYS.mp, '');
  w(KEYS.autoOn, '0'); w(KEYS.offlineZone, ''); w(KEYS.offlineTs, 0);
  w(NICK_KEY, vr.nick);
  const m = getSlotMeta(n, true);
  m.huntOn = true; m.zone = recommendZoneForSlot(1); m.lastTs = Date.now(); m.hpPct = 100;
  resetSlotSess(m, Date.now());
  SLOTS_META.slots[n] = m;
  saveSlotsMetaNow();
  return { ok: true, slot: n, cls: clsId, nick: vr.nick, zone: m.zone };
}

/* ---------- 동시 육성 ON/OFF · 사냥터 변경 ---------- */
function setSlotHunt(n, on) {
  if (!slotExists(n)) return { ok: false, reason: 'empty' };
  const m = getSlotMeta(n, true);
  if (n === activeSlot) {
    try { setAuto(!!on); } catch (e) { }
    syncActiveSlotMeta();
    saveSlotsMetaNow();
    return { ok: true, slot: n, huntOn: !!on, active: true };
  }
  m.huntOn = !!on;
  if (on) {
    if (!isHuntZone(m.zone)) {
      // 사냥터가 없거나 보스 전용 지역이면 그 슬롯의 레벨에 맞는 사냥터로 자동 지정
      let lv = 1;
      const bg0 = SLOT_BG[n];
      if (bg0) lv = bg0.st.level; else lv = clamp(Math.round(numOr(lsGetRaw(slotKey(KEYS.level, n)), 1)), 1, MAX_LEVEL);
      m.zone = recommendZoneForSlot(lv);
    }
    m.lastTs = Date.now();
    if (!m.sess.startTs) m.sess.startTs = Date.now();
  }
  delete SLOT_BG[n]; // 설정 변경 시 다음 틱에 새 상태로 다시 읽는다
  saveSlotsMetaNow();
  return { ok: true, slot: n, huntOn: !!on };
}
function setSlotZone(n, zid) {
  if (!slotExists(n)) return { ok: false, reason: 'empty' };
  if (!isHuntZone(zid) || !ZONES[zid]) return { ok: false, reason: 'zone' };
  const m = getSlotMeta(n, true);
  m.zone = zid;
  if (n === activeSlot) {
    syncActiveSlotMeta();
    m.zone = zid;
    saveSlotsMetaNow();
    try { if (typeof travel === 'function') travel(zid, { from: zone ? zone.id : null }); } catch (e) { }
    return { ok: true, slot: n, zone: zid, active: true };
  }
  m.lastTs = Date.now();
  delete SLOT_BG[n];
  saveSlotsMetaNow();
  return { ok: true, slot: n, zone: zid };
}

/* ---------- 슬롯 요약 정보 (UI용) ---------- */
function slotInfo(n) {
  const active = (n === activeSlot);
  const exists = slotExists(n);
  const m = getSlotMeta(n, false);
  if (!exists) return { slot: n, exists: false, active, huntOn: false, zone: '', zoneName: '', hpPct: 0, clsName: '', level: 0, nick: '', gold: 0, sess: null };
  const now = Date.now();
  const sess = m ? m.sess : null;
  const elapsedMin = sess && sess.startTs ? Math.max(1 / 60, (now - sess.startTs) / 60000) : 0;
  const rate = (key) => (sess && elapsedMin > 0) ? Math.round(sess[key] / elapsedMin) : 0;
  if (active && S.cls) {
    const tf = (typeof activeTransform === 'function') ? activeTransform() : null;
    return {
      slot: n, exists: true, active: true, cls: S.cls, clsName: CLASSES[S.cls].name, level: S.level, exp: S.exp, expNeed: expNeed(S.level),
      nick: (typeof getNick === 'function') ? getNick() : '', zoneId: (zone && zone.id) || S.map || 'town', zoneName: (zone && zone.name) || '—',
      huntOn: !!(typeof AUTO !== 'undefined' && AUTO.on && !P.dead),
      hpPct: ST && ST.maxHp ? Math.round(clamp(P.hp / ST.maxHp, 0, 1) * 100) : 100, dead: !!(P && P.dead),
      tfName: tf ? tf.name : '', tfRemain: (P && P.buffs) ? (P.buffs.transform || 0) : 0,
      gold: S.gold, sess, expRate: rate('exp'), goldRate: rate('gold'), killRate: rate('kills'), elapsedMin
    };
  }
  const bg = SLOT_BG[n];
  const st = bg ? bg.st : null;
  const g = (k) => lsGetRaw(slotKey(k, n));
  const cls = st ? st.cls : g(KEYS.cls);
  const level = st ? st.level : clamp(Math.round(numOr(g(KEYS.level), 1)), 1, MAX_LEVEL);
  const exp = st ? st.exp : Math.max(0, numOr(g(KEYS.exp), 0));
  const gold = st ? st.gold : Math.max(0, Math.round(numOr(g(KEYS.gold), 0)));
  const zid = (m && m.zone) || '';
  return {
    slot: n, exists: true, active: false, cls, clsName: (CLASSES[cls] || {}).name || '', level, exp, expNeed: expNeed(level),
    nick: getNickOfSlot(n), zoneId: zid, zoneName: (ZONES[zid] || {}).name || '—',
    huntOn: !!(m && m.huntOn && isHuntZone(m.zone)), hpPct: (m && m.hpPct != null) ? m.hpPct : 100, dead: false,
    tfName: (st && st.tf && TRANSFORMS[st.tf.key]) ? TRANSFORMS[st.tf.key].name : '', tfRemain: st && st.tf ? st.tf.remain : 0,
    gold, sess, expRate: rate('exp'), goldRate: rate('gold'), killRate: rate('kills'), elapsedMin
  };
}

/* 새 게임(타이틀에서 새 캐릭터 시작)으로 현재 슬롯을 새로 시작할 때 메타 초기화 */
function resetActiveSlotAfterNewGame() {
  const m = getSlotMeta(activeSlot, true);
  m.huntOn = false; m.zone = ''; m.lastTs = Date.now(); m.hpPct = 100;
  resetSlotSess(m, Date.now());
  slotActiveTrack = null;
  delete SLOT_BG[activeSlot];
  saveSlotsMetaNow();
  try { if (typeof uiUpdatePartyBar === 'function') uiUpdatePartyBar(true); } catch (e) { }
}

/* ---------- 페이지 숨김/종료 시 저장 ---------- */
function flushSlotsOnHide() {
  try { if (S && S.cls) syncActiveSlotMeta(); } catch (e) { }
  // 활성 슬롯은 기존 오프라인 정산(offline_zone/offline_ts)이 맡는다 — lastTs만 지금으로 둔다
  try { const am = getSlotMeta(activeSlot, true); am.lastTs = Date.now(); } catch (e) { }
  flushSlotsAll();
}

/* ============================================================
   UI — 파티 바 · 슬롯 모달
   ============================================================ */
let slotUiState = { editingZone: 0, creating: 0, createCls: null, createMsg: '' };

function fmtSlotNum(v) {
  v = Math.round(v || 0);
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function openSlotModal(focusSlot) {
  try { audioInit(); sfx('ui'); } catch (e) { }
  const fs = focusSlot ? Math.round(focusSlot) : 0;
  slotUiState = { editingZone: 0, creating: (fs && !slotExists(fs)) ? fs : 0, createCls: null, createMsg: '' };
  showModal('다캐릭터 · 파티', buildSlotBody);
}

function buildSlotBody(body) {
  const infos = [];
  for (let n = 1; n <= SLOT_MAX; n++) infos.push(slotInfo(n));
  const haveN = infos.filter(i => i.exists).length;
  const huntN = infos.filter(i => i.exists && i.huntOn).length;
  const top = el('div', 'slot-top');
  top.appendChild(el('span', null, `보유 캐릭터 ${haveN}/${SLOT_MAX} · 메인 슬롯 ${activeSlot} · 동시 육성 ${huntN}명`));
  body.appendChild(top);
  body.appendChild(el('div', 'help-text slot-help', '동시 육성 ON인 다른 슬롯은 메인 캐릭터를 조작하는 동안에도 1.5초마다 가볍게 계산되어 경험치·골드·아이템을 자동으로 얻습니다. 슬롯별 골드·장비·가방·인형·변신·자동팔기는 완전히 독립되어 있습니다.'));
  const list = el('div', 'slot-list');
  for (const inf of infos) list.appendChild(buildSlotCard(inf));
  body.appendChild(list);
  body.appendChild(el('div', 'help-text', '보스 전용 지역(군주의 투기장)은 일반 몬스터가 없어 동시 육성(백그라운드 사냥) 대상에서 제외됩니다. 메인 캐릭터로 직접 도전하세요.'));
}

function buildSlotCard(inf) {
  const n = inf.slot;
  const card = el('div', 'slot-card' + (inf.active ? ' active' : '') + (inf.exists ? '' : ' empty'));
  card.dataset.slot = String(n);
  const head = el('div', 'slot-card-head');
  head.appendChild(el('span', 'slot-no', `슬롯 ${n}`));
  if (inf.active) head.appendChild(el('span', 'slot-badge main', '메인'));
  if (inf.exists) {
    head.appendChild(el('b', 'slot-cls', `${inf.clsName} Lv.${inf.level}`));
    head.appendChild(el('span', 'slot-nick', `「${inf.nick}」`));
    const on = inf.huntOn && (inf.active ? true : (inf.zoneName !== '—'));
    head.appendChild(el('span', 'slot-badge ' + (inf.huntOn ? 'on' : 'off'), inf.active ? (inf.huntOn ? '자동 사냥 ON' : '자동 사냥 OFF') : (inf.huntOn ? '동시 육성 ON' : '동시 육성 OFF')));
  } else {
    head.appendChild(el('b', 'slot-cls', '빈 슬롯'));
  }
  card.appendChild(head);

  if (!inf.exists) {
    if (slotUiState.creating === n) {
      card.appendChild(buildSlotCreateForm(n));
    } else {
      const b = el('button', 'btn gold slot-create-btn', `슬롯 ${n}에 새 캐릭터 만들기`);
      b.type = 'button'; b.dataset.slotCreate = String(n);
      b.addEventListener('click', () => { slotUiState.creating = n; slotUiState.createCls = null; slotUiState.createMsg = ''; slotUiState.editingZone = 0; refreshModal(); });
      card.appendChild(b);
    }
    return card;
  }

  // HP 바
  const hpRow = el('div', 'slot-hp-row');
  hpRow.appendChild(el('span', 'slot-hp-lbl', 'HP'));
  const hp = el('div', 'slot-hp');
  const hpFill = el('i'); hpFill.style.width = Math.max(0, Math.min(100, inf.hpPct || 0)) + '%';
  if ((inf.hpPct || 0) < 35) hpFill.style.background = '#e0563f';
  hp.appendChild(hpFill); hpRow.appendChild(hp);
  hpRow.appendChild(el('span', 'slot-hp-num', (inf.dead ? '쓰러짐' : (inf.hpPct || 0) + '%')));
  card.appendChild(hpRow);

  // 사냥터 + 변신
  const zline = el('div', 'slot-zline');
  zline.appendChild(el('span', null, `사냥터: ${inf.zoneName}`));
  if (inf.tfName) zline.appendChild(el('span', 'slot-tf', `변신 ${inf.tfName} ${fmtSlotNum(inf.tfRemain)}초`));
  card.appendChild(zline);

  // 세션 획득 + 분당 요약
  const sess = inf.sess;
  const gains = el('div', 'slot-gains');
  if (sess && (sess.exp > 0 || sess.gold > 0 || sess.kills > 0)) {
    gains.appendChild(el('span', null, `세션 +${fmtSlotNum(sess.exp)} 경험치 · +${fmtSlotNum(sess.gold)}G · ${fmtSlotNum(sess.kills)}처치` + (sess.items ? ` · 장비 ${fmtSlotNum(sess.items)}개 보관` : '')));
    if (inf.expRate || inf.goldRate) gains.appendChild(el('span', 'slot-rate', `분당 +${fmtSlotNum(inf.expRate)} 경험치 · +${fmtSlotNum(inf.goldRate)}G`));
  } else {
    gains.appendChild(el('span', 'slot-rate', '이번 세션 획득 기록 없음'));
  }
  card.appendChild(gains);
  // 경험치 바
  const xpRow = el('div', 'slot-hp-row');
  xpRow.appendChild(el('span', 'slot-hp-lbl', 'EXP'));
  const xp = el('div', 'slot-hp xp');
  const xpFill = el('i'); xpFill.style.width = (inf.level >= MAX_LEVEL ? 100 : Math.max(0, Math.min(100, Math.round((inf.exp / Math.max(1, inf.expNeed)) * 100)))) + '%';
  xp.appendChild(xpFill); xpRow.appendChild(xp);
  xpRow.appendChild(el('span', 'slot-hp-num', inf.level >= MAX_LEVEL ? 'MAX' : Math.round((inf.exp / Math.max(1, inf.expNeed)) * 100) + '%'));
  card.appendChild(xpRow);

  // 버튼들
  const btns = el('div', 'slot-btns');
  if (inf.active) {
    const cur = el('button', 'btn small', '메인 조작 중'); cur.type = 'button'; cur.disabled = true; btns.appendChild(cur);
    const tg = el('button', 'btn small ' + (inf.huntOn ? 'on' : ''), inf.huntOn ? '자동 사냥 끄기' : '자동 사냥 켜기');
    tg.type = 'button'; tg.dataset.slotHunt = String(n);
    tg.addEventListener('click', () => { setSlotHunt(n, !inf.huntOn); refreshModal(); });
    btns.appendChild(tg);
    const zc = el('button', 'btn small', '사냥터 변경');
    zc.type = 'button'; zc.dataset.slotZoneEdit = String(n);
    zc.addEventListener('click', () => { slotUiState.editingZone = (slotUiState.editingZone === n ? 0 : n); slotUiState.creating = 0; refreshModal(); });
    btns.appendChild(zc);
  } else {
    const sw = el('button', 'btn small gold', '메인으로 전환');
    sw.type = 'button'; sw.dataset.slotSwitch = String(n);
    sw.addEventListener('click', () => {
      const r = switchSlot(n);
      if (r && r.ok) { closeModal(); return; }
      slotUiState.createMsg = '전환하지 못했습니다.';
      refreshModal();
    });
    btns.appendChild(sw);
    const tg = el('button', 'btn small ' + (inf.huntOn ? 'on' : ''), inf.huntOn ? '동시 육성 끄기' : '동시 육성 켜기');
    tg.type = 'button'; tg.dataset.slotHunt = String(n);
    tg.addEventListener('click', () => { setSlotHunt(n, !inf.huntOn); refreshModal(); });
    btns.appendChild(tg);
    const zc = el('button', 'btn small', '사냥터 변경');
    zc.type = 'button'; zc.dataset.slotZoneEdit = String(n);
    zc.addEventListener('click', () => { slotUiState.editingZone = (slotUiState.editingZone === n ? 0 : n); slotUiState.creating = 0; refreshModal(); });
    btns.appendChild(zc);
  }
  card.appendChild(btns);

  // 사냥터 선택 패널
  if (slotUiState.editingZone === n) {
    const zb = el('div', 'slot-zone-box');
    zb.appendChild(el('div', 'slot-zone-title', '동시 육성 사냥터 선택 (7개 사냥터)'));
    const grid = el('div', 'slot-zone-grid');
    for (const zid of SLOT_HUNT_ZONES) {
      const z = ZONES[zid];
      const cur = inf.zoneId === zid;
      const chip = el('button', 'slot-zone-chip' + (cur ? ' cur' : ''), z.name);
      chip.type = 'button'; chip.dataset.slotZone = String(n); chip.dataset.zone = zid;
      chip.addEventListener('click', () => { setSlotZone(n, zid); slotUiState.editingZone = 0; refreshModal(); });
      grid.appendChild(chip);
    }
    zb.appendChild(grid);
    zb.appendChild(el('div', 'slot-zone-note', `추천: Lv.${inf.level} → ${(ZONES[recommendZoneForSlot(inf.level)] || {}).name || '안개 초원'}`));
    card.appendChild(zb);
  }

  if (slotUiState.msg && slotUiState.msgSlot === n) card.appendChild(el('div', 'tf-msg err', slotUiState.msg));
  return card;
}

function buildSlotCreateForm(n) {
  const wrap = el('div', 'slot-create-box');
  wrap.appendChild(el('div', 'slot-zone-title', `슬롯 ${n} 새 캐릭터 — 직업 선택`));
  const grid = el('div', 'slot-class-grid');
  const cids = ['knight', 'elf', 'mage', 'darkelf', 'lord', 'dragoon'];
  for (const cid of cids) {
    const c = CLASSES[cid];
    const b = el('button', 'slot-class-chip' + (slotUiState.createCls === cid ? ' cur' : ''), `${c.name}`);
    b.type = 'button'; b.dataset.slotCls = cid;
    b.addEventListener('click', () => { slotUiState.createCls = cid; slotUiState.createMsg = ''; refreshModal(); });
    grid.appendChild(b);
  }
  wrap.appendChild(grid);
  const picked = slotUiState.createCls && CLASSES[slotUiState.createCls];
  if (picked) wrap.appendChild(el('div', 'slot-zone-note', `${picked.name} — ${picked.desc}`));
  const nameRow = el('div', 'slot-name-row');
  const inp = document.createElement('input');
  inp.type = 'text'; inp.className = 'text-in slot-name-in'; inp.maxLength = NICK_MAX;
  inp.id = 'slotCreateName' + n; inp.placeholder = `${NICK_DEFAULT} (1~${NICK_MAX}자)`;
  inp.value = slotUiState.createName != null ? slotUiState.createName : (NICK_DEFAULT + ' ' + n).slice(0, NICK_MAX);
  inp.setAttribute('autocomplete', 'off'); inp.setAttribute('aria-label', '새 캐릭터 이름');
  inp.addEventListener('input', () => { slotUiState.createName = inp.value; });
  nameRow.appendChild(inp);
  wrap.appendChild(nameRow);
  const msg = slotUiState.createMsg || '';
  if (msg) wrap.appendChild(el('div', 'tf-msg err', msg));
  const row = el('div', 'detail-actions');
  const cancel = el('button', 'btn ghost', '취소'); cancel.type = 'button';
  cancel.addEventListener('click', () => { slotUiState.creating = 0; slotUiState.createMsg = ''; refreshModal(); });
  const ok = el('button', 'btn gold', '이 슬롯에 캐릭터 생성'); ok.type = 'button'; ok.dataset.slotCreateOk = String(n);
  ok.addEventListener('click', () => {
    const clsId = slotUiState.createCls;
    if (!clsId) { slotUiState.createMsg = '직업을 먼저 선택해 주세요.'; refreshModal(); return; }
    const nm = (document.getElementById('slotCreateName' + n) || {}).value || '';
    const r = createSlotCharacter(n, clsId, nm);
    if (!r.ok) { slotUiState.createMsg = r.error || '캐릭터를 만들지 못했습니다.'; refreshModal(); return; }
    slotUiState.creating = 0; slotUiState.createMsg = ''; slotUiState.createCls = null; slotUiState.createName = null;
    try { addLog(`슬롯 ${n}에 새 캐릭터 「${r.nick}」(${CLASSES[clsId].name} Lv.1)을(를) 만들었습니다. 동시 육성 ON (${(ZONES[r.zone] || {}).name || '안개 초원'}).`, '#ffe27a'); } catch (e) { }
    // 만든 슬롯으로 바로 메인 전환
    switchSlot(n);
    closeModal();
  });
  row.appendChild(cancel); row.appendChild(ok);
  wrap.appendChild(row);
  // 입력 중 새로고침으로 값이 날아가지 않도록 클릭 이벤트가 아닌 input으로만 유지
  return wrap;
}

/* ---------- HUD 파티 바 (컴팩트 슬롯 바) ---------- */
let partyBarAcc = 9;
function uiUpdatePartyBar(force) {
  const bar = document.getElementById('partyBar');
  if (!bar) return;
  const infos = [];
  for (let n = 1; n <= SLOT_MAX; n++) infos.push(slotInfo(n));
  bar.textContent = '';
  for (const inf of infos) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pb-chip' + (inf.active ? ' active' : '') + (inf.exists ? '' : ' empty') + (inf.exists && inf.huntOn ? ' on' : '');
    b.dataset.slot = String(inf.slot);
    b.setAttribute('aria-label', `슬롯 ${inf.slot}` + (inf.exists ? ` ${inf.clsName} Lv.${inf.level}` : ' 빈 슬롯'));
    const top = el('span', 'pb-top');
    if (inf.exists) {
      top.appendChild(el('b', 'pb-cls', inf.clsName));
      top.appendChild(el('span', 'pb-lv', 'Lv.' + inf.level));
      const dot = el('span', 'pb-dot' + (inf.huntOn ? ' on' : ''), inf.huntOn ? '●' : '○');
      top.appendChild(dot);
    } else {
      top.appendChild(el('b', 'pb-cls', '빈 슬롯'));
    }
    b.appendChild(top);
    if (inf.exists) {
      const hp = el('span', 'pb-hp');
      const fill = el('i'); fill.style.width = Math.max(0, Math.min(100, inf.hpPct || 0)) + '%';
      if ((inf.hpPct || 0) < 35) fill.style.background = '#e0563f';
      hp.appendChild(fill); b.appendChild(hp);
      b.appendChild(el('span', 'pb-zone', inf.active ? inf.zoneName : (inf.huntOn ? inf.zoneName : '대기')));
    } else {
      b.appendChild(el('span', 'pb-zone', '+ 만들기'));
    }
    bar.appendChild(b);
  }
}
function uiOnSlotSwitched() {
  try { if (typeof uiOnPlayStart === 'function') uiOnPlayStart(); } catch (e) { }
  try { if (typeof applyNickToHud === 'function') applyNickToHud(); } catch (e) { }
  try { uiUpdatePartyBar(true); } catch (e) { }
  try { if (typeof uiRenderLog === 'function') uiRenderLog(); } catch (e) { }
  const nb = document.getElementById('slotCountTxt');
  if (nb) { let c = 0; for (let n = 1; n <= SLOT_MAX; n++) if (slotExists(n)) c++; nb.textContent = c + '/' + SLOT_MAX; }
}
function uiBindSlotControls() {
  const bar = document.getElementById('partyBar');
  if (bar && !bar._slotBound) {
    bar._slotBound = true;
    bar.addEventListener('click', (ev) => {
      const chip = ev.target && ev.target.closest ? ev.target.closest('.pb-chip') : null;
      if (!chip) return;
      const n = parseInt(chip.dataset.slot, 10);
      if (!n) return;
      audioInit(); sfx('ui');
      if (!slotExists(n)) { openSlotModal(n); return; }
      if (n === activeSlot) { openSlotModal(n); return; }
      const r = switchSlot(n);
      if (r && r.ok) uiUpdatePartyBar(true);
    });
  }
  const btn = document.getElementById('btnSlots');
  if (btn && !btn._slotBound) { btn._slotBound = true; btn.addEventListener('click', () => { audioInit(); sfx('ui'); openSlotModal(0); }); }
  uiOnSlotSwitched();
}
