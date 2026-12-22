'use strict';
/* ============================================================
   검은 성터 연대기 — 데이터 (스프라이트 / 직업 / 몬스터 / 아이템 / 지역)
   ============================================================ */
const TILE_W = 64, TILE_H = 32;
const LS = 'dark_ruin_rpg_';
const KEYS = {
  cls: 'dark_ruin_rpg_class', level: 'dark_ruin_rpg_level', exp: 'dark_ruin_rpg_exp',
  gold: 'dark_ruin_rpg_gold', hp: 'dark_ruin_rpg_hp', mp: 'dark_ruin_rpg_mp',
  map: 'dark_ruin_rpg_map', potions: 'dark_ruin_rpg_potions', scrolls: 'dark_ruin_rpg_scrolls',
  weapon: 'dark_ruin_rpg_weapon', armor: 'dark_ruin_rpg_armor', inventory: 'dark_ruin_rpg_inventory',
  shirt: 'dark_ruin_rpg_shirt', gloves: 'dark_ruin_rpg_gloves', cloak: 'dark_ruin_rpg_cloak',
  ring1: 'dark_ruin_rpg_ring1', ring2: 'dark_ruin_rpg_ring2', amulet: 'dark_ruin_rpg_amulet',
  stats: 'dark_ruin_rpg_stats', statPoints: 'dark_ruin_rpg_stat_points',
  satiety: 'dark_ruin_rpg_satiety', alignment: 'dark_ruin_rpg_alignment',
  bossKills: 'dark_ruin_rpg_boss_kills', bestZone: 'dark_ruin_rpg_best_zone',
  sound: 'dark_ruin_rpg_sound', kills: 'dark_ruin_rpg_kills'
};

/* ---------- 도트 스프라이트 (문자열 맵 → 팔레트) ---------- */
const SPRITES = {
  knight: {
    pal: { o:'#140f0c', s:'#9aa5b4', d:'#5d6776', h:'#d7dee9', k:'#241b15', r:'#8d2a24', R:'#5d1a16', g:'#d8ae55', b:'#3b2a1c', w:'#e6edf7' },
    rows: [
      '....oooo....','...ohhhho...','...ohssho...','...okwwko...','...odssdo...','..oohsshoo..',
      '.osrrrrrrso.','.osrrggrrso.','.osrrggrrso.','..orrrrrro..','..oRrrrrRo..','..osssssso..',
      '..oss..sso..','..osd..dso..','..obb..bbo..','..ooo..ooo..'
    ]
  },
  elf: {
    pal: { o:'#140f0c', g:'#2f4a2b', G:'#4e7a42', s:'#d9b28c', k:'#1c140e', b:'#5a3d22', B:'#8a6236' },
    rows: [
      '....oooo....','...oGGGGo...','..oGggggGo..','..oGsssssGo.','..oGskksGo..','...ogssgo...',
      '.oGGggggGGo.','.ogGgGGgGgo.','.obBggggBbo.','..oBbbbbBo..','..oGbbbbGo..','..obBBBBbo..',
      '..obb..bbo..','..obb..bbo..','..oBB..BBo..','..ooo..ooo..'
    ]
  },
  mage: {
    pal: { o:'#100d14', r:'#3b3168', R:'#5a4a97', g:'#d8ae55', s:'#dcb78f', k:'#1a1420', w:'#e4dfd2' },
    rows: [
      '.....oo.....','....oRRo....','...oRrrro...','...oRrrro...','.oggggggggo.','.oRRrrrrRRo.',
      '...osssso...','...okssko...','..owwwwwwo..','..oRwwwwRo..','.oRRwwwwRRo.','.oRrrggrrRo.',
      '.oRrrrrrrRo.','.oRRrrrrRRo.','.orrrrrrrro.','.oooooooooo.'
    ]
  },
  guard: {
    pal: { o:'#140f0c', s:'#9aa5b4', d:'#5d6776', h:'#d7dee9', k:'#241b15', r:'#2f4f7a', R:'#1e3556', g:'#c9c2a8', b:'#3b2a1c', w:'#e6edf7' },
    rows: [
      '....oooo....','...ohhhho...','...ohssho...','...okwwko...','...odssdo...','..oohsshoo..',
      '.osrrrrrrso.','.osrrggrrso.','.osrrggrrso.','..orrrrrro..','..oRrrrrRo..','..osssssso..',
      '..oss..sso..','..osd..dso..','..obb..bbo..','..ooo..ooo..'
    ]
  },
  merchant: {
    pal: { o:'#17110c', h:'#6b4a2e', H:'#8a6236', s:'#d8ac84', k:'#1e150e', w:'#d8d0bc', t:'#7a6a3a', T:'#9a8a52', a:'#c9b88f', b:'#3f2c1c', B:'#5a4230' },
    rows: [
      '....oooo....','...oHHHHo...','..ohhhhhho..','.ohhhhhhhho.','..osssssso..','..osksskso..',
      '..owwwwwwo..','.ottTTTTtto.','.ottTaaTtto.','.oTtTaaTtTo.','.oTtTaaTtTo.','..otttttto..',
      '..obb..bbo..','..obb..bbo..','..oBB..BBo..','..ooo..ooo..'
    ]
  },
  smith: {
    pal: { o:'#140f0c', s:'#cf9c72', S:'#e3b68a', k:'#1c140e', d:'#3a2a1e', D:'#5a4330', a:'#6b4326', A:'#8f5c34', b:'#3a2e22' },
    rows: [
      '....oooo....','...osssso...','..osssssso..','..oskSSkso..','..osddddso..','..odDDDDdo..',
      '.osddddddso.','.ossaaaaaso.','.oSsaaaaaso.','.oSsaAaaAso.','.oSsaaaaaso.','..oaaaaaao..',
      '..oAaaaaAo..','..obbbbbbo..','..obbbbbbo..','..oooooooo..'
    ]
  },
  slime: {
    pal: { o:'#12201a', g:'#4f8f4a', G:'#86c46a', d:'#2f5a31', H:'#d6f0b8', k:'#16241a' },
    rows: [
      '....oooo....','..oogGGgoo..','.ogGHHGGggo.','ogGGHGGgggdo','ogGkgggkggdo','oggggggggddo',
      'odggggggdddo','.odggggdddo.','..oooooooo..'
    ]
  },
  dog: {
    pal: { o:'#17110c', b:'#6b4a2e', B:'#9a7048', d:'#3a2617', w:'#e6dcc0', k:'#d0482e' },
    rows: [
      '...........o..','..oo.......oo.','.oBbo.....oBBo','.oBbbboooooBBo','.oBbbbbbbboBBo',
      '..oBbbbbbbooko','..oBbbbbbbbowo','...obb.obb.oo.','...od..od.....','...oo..oo.....'
    ]
  },
  hobgoblin: {
    pal: { o:'#12150c', g:'#6d8d3f', G:'#93b35c', k:'#e0482c', w:'#e9dfc2', b:'#4c3520', B:'#7a5a33' },
    rows: [
      '.o..oooo..o.','.oooGggGooo.','..oGggggGo..','..ogkggkgo..','..oggwwggo..','..ooggggoo..',
      '.oobggggboo.','.oBbbggbbBo.','.oBbbbbbbBo.','..obbbbbbo..','..oBbbbbBo..','..oobbbboo..',
      '..ogg..ggo..','..ogg..ggo..','..obb..bbo..','..ooo..ooo..'
    ]
  },
  skeleton: {
    pal: { o:'#171410', W:'#e6dfcd', w:'#b3aa93', d:'#241c15', r:'#8a4a30', b:'#5a4026' },
    rows: [
      '...oWWWWo...','..oWWWWWWo..','..oWdWWdWo..','..oWWWWWWo..','...oWddWo...','....oWWo....',
      '..oowWWwoo..','.oWWwWWwWWo.','.oWwwWWwwWo.','.oWWwWWwWWo.','..owWWWWwo..','..oowWWwoo..',
      '..oWW..WWo..','..oWw..wWo..','..oWW..WWo..','..ooo..ooo..'
    ]
  },
  archer: {
    pal: { o:'#171410', W:'#e6dfcd', w:'#b3aa93', d:'#241c15', H:'#4a4433', h:'#6d6549', q:'#7a5a33' },
    rows: [
      '...oHHHHo...','..oHhhhhHo..','..ohWWWWho..','..oWdWWdWo..','...oWddWo...','....oWWo....',
      '..oowWWwoo..','.oWWqWWqWWo.','.oWwqWWqwWo.','.oWWwWWwWWo.','..owWWWWwo..','..oowWWwoo..',
      '..oWW..WWo..','..oWw..wWo..','..oWW..WWo..','..ooo..ooo..'
    ]
  },
  ghost: {
    pal: { o:'#1c2a2c', W:'#cfe3e0', w:'#94b8b8', d:'#3f6266', k:'#16262a' },
    rows: [
      '....oooo....','..ooWWWWoo..','.oWWWWWWWWo.','.oWkkWWkkWo.','.oWWWWWWWWo.','.oWWddddWWo.',
      '.oWWWWWWWWo.','..oWWWWWWo..','..owWWWWwo..','..owWWWWwo..','.oowWWWWwoo.','.owWWWWWWwo.',
      '..oo.oo.oo..'
    ]
  },
  orc: {
    pal: { o:'#10140c', g:'#5f7a45', G:'#829c5f', k:'#e0482c', w:'#e9dfc2', A:'#7b828f', a:'#4a4f5a', b:'#4c3520', B:'#7a5a33' },
    rows: [
      '.o..oooo..o.','.oAoAAAAoAo.','..oAaaaaAo..','..oAkggkAo..','..ogwddwgo..','..ooggggoo..',
      '.oAAggggAAo.','.oAaggaggAo.','.oAaggggAAo.','..oaggggao..','..obBBBBbo..','..oaggggao..',
      '..ogg..ggo..','..ogg..ggo..','..oGG..GGo..','..obb..bbo..','..ooo..ooo..'
    ]
  },
  bknight: {
    pal: { o:'#0d0b0e', A:'#4e4c56', a:'#2c2a30', h:'#8a8796', k:'#e03a2a', g:'#8a7038', r:'#5a1618' },
    rows: [
      '.o..oooo..o.','.oAoAAAAoAo.','..oAAAAAAo..','..oAkkkkAo..','..oAaaaaAo..','..ooAAAAoo..',
      '.oAAaaaaAAo.','.oAaggggaAo.','.oAaaaaaaAo.','..oAaaaaAo..','..oaAAAAao..','..oaaaaaao..',
      '..oAA..AAo..','..oaa..aao..','..oAA..AAo..','..oaa..aao..','..ooo..ooo..'
    ]
  },
  boss: {
    pal: { o:'#0e0a0c', A:'#3a3142', a:'#241d2a', k:'#ff5a35', g:'#c89a48' },
    rows: [
      '..oo..........oo..','.oAAo........oAAo.','..oAAo.oooo.oAAo..','...oAoAAAAAAoAo...','...oAAAAAAAAAAo...',
      '..oAAkkAAAAkkAAo..','..oAAAAAAAAAAAAo..','..oAAggggggggAAo..','...oAAAAAAAAAAo...','.oAAAoAAAAAAoAAAo.',
      '.oAAAoAAggAAoAAAo.','.oAAAoAAggAAoAAAo.','.oAAAoAAAAAAoAAAo.','..oAAoAAAAAAoAAo..','..oAAoAgAAgAoAAo..',
      '...ooAAggggAAoo...','....oAAAAAAAAo....','....oAAooooAAo....','....oAAo..oAAo....','....oAAo..oAAo....',
      '....oAAo..oAAo....','....oAAo..oAAo....','...oAAAo..oAAAo...','...ooooo..ooooo...'
    ]
  },
  scarecrow: {
    pal: { o:'#1a1410', H:'#6b4a2e', S:'#c9a94e', k:'#201812', d:'#4a3a22', b:'#5a4026' },
    rows: [
      '....oooo....','...oHHHHo...','..oHHHHHHo..','.oooooooooo.','...oSSSSo...','...okSSko...','...oSddSo...',
      'obboSSSSobbo','...oSSSSo...','..oSSSSSSo..','..oSSSSSSo..','...oSSSSo...','....obbo....','....obbo....',
      '....obbo....','...obbbbo...'
    ]
  }
};

/* ---------- 직업 ---------- */
const CLASSES = {
  knight: {
    id: 'knight', name: '기사', sprite: 'knight', role: '근접 · 방패와 검',
    desc: '튼튼한 몸으로 전열을 버티며 묵직한 3연타를 휘두릅니다.',
    skills: ['검 3연타', '방패 치기 (스턴·넉백)', '회전 베기 (광역)'],
    stats: { STR: 14, DEX: 11, CON: 13, INT: 8, WIS: 9, CHA: 10 },
    hpG: 26, mpG: 5, atkG: 2.6, spd: 3.6, atkInt: 0.46, potionCd: 1.0,
    starterWeapon: 'k1', skillNames: ['방패치기', '회전베기', ''],
    skillInfo: [
      { name: '방패 치기', mp: 8, cd: 4.5, desc: '전방을 강하게 밀치며 1.3배 피해·스턴·넉백' },
      { name: '회전 베기', mp: 16, cd: 7.5, desc: '주변을 크게 베어 1.9배 광역 피해' }
    ]
  },
  elf: {
    id: 'elf', name: '요정', sprite: 'elf', role: '원거리 · 활과 카이팅',
    desc: '이동하며 화살을 꽂아 넣고 점프 사격으로 거리를 벌립니다.',
    skills: ['활 사격 3연타', '뒤로 점프 사격 (무적 도약)', '연사 (화살 폭풍)'],
    stats: { STR: 10, DEX: 15, CON: 11, INT: 10, WIS: 11, CHA: 12 },
    hpG: 17, mpG: 7, atkG: 2.3, spd: 4.0, atkInt: 0.44, potionCd: 1.0,
    starterWeapon: 'e1', skillNames: ['도약사격', '연사', ''],
    skillInfo: [
      { name: '뒤로 점프 사격', mp: 10, cd: 3.5, desc: '뒤로 도약(무적)하며 1.6배 화살을 쏩니다' },
      { name: '연사', mp: 20, cd: 9.0, desc: '1.1초간 화살을 12발 퍼붓습니다' }
    ]
  },
  mage: {
    id: 'mage', name: '마법사', sprite: 'mage', role: '원거리 · 화염과 서리',
    desc: '화염구와 서리 파동으로 거리를 다스리고 치유로 버팁니다.',
    skills: ['마법탄', '화염구 (범위 폭발)', '서리 파동 (감속)', '치유 주문'],
    stats: { STR: 8, DEX: 10, CON: 9, INT: 15, WIS: 13, CHA: 11 },
    hpG: 14, mpG: 12, atkG: 3.0, spd: 3.5, atkInt: 0.52, potionCd: 1.0,
    starterWeapon: 'm1', skillNames: ['화염구', '서리파동', '치유'],
    skillInfo: [
      { name: '화염구', mp: 14, cd: 3.0, desc: '작렬하는 화염구, 1.7배 범위 피해' },
      { name: '서리 파동', mp: 18, cd: 6.0, desc: '주변을 얼려 1.1배 피해·이동 감속' },
      { name: '치유 주문', mp: 22, cd: 12.0, desc: '최대 HP의 30%를 회복' }
    ]
  }
};

/* ---------- 장비 ---------- */
const ITEM_BASE = {};
const WEAPON_BASES = {
  knight: [
    { id: 'k1', name: '낡은 철검', rar: 'normal', atk: 4, w: 8, cls: 'knight' },
    { id: 'k2', name: '강철 대검', rar: 'advanced', atk: 9, w: 11, cls: 'knight' },
    { id: 'k3', name: '성기사의 검', rar: 'rare', atk: 15, w: 13, crit: 0.03, cls: 'knight' }
  ],
  elf: [
    { id: 'e1', name: '낡은 단궁', rar: 'normal', atk: 4, w: 6, cls: 'elf' },
    { id: 'e2', name: '사냥꾼의 장궁', rar: 'advanced', atk: 8, w: 8, crit: 0.03, cls: 'elf' },
    { id: 'e3', name: '달빛 장궁', rar: 'rare', atk: 14, w: 10, crit: 0.05, cls: 'elf' }
  ],
  mage: [
    { id: 'm1', name: '수정 지팡이', rar: 'normal', atk: 5, mp: 10, w: 6, cls: 'mage' },
    { id: 'm2', name: '화염 지팡이', rar: 'advanced', atk: 9, mp: 20, w: 8, cls: 'mage' },
    { id: 'm3', name: '현자의 지팡이', rar: 'rare', atk: 15, mp: 35, w: 9, cls: 'mage' }
  ]
};
const ARMOR_BASES = [
  { id: 'a1', name: '낡은 가죽 갑옷', rar: 'normal', def: 2, hp: 12, w: 10, cls: 'any' },
  { id: 'a2', name: '사슬 갑옷', rar: 'advanced', def: 5, hp: 28, w: 16, cls: 'any' },
  { id: 'a3', name: '룬 강철 갑옷', rar: 'rare', def: 9, hp: 55, w: 22, cls: 'any' }
];
/* ---------- 방어구·장신구 확장 (티셔츠 / 장갑 / 망토 / 반지 / 목걸이) ---------- */
const SHIRT_BASES = [
  { id: 't1', name: '낡은 면 티', rar: 'normal', def: 1, hp: 6, cls: 'any' },
  { id: 't2', name: '단련된 가죽 티', rar: 'advanced', def: 2, hp: 16, con: 1, cls: 'any' },
  { id: 't3', name: '성터 수호의 티', rar: 'rare', def: 4, hp: 32, mp: 10, con: 2, cls: 'any' }
];
const GLOVES_BASES = [
  { id: 'g1', name: '가죽 장갑', rar: 'normal', def: 1, atk: 1, cls: 'any' },
  { id: 'g2', name: '힘의 장갑', rar: 'advanced', def: 2, atk: 2, str: 2, cls: 'any' },
  { id: 'g3', name: '명중의 장갑', rar: 'rare', def: 3, atk: 4, dex: 2, crit: 0.02, cls: 'any' }
];
const CLOAK_BASES = [
  { id: 'c1', name: '낡은 망토', rar: 'normal', def: 1, hp: 5, mp: 5, cls: 'any' },
  { id: 'c2', name: '보호의 망토', rar: 'advanced', def: 3, hp: 14, mp: 10, cls: 'any' },
  { id: 'c3', name: '마법 저항 망토', rar: 'rare', def: 4, mr: 12, mp: 20, wis: 1, cls: 'any' }
];
const RING_BASES = [
  { id: 'r1', name: '구리 반지', rar: 'normal', def: 1, hp: 8, cls: 'any' },
  { id: 'r2', name: '변신의 반지', rar: 'advanced', def: 1, dex: 2, mp: 12, cls: 'any' },
  { id: 'r3', name: '붉은 기사 반지', rar: 'rare', def: 2, str: 2, hp: 20, crit: 0.03, cls: 'any' }
];
const AMULET_BASES = [
  { id: 'n1', name: '은 목걸이', rar: 'normal', def: 1, mp: 8, cls: 'any' },
  { id: 'n2', name: '힘의 목걸이', rar: 'advanced', def: 1, str: 2, hp: 10, cls: 'any' },
  { id: 'n3', name: '지혜의 목걸이', rar: 'advanced', def: 1, int: 2, mp: 25, cls: 'any' },
  { id: 'n4', name: '민첩의 목걸이', rar: 'advanced', def: 1, dex: 2, crit: 0.02, cls: 'any' }
];
const EXTRA_BASE_GROUPS = [
  ['shirt', SHIRT_BASES], ['gloves', GLOVES_BASES], ['cloak', CLOAK_BASES], ['ring', RING_BASES], ['amulet', AMULET_BASES]
];
for (const c in WEAPON_BASES) for (const b of WEAPON_BASES[c]) { b.kind = 'weapon'; ITEM_BASE[b.id] = b; }
for (const b of ARMOR_BASES) { b.kind = 'armor'; ITEM_BASE[b.id] = b; }
for (const [kind, list] of EXTRA_BASE_GROUPS) for (const b of list) { b.kind = kind; ITEM_BASE[b.id] = b; }

/* ---------- 장비 슬롯 정의 ---------- */
const EQUIP_SLOTS = [
  { key: 'weapon', label: '무기', kinds: ['weapon'] },
  { key: 'armor', label: '갑옷', kinds: ['armor'] },
  { key: 'shirt', label: '티', kinds: ['shirt'] },
  { key: 'gloves', label: '장갑', kinds: ['gloves'] },
  { key: 'cloak', label: '망토', kinds: ['cloak'] },
  { key: 'ring1', label: '반지 1', kinds: ['ring'] },
  { key: 'ring2', label: '반지 2', kinds: ['ring'] },
  { key: 'amulet', label: '목걸이', kinds: ['amulet'] }
];
const KIND_NAMES = { weapon: '무기', armor: '방어구', shirt: '티셔츠', gloves: '장갑', cloak: '망토', ring: '반지', amulet: '목걸이' };
const KIND_GLYPHS = { weapon: '검', armor: '갑', shirt: '티', gloves: '장', cloak: '망', ring: '반', amulet: '목' };
const KIND_SLOT = { weapon: 'weapon', armor: 'armor', shirt: 'shirt', gloves: 'gloves', cloak: 'cloak', amulet: 'amulet' };
const EQUIP_STAT_FIELDS = ['def', 'hp', 'mp', 'atk', 'crit', 'mr', 'str', 'dex', 'con', 'int', 'wis', 'cha'];
const STAT_LABEL = { str: 'STR', dex: 'DEX', con: 'CON', int: 'INT', wis: 'WIS', cha: 'CHA' };
function basesOfKind(kind) {
  if (kind === 'armor') return ARMOR_BASES;
  for (const [k, list] of EXTRA_BASE_GROUPS) if (k === kind) return list;
  if (WEAPON_BASES[kind]) return WEAPON_BASES[kind];
  return WEAPON_BASES.knight || [];
}

const RARITY = {
  normal: { name: '일반', color: '#d8cdb8', sell: 25 },
  advanced: { name: '고급', color: '#7db4e8', sell: 85 },
  rare: { name: '희귀', color: '#f0b84a', sell: 230 }
};
const MAX_ENH = 9;
const ENH_SAFE = { weapon: 6, armor: 4 };
/* +1..안전선: 100% 성공. 안전선 초과: 실패 시 장비 증발 */
const ENH_RATE = {
  weapon: { 7: 0.60, 8: 0.45, 9: 0.30 },
  armor: { 5: 0.65, 6: 0.50, 7: 0.40, 8: 0.30, 9: 0.20 }
};
/* 강화 구분: 무기는 무기 주문서(+6 안전), 방어구·티·장갑·망토·장신구는 방어구 주문서(+4 안전) */
function enhCat(kind) { return kind === 'weapon' ? 'weapon' : 'armor'; }
function enhInfo(kind, target) {
  const cat = enhCat(kind);
  const safe = ENH_SAFE[cat];
  if (target <= safe) return { rate: 1, safe: true, destroy: false };
  const r = ENH_RATE[cat][target];
  if (r == null) return null;
  return { rate: r, safe: false, destroy: true };
}
function enhBonus(kind, enh) {
  if (enhCat(kind) === 'weapon') return { atk: enh * 2 };
  return { def: enh * 1, hp: enh * 4 };
}

/* ---------- 소모품 / 주문서 ---------- */
const CONSUMABLES = {
  red: { name: '빨간 물약', short: '빨간', w: 1.5, heal: 0.35, color: '#c33a34', desc: 'HP 35% 회복' },
  orange: { name: '주황 물약', short: '주황', w: 3.5, heal: 0.65, color: '#e08a2e', desc: 'HP 65% 회복' },
  blue: { name: '파란 물약', short: '파란', w: 1.5, mp: 0.5, color: '#3f6fb8', desc: 'MP 50% 회복' },
  haste: { name: '가속 물약', short: '가속', w: 2, buff: 'haste', dur: 3600, color: '#d8b24a', desc: '1시간(60분)간 이동·공격속도 증가' },
  move_haste: { name: '이동 가속 물약', short: '이동가속', w: 2, buff: 'moveHaste', dur: 3600, color: '#3fbf8a', desc: '1시간(60분)간 이동 속도 +35%' },
  atk_haste: { name: '공격 가속 물약', short: '공격가속', w: 2, buff: 'atkHaste', dur: 3600, color: '#d04a9a', desc: '1시간(60분)간 공격 속도 +35%' },
  meat: { name: '구운 고기', short: '고기', w: 2.5, satiety: 35, color: '#b06a3c', desc: '포만감 35% 회복' }
};
const SCROLLS = {
  weapon: { name: '무기 강화 주문서', short: '무기서', w: 1.5, color: '#b9a06a', desc: '대장장이에게 무기 강화에 사용' },
  armor: { name: '방어구 강화 주문서', short: '방어서', w: 1.5, color: '#8fb0c9', desc: '대장장이에게 방어구 강화에 사용' },
  teleport: { name: '순간이동 주문서', short: '순간이', w: 1, color: '#8a7fd0', desc: '같은 지역의 무작위 장소로 워프' },
  return: { name: '귀환 주문서', short: '귀환', w: 1, color: '#6fa8e8', desc: '회색 마을로 즉시 귀환' },
  transform: { name: '변신 주문서', short: '변신', w: 2, color: '#c06a8a', desc: '45초간 검은 기사로 변신 (공격속도 증가)' }
};
const QUICK_SLOTS = [
  { key: 'red', kind: 'potion' }, { key: 'orange', kind: 'potion' }, { key: 'blue', kind: 'potion' }, { key: 'haste', kind: 'potion' },
  { key: 'transform', kind: 'scroll' }, { key: 'teleport', kind: 'scroll' }, { key: 'return', kind: 'scroll' }, { key: 'meat', kind: 'potion' },
  { key: 'move_haste', kind: 'potion' }, { key: 'atk_haste', kind: 'potion' }
];
/* 상점 장비 판매 목록 (기본·중급 방어구/장신구) */
const SHOP_EQUIP = [
  { base: 't1', price: 120 }, { base: 't2', price: 480 },
  { base: 'g1', price: 140 }, { base: 'g2', price: 560 },
  { base: 'c1', price: 150 }, { base: 'c2', price: 620 },
  { base: 'r1', price: 180 }, { base: 'r2', price: 700 },
  { base: 'n1', price: 200 }, { base: 'n2', price: 750 }, { base: 'n3', price: 750 }, { base: 'n4', price: 750 }
];
const SHOP_ITEMS = [
  { kind: 'potion', key: 'red', price: 40 },
  { kind: 'potion', key: 'orange', price: 110 },
  { kind: 'potion', key: 'blue', price: 80 },
  { kind: 'potion', key: 'haste', price: 140 },
  { kind: 'potion', key: 'move_haste', price: 90 },
  { kind: 'potion', key: 'atk_haste', price: 90 },
  { kind: 'potion', key: 'meat', price: 35 },
  { kind: 'scroll', key: 'return', price: 120 },
  { kind: 'scroll', key: 'teleport', price: 90 },
  { kind: 'scroll', key: 'transform', price: 450 }
];

/* ---------- 몬스터 ---------- */
const MONSTERS = {
  scar: {
    name: '허수아비', sprite: 'scarecrow', artScale: 3.2, r: 0.3, lv: 1, hp: 999999, atk: 0, spd: 0,
    exp: 0, gold: [0, 0], aggro: 0, ai: 'dummy', dummy: true, boss: false, noDrop: true
  },
  slime: {
    name: '슬라임', sprite: 'slime', artScale: 2.8, r: 0.28, lv: 1, lvMax: 2, hp: 34, atk: 5, spd: 1.0,
    exp: 9, gold: [2, 7], aggro: 5.2, atkRange: 0.8, cd: 1.5, ai: 'slam', boss: false,
    tele: { shape: 'circle', r: 0.78, dur: 0.55, dmg: 1.0 }
  },
  dog: {
    name: '들개', sprite: 'dog', artScale: 2.8, r: 0.3, lv: 2, lvMax: 3, hp: 44, atk: 7, spd: 1.9,
    exp: 13, gold: [4, 10], aggro: 6.2, atkRange: 2.4, cd: 1.6, ai: 'lunge', boss: false,
    tele: { shape: 'line', len: 2.5, wid: 0.7, dur: 0.5, dmg: 1.1, dashSpeed: 8.0 }
  },
  hobgoblin: {
    name: '홉고블린', sprite: 'hobgoblin', artScale: 3.2, r: 0.3, lv: 3, lvMax: 4, hp: 68, atk: 10, spd: 1.25,
    exp: 21, gold: [8, 16], aggro: 5.5, atkRange: 1.15, cd: 1.7, ai: 'slam', boss: false,
    tele: { shape: 'circle', r: 1.02, dur: 0.65, dmg: 1.2, front: 0.55, knock: 3.2 }
  },
  skeleton: {
    name: '해골 병사', sprite: 'skeleton', artScale: 3.2, r: 0.3, lv: 4, lvMax: 5, hp: 86, atk: 13, spd: 1.2,
    exp: 28, gold: [10, 20], aggro: 5.5, atkRange: 1.25, cd: 1.5, ai: 'cone', boss: false,
    tele: { shape: 'cone', r: 1.35, half: 0.72, dur: 0.55, dmg: 1.15, knock: 2.4 }
  },
  archer: {
    name: '해골 궁수', sprite: 'archer', artScale: 3.2, r: 0.3, lv: 5, lvMax: 6, hp: 66, atk: 12, spd: 1.05,
    exp: 30, gold: [12, 22], aggro: 7.2, atkRange: 6.5, cd: 1.9, ai: 'archer', boss: false,
    tele: { shape: 'line', len: 6.5, wid: 0.5, dur: 0.68, dmg: 1.1, projSpeed: 7.8 }
  },
  ghost: {
    name: '유령', sprite: 'ghost', artScale: 3.0, r: 0.3, lv: 6, lvMax: 7, hp: 74, atk: 15, spd: 1.35,
    exp: 34, gold: [14, 26], aggro: 5.8, atkRange: 1.1, cd: 2.2, ai: 'ghost', boss: false,
    tele: { shape: 'circle', r: 1.1, dur: 0.6, dmg: 1.2, teleport: 1.5 }
  },
  orc: {
    name: '오크 전사', sprite: 'orc', artScale: 3.4, r: 0.34, lv: 8, lvMax: 9, hp: 150, atk: 20, spd: 1.25,
    exp: 60, gold: [28, 48], aggro: 5.8, atkRange: 1.35, cd: 2.0, ai: 'slam', boss: false,
    tele: { shape: 'circle', r: 1.32, dur: 0.85, dmg: 1.3, front: 0.65, knock: 4.2 }
  },
  bknight: {
    name: '흑기사', sprite: 'bknight', artScale: 3.5, r: 0.34, lv: 10, lvMax: 11, hp: 195, atk: 26, spd: 1.55,
    exp: 90, gold: [45, 80], aggro: 6.2, atkRange: 1.4, cd: 1.8, ai: 'bknight', boss: false,
    tele: { shape: 'cone', r: 1.5, half: 0.75, dur: 0.55, dmg: 1.15, knock: 2.8 },
    tele2: { shape: 'line', len: 3.6, wid: 0.65, dur: 0.62, dmg: 1.3, dashSpeed: 9.2 }
  },
  boss: {
    name: '성터의 군주', sprite: 'boss', artScale: 4.2, r: 0.52, lv: 14, hp: 1700, atk: 33, spd: 1.35,
    exp: 700, gold: [450, 600], aggro: 7.5, atkRange: 2.0, cd: 1.6, ai: 'boss', boss: true
  }
};

/* ---------- 지역 맵 구성 ---------- */
/* 맵 바깥 테두리 경계 전용 타일(내부 이동 차단 장애물 없음): '#': 성벽/던전 벽, 'T': 테두리 나무, 'R': 테두리 바위 */
const SOLID_CHARS = { '#': 1, 'T': 1, 'R': 1 };
function isSolidChar(c) { return !!SOLID_CHARS[c]; }

function makeMap(w, h, fill) {
  const g = [];
  for (let y = 0; y < h; y++) g.push(new Array(w).fill(fill));
  return { w, h, g };
}
function mrect(m, x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (i >= 0 && j >= 0 && i < m.w && j < m.h) m.g[j][i] = c;
  }
}
function mset(m, x, y, c) { if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.g[y][x] = c; }
function mget(m, x, y) { if (x < 0 || y < 0 || x >= m.w || y >= m.h) return '#'; return m.g[y][x]; }

function buildTown() {
  // 회색 마을 48×42 (기존 30×24에서 가로 1.6배·세로 1.75배, 면적 약 2.8배)
  // 중앙 광장(샘터·NPC 3명·허수아비 3기)은 가까이 유지하고, 바깥쪽에 산책로와 여유 공간을 넓게 둔다
  const W = 48, H = 42;
  const m = makeMap(W, H, '.');
  // 바깥 성벽
  mrect(m, 0, 0, W, 1, '#'); mrect(m, 0, H - 1, W, 1, '#');
  mrect(m, 0, 0, 1, H, '#'); mrect(m, W - 1, 0, 1, H, '#');
  // 산책로: 바깥쪽 한 바퀴 도는 길 (위 9행 / 아래 33행 / 서쪽 6열 / 동쪽 42열)
  mrect(m, 4, 9, 41, 1, ',');
  mrect(m, 4, 33, 41, 1, ',');
  mrect(m, 6, 9, 1, 25, ',');
  mrect(m, 42, 9, 1, 25, ',');
  // 길: 동서 대로(y 19~20), 남북 대로(x 23~24, 북문까지)
  mrect(m, 1, 19, W - 2, 2, ',');
  mrect(m, 23, 1, 2, H - 2, ',');
  // 석재 광장 (중앙)
  mrect(m, 20, 18, 8, 5, '=');
  mrect(m, 20, 18, 8, 5, '='); // 길 위에 광장 다시 덮기
  // 바깥쪽 키 큰 풀 군락(배경 타일, 통행 가능)
  const tufts = [[3, 3, 3, 5], [9, 3, 5, 4], [30, 3, 5, 4], [39, 3, 5, 5],
    [3, 11, 3, 6], [9, 12, 5, 3], [33, 12, 6, 3], [37, 21, 4, 4],
    [3, 25, 3, 6], [9, 25, 5, 4], [32, 25, 5, 4], [37, 25, 4, 4],
    [3, 35, 4, 4], [10, 35, 6, 4], [20, 35, 7, 4], [32, 35, 6, 4], [40, 35, 4, 4]];
  for (const [x, y, w, h] of tufts) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (mget(m, i, j) === '.') mset(m, i, j, ';');
  // 마을 포탈 (북문) 2x2
  mrect(m, 23, 2, 2, 2, 'P');
  return {
    id: 'town', name: '회색 마을', short: '회색 마을', sub: '안전지대', theme: 'town', safe: true,
    amb: 0.30, fog: false, w: W, h: H, grid: m.g,
    portals: [
      { id: 'p_meadow', fx: 24, fy: 3, target: 'meadow', label: '안개 초원으로 이동', r: 1.05, color: '#6fb07a' }
    ],
    npcs: [
      { id: 'merchant', name: '잡화상인', sprite: 'merchant', fx: 17.9, fy: 19.4, label: '잡화상인과 대화' },
      { id: 'smith', name: '대장장이', sprite: 'smith', fx: 30.1, fy: 19.4, label: '대장장이와 대화' },
      { id: 'guard', name: '경비병', sprite: 'guard', fx: 25.9, fy: 15.1, label: '경비병과 대화' }
    ],
    scarecrows: [
      { id: 'sc1', fx: 16.5, fy: 27.5 }, { id: 'sc2', fx: 19.4, fy: 26.8 }, { id: 'sc3', fx: 17.6, fy: 30.2 }
    ],
    spawns: [], boss: null,
    entry: { fx: 24, fy: 24 },
    // 회복 샘터: 장애물·오브젝트 없이 바닥 물빛 연출만 남긴다(game.js 회복 판정용 좌표)
    fountain: { fx: 24, fy: 20 }
  };
}

function buildMeadow() {
  // 안개 초원 64×54 (기존 36×28에서 가로 1.78배·세로 1.93배, 면적 약 3.4배)
  const W = 64, H = 54;
  const m = makeMap(W, H, '.');
  // 테두리: 나무·바위 (한 칸 두께)
  for (let x = 0; x < W; x++) { mset(m, x, 0, 'T'); mset(m, x, H - 1, 'T'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, 'T'); mset(m, W - 1, y, 'T'); }
  for (let i = 2; i < W - 2; i += 3) { mset(m, i, 0, 'R'); mset(m, i, H - 1, 'R'); }
  for (let i = 2; i < H - 2; i += 3) { mset(m, 0, i, 'R'); mset(m, W - 1, i, 'R'); }
  // 내부 장애물(연못·나무·바위)은 모두 제거 — 테두리 경계와 바닥 연출만 남긴다
  // 흙길: 남서 포탈 → 동쪽 → 북쪽 → 동쪽 → 북쪽 → 던전 입구
  mrect(m, 10, 48, 22, 1, ',');
  mrect(m, 30, 30, 1, 19, ',');
  mrect(m, 30, 30, 22, 1, ',');
  mrect(m, 50, 14, 1, 17, ',');
  mrect(m, 50, 14, 5, 1, ',');
  mrect(m, 54, 7, 1, 8, ',');
  // 키 큰 풀 군락
  const tufts = [[6, 30, 4, 3], [12, 10, 5, 3], [26, 6, 4, 3], [40, 4, 5, 3], [56, 20, 4, 4],
    [6, 38, 3, 4], [20, 38, 5, 3], [38, 38, 4, 3], [44, 24, 4, 3], [14, 20, 4, 3],
    [22, 14, 5, 2], [44, 44, 4, 3], [8, 6, 4, 3], [36, 20, 4, 2], [26, 20, 3, 3], [10, 40, 4, 3]];
  for (const [x, y, w, h] of tufts) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (mget(m, i, j) === '.') mset(m, i, j, ';');
  // 포탈: 마을 귀환 (2x2 남서) / 던전 1층 입구 (2x2 북동)
  mrect(m, 8, 47, 2, 2, 'P');
  mrect(m, 54, 5, 2, 2, 'P');
  return {
    id: 'meadow', name: '안개 초원', short: '안개 초원', sub: '초원 필드', theme: 'meadow', safe: false,
    amb: 0.42, fog: true, w: W, h: H, grid: m.g,
    portals: [
      { id: 'p_town', fx: 9, fy: 48, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' },
      { id: 'p_d1', fx: 55, fy: 6, target: 'dungeon1', label: '해골 묘실 1층으로 내려가기', r: 1.05, color: '#9a7fd0' }
    ],
    npcs: [], scarecrows: [], boss: null,
    entry: { fx: 10.2, fy: 48 },
    entryFrom: { dungeon1: { fx: 53.4, fy: 7.2 }, town: { fx: 10.2, fy: 48 } },
    spawns: [
      { fx: 13, fy: 44, type: 'slime' }, { fx: 18, fy: 42, type: 'slime' }, { fx: 22, fy: 45, type: 'slime' },
      { fx: 11, fy: 34, type: 'slime' }, { fx: 24, fy: 35, type: 'slime' }, { fx: 17, fy: 28, type: 'slime' },
      { fx: 38, fy: 45, type: 'slime' }, { fx: 33, fy: 41, type: 'slime' }, { fx: 46, fy: 40, type: 'slime' },
      { fx: 27, fy: 44, type: 'slime' }, { fx: 58, fy: 42, type: 'slime' },
      { fx: 14, fy: 24, type: 'dog' }, { fx: 22, fy: 20, type: 'dog' }, { fx: 34, fy: 24, type: 'dog' },
      { fx: 40, fy: 18, type: 'dog' }, { fx: 44, fy: 34, type: 'dog' }, { fx: 52, fy: 40, type: 'dog' },
      { fx: 58, fy: 30, type: 'dog' }, { fx: 48, fy: 44, type: 'dog' }, { fx: 36, fy: 48, type: 'dog' },
      { fx: 8, fy: 28, type: 'dog' },
      { fx: 30, fy: 14, type: 'hobgoblin' }, { fx: 38, fy: 10, type: 'hobgoblin' }, { fx: 46, fy: 8, type: 'hobgoblin' },
      { fx: 58, fy: 14, type: 'hobgoblin' }, { fx: 52, fy: 20, type: 'hobgoblin' }, { fx: 20, fy: 10, type: 'hobgoblin' },
      { fx: 10, fy: 18, type: 'hobgoblin' }
    ]
  };
}

/* 던전 바닥 장식(균열 'c' / 이끼 'm' / 석재 '=') — 전부 통행 가능한 배경 타일 */
function floorDecorTile(x, y) {
  let h = (Math.imul(x + 17, 374761393) + Math.imul(y + 31, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13;
  const r = (h >>> 0) % 100;
  if (r < 7) return 'c';
  if (r < 12) return 'm';
  return '=';
}

function buildDungeon1() {
  // 해골 묘실 1층 62×52 (기존 34×28에서 가로 1.82배·세로 1.86배, 면적 약 3.4배)
  // 내부 벽·기둥·화로·관 없이 사방이 트인 석재 바닥 — 바깥 테두리 벽만 남긴다
  const W = 62, H = 52;
  const m = makeMap(W, H, '=');
  for (let x = 0; x < W; x++) { mset(m, x, 0, '#'); mset(m, x, H - 1, '#'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, '#'); mset(m, W - 1, y, '#'); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) mset(m, x, y, floorDecorTile(x, y));
  // 석실 바닥 문양(배경 연출, 통행 가능)
  mrect(m, 29, 43, 6, 3, 'c');
  mrect(m, 26, 22, 10, 5, 'c'); mset(m, 24, 20, 'm'); mset(m, 36, 27, 'm'); mset(m, 22, 27, 'm');
  mset(m, 5, 22, 'm'); mset(m, 9, 26, 'c'); mset(m, 52, 20, 'c'); mset(m, 26, 5, 'c'); mset(m, 35, 5, 'c');
  for (const [x, y, w, h] of [[44, 40, 5, 3], [8, 40, 5, 3], [44, 8, 5, 3], [14, 32, 4, 2], [48, 30, 4, 2], [12, 12, 4, 3]]) mrect(m, x, y, w, h, 'c');
  for (const [x, y] of [[18, 40], [42, 22], [30, 30], [10, 34], [50, 46], [38, 14]]) mset(m, x, y, 'm');
  // 포탈: 입구 귀환 (2x2 남쪽 중앙), 동쪽 계단 → 던전 2층 (2x2 동쪽)
  mrect(m, 30, 46, 2, 2, 'P'); // cols 30-31 rows 46-47 → center (31,47)
  mrect(m, 57, 25, 2, 2, 'P'); // cols 57-58 rows 25-26 → center (58,26)
  return {
    id: 'dungeon1', name: '해골 묘실', short: '해골 묘실 1층', sub: '지하 던전 1층', theme: 'dungeon1', safe: false,
    amb: 0.66, fog: false, w: W, h: H, grid: m.g, indoor: true,
    portals: [
      { id: 'p_town', fx: 31, fy: 47, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' },
      { id: 'p_d2', fx: 58, fy: 26, target: 'dungeon2', label: '검은 성터 2층으로 내려가기', r: 1.05, color: '#d06a5a' },
      { id: 'p_meadow', fx: 31, fy: 47, target: 'meadow', label: '안개 초원으로 돌아가기', r: 0.01, color: '#6fb07a', hidden: true }
    ],
    npcs: [], scarecrows: [], boss: null,
    entry: { fx: 31, fy: 45.4 },
    entryFrom: { dungeon2: { fx: 56.8, fy: 26.5 }, town: { fx: 31, fy: 45.4 }, meadow: { fx: 31, fy: 45.4 } },
    spawns: [
      { fx: 30, fy: 36, type: 'skeleton' }, { fx: 33, fy: 34, type: 'skeleton' }, { fx: 27, fy: 35, type: 'skeleton' },
      { fx: 32, fy: 42, type: 'skeleton' }, { fx: 12, fy: 34, type: 'skeleton' }, { fx: 16, fy: 30, type: 'skeleton' },
      { fx: 40, fy: 38, type: 'skeleton' }, { fx: 46, fy: 42, type: 'skeleton' }, { fx: 20, fy: 16, type: 'skeleton' },
      { fx: 44, fy: 18, type: 'skeleton' }, { fx: 30, fy: 12, type: 'skeleton' },
      { fx: 8, fy: 34, type: 'archer' }, { fx: 10, fy: 26, type: 'archer' }, { fx: 26, fy: 8, type: 'archer' },
      { fx: 38, fy: 8, type: 'archer' }, { fx: 52, fy: 24, type: 'archer' }, { fx: 54, fy: 30, type: 'archer' },
      { fx: 14, fy: 44, type: 'archer' }, { fx: 48, fy: 14, type: 'archer' },
      { fx: 34, fy: 6, type: 'ghost' }, { fx: 40, fy: 12, type: 'ghost' }, { fx: 10, fy: 12, type: 'ghost' },
      { fx: 22, fy: 44, type: 'ghost' }, { fx: 52, fy: 44, type: 'ghost' }, { fx: 44, fy: 26, type: 'ghost' },
      { fx: 24, fy: 26, type: 'ghost' }
    ]
  };
}

function buildDungeon2() {
  // 검은 성터 2층 68×56 (기존 36×30에서 가로 1.89배·세로 1.87배, 면적 약 3.5배)
  // 내부 벽·기둥·화로·관 없이 사방이 트인 석재 바닥 — 바깥 테두리 벽만 남긴다
  const W = 68, H = 56;
  const m = makeMap(W, H, '=');
  for (let x = 0; x < W; x++) { mset(m, x, 0, '#'); mset(m, x, H - 1, '#'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, '#'); mset(m, W - 1, y, '#'); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) mset(m, x, y, floorDecorTile(x, y));
  // 아레나·방 바닥 균열·이끼(배경 연출, 통행 가능)
  for (const [x, y, w, h] of [[20, 11, 7, 5], [37, 22, 9, 5], [28, 17, 5, 4], [41, 11, 5, 5], [22, 26, 7, 4]]) mrect(m, x, y, w, h, 'c');
  for (const [x, y] of [[18, 15], [44, 18], [30, 28], [39, 7], [26, 7], [46, 26], [35, 20]]) mset(m, x, y, 'm');
  mset(m, 35, 47, 'c'); mset(m, 31, 37, 'm');
  mset(m, 7, 17, 'c'); mset(m, 11, 24, 'c'); mset(m, 54, 24, 'c'); mset(m, 57, 17, 'c'); mset(m, 57, 20, 'm');
  for (const [x, y] of [[10, 44], [58, 44], [14, 10], [52, 34], [24, 48], [44, 48]]) mset(m, x, y, 'c');
  // 포탈: 남쪽 귀환 (2x2)
  mrect(m, 33, 50, 2, 2, 'P'); // cols 33-34 rows 50-51 → center (34,51)
  return {
    id: 'dungeon2', name: '검은 성터', short: '검은 성터 2층', sub: '지하 던전 2층 · 보스', theme: 'dungeon2', safe: false,
    amb: 0.70, fog: false, w: W, h: H, grid: m.g, indoor: true,
    portals: [
      { id: 'p_town', fx: 34, fy: 51, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' },
      { id: 'p_d1', fx: 34, fy: 51, target: 'dungeon1', label: '해골 묘실 1층으로 돌아가기', r: 0.01, color: '#9a7fd0', hidden: true }
    ],
    npcs: [], scarecrows: [], boss: { fx: 34, fy: 19, type: 'boss' },
    entry: { fx: 34, fy: 50.2 }, entryUp: { fx: 34, fy: 50.6 },
    entryFrom: { dungeon1: { fx: 34, fy: 50.6 }, town: { fx: 34, fy: 50.2 }, meadow: { fx: 34, fy: 50.6 } },
    spawns: [
      { fx: 8, fy: 18, type: 'orc' }, { fx: 7, fy: 25, type: 'orc' }, { fx: 58, fy: 25, type: 'orc' }, { fx: 60, fy: 18, type: 'orc' },
      { fx: 19, fy: 13, type: 'orc' }, { fx: 48, fy: 14, type: 'orc' }, { fx: 12, fy: 38, type: 'orc' }, { fx: 55, fy: 40, type: 'orc' },
      { fx: 24, fy: 30, type: 'orc' }, { fx: 44, fy: 30, type: 'orc' }, { fx: 16, fy: 44, type: 'orc' }, { fx: 52, fy: 46, type: 'orc' },
      { fx: 20, fy: 30, type: 'bknight' }, { fx: 46, fy: 30, type: 'bknight' }, { fx: 25, fy: 20, type: 'bknight' }, { fx: 43, fy: 20, type: 'bknight' },
      { fx: 30, fy: 26, type: 'bknight' }, { fx: 38, fy: 26, type: 'bknight' }, { fx: 14, fy: 16, type: 'bknight' }, { fx: 55, fy: 20, type: 'bknight' },
      { fx: 26, fy: 42, type: 'bknight' }, { fx: 42, fy: 42, type: 'bknight' }
    ]
  };
}

const ZONES = {
  town: buildTown(),
  meadow: buildMeadow(),
  dungeon1: buildDungeon1(),
  dungeon2: buildDungeon2()
};
const ZONE_ORDER = ['town', 'meadow', 'dungeon1', 'dungeon2'];

/* 지역별 맵 메타 후처리: 고체 타일 판정 */
for (const zid in ZONES) {
  const z = ZONES[zid];
  z.id = zid;
  z.solid = new Uint8Array(z.w * z.h);
  for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (isSolidChar(z.grid[y][x])) z.solid[y * z.w + x] = 1;
}

/* ---------- 몬스터 레벨 보정 ---------- */
function monsterStats(type, lv) {
  const d = MONSTERS[type];
  const dl = (lv && d.lvMax) ? (lv - d.lv) : 0;
  return {
    name: d.name, lv: lv || d.lv,
    hp: Math.round(d.hp * (1 + 0.22 * dl)),
    atk: d.atk * (1 + 0.15 * dl),
    exp: Math.round(d.exp * (1 + 0.15 * dl)),
    gold: d.gold
  };
}
