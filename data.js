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
  sound: 'dark_ruin_rpg_sound', kills: 'dark_ruin_rpg_kills',
  autoOn: 'dark_ruin_rpg_auto_on', offlineTs: 'dark_ruin_rpg_offline_ts', offlineZone: 'dark_ruin_rpg_offline_zone',
  dolls: 'dark_ruin_rpg_dolls', powerSave: 'dark_ruin_rpg_power_save', autoSell: 'dark_ruin_rpg_auto_sell',
  transform: 'dark_ruin_rpg_transform'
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
  },
  /* ---------- 신규 몬스터 12종 도트 스프라이트 ---------- */
  scorpion: {
    pal: { o:'#1c100b', R:'#b05a30', r:'#7a3a22', d:'#4a2216', k:'#ffcf5a' },
    rows: [
      '..o...........','.oRo....oooo..','.oRko..oRRRRo.','..oRo.oRrrrro.','...oRooRrrrro.',
      '..ooRrrrrrrrro','.oRRrkrrrkrrdo','oRRdro..odRRo.','oRdo......oRo.','.oo.......oo..'
    ]
  },
  sandlizard: {
    pal: { o:'#23160d', S:'#c9a262', s:'#a07a44', d:'#6e4e2a', k:'#2a1a10', w:'#f0dca8' },
    rows: [
      '.....oooo.....','...ooSSSSoo...','.ooSSsSSsSSoo.','oSSskSssskSsSo','oSssSsssssSddo',
      '.oSSsSSSSSdo..','..oSSo..oSso..','..odo....odo..'
    ]
  },
  emberimp: {
    pal: { o:'#1e0c08', R:'#d84a24', r:'#9a2c18', Y:'#ffb84a', y:'#ffe08a', k:'#1a0a06', w:'#fff0c8', D:'#5a1a10' },
    rows: [
      '....o..o....','...oYooYo...','..oYYRRYYo..','..oRRRRRRo..','..oRkRRkRo..','..oRRwwRRo..',
      '.ooRRRRRRoo.','.oRrRYYRrRo.','.oRrRRRRrRo.','..oRrrrrRo..','..oRR..RRo..','..oD....Do..',
      '..oD....Do..','..oo....oo..'
    ]
  },
  frostwolf: {
    pal: { o:'#182430', W:'#e6f0f8', w:'#b9cfe0', b:'#7fa2bc', d:'#4d6b84', k:'#2b6fb8', n:'#1c2a38' },
    rows: [
      '...........oo.','..o.......oWWo','.oWo.....oWWWo','.oWWo...oWkWWo','.oWWWoooWWWWWo',
      '..oWWWWWWWWWwo','..oWWWWWWWWwno','...owWWWWWwo..','...oww..owwo..','...ob....ob...','...oo....oo...'
    ]
  },
  icespirit: {
    pal: { o:'#0f1e2e', I:'#9ad8f0', i:'#5fa8d0', W:'#e8f8ff', b:'#3f7aa8', d:'#274f6e', k:'#ffffff' },
    rows: [
      '.....oo.....','....oWWo....','...oWIIWo...','..oWIkIIWo..','..oWIkIIWo..','..oWIIIiWo..',
      '.ooWIIIIWoo.','.oWIiIIiIWo.','.oWiIiiIiWo.','..oWiiiiWo..','..oIiiiiIo..','...oIiiIo...',
      '....oiio....','.....oo.....'
    ]
  },
  frostgiant: {
    pal: { o:'#142231', I:'#cfe6f4', i:'#8fb8d2', b:'#5a86a4', d:'#36607e', W:'#f2fbff', k:'#8fe0ff' },
    rows: [
      '.....oooooo.....','....oIIIIIIo....','...oIIiIIiIIo...','...oIkiIIikIo...','...oIiiiiiiIo...',
      '....oIiiiiIo....','..ooIIiiiiIIoo..','.oIIIiIIIIiIIIo.','oIIbIiIIIIiIbIIo','oIIbIiIIIIiIbIIo',
      'oWIbIiIIIIiIbIo.','.oIbIIiiiIIbIo..','..ooIIiiiiIIoo..','...oIIiiiiIIo...','...oIIo..oIIo...',
      '...oIIo..oIIo...','..oIIIo..oIIIo..','..oIIbo..obIIo..','..oIIbo..obIIo..','..ooooo..ooooo..'
    ]
  },
  flameimp: {
    pal: { o:'#1f0b06', Y:'#ffe08a', y:'#ffb84a', O:'#f07a24', R:'#9a2c16', r:'#5a1810', k:'#3a1208', w:'#fff4d8' },
    rows: [
      '..y..oo..y..','..yYoYYoYy..','.oYYOOOOYYo.','.oYOkOOkOYo.','.oYOOwwOOYo.','..oOOOOOOo..',
      '.ooRROORRoo.','.oRrOOOOrRo.','.oRrRRRRrRo.','..oRRrrRRo..','..oRR..RRo..','..oR....Ro..',
      '..oo....oo..'
    ]
  },
  lavagolem: {
    pal: { o:'#120c0b', K:'#3a2c2a', k:'#241a18', L:'#ff8a30', l:'#ffcf6a', d:'#1e1514' },
    rows: [
      '.....oooooo.....','....oKKKKKKo....','...oKKlKKlKKo...','...oKkKKKKkKo...','...oKKLKKLKKo...',
      '....oKKKKKKo....','..ooKKKKKKKKoo..','.oKKkKKKKKKkKKo.','oKKkKKlKKlKKkKKo','oKkKKKLKKLKKKkKo',
      'oKkKKkKKKKkKKkKo','.oKKkKKLLKKkKKo.','..ooKKKkKKKoo...','...oKKo..oKKo...','...oKKo..oKKo...',
      '..oKKKo..oKKKo..','..oKKKo..oKKKo..','..ooooo..ooooo..'
    ]
  },
  hellhound: {
    pal: { o:'#150a09', D:'#4a2420', d:'#2a1210', L:'#ff7a30', k:'#ffca4a' },
    rows: [
      '...........oo.','..o.......oDDo','.oDo.....oDkDo','.oDDo...oDDDDo','.oDDDoooDLLDDo',
      '..oDDDDDDDDDdo','..oDDDDDDDDddo','...odDDDDDdo..','...odd..oddo..','...oDo...oDo..','...oo....oo...'
    ]
  },
  abysstracker: {
    pal: { o:'#0e0a14', P:'#3a2a52', p:'#241a34', V:'#8a5ad0', k:'#c8a0ff', G:'#9a8aa8' },
    rows: [
      '.....oooo.....','....oPPPPo....','...oPPVVPPo...','...oPkPPkPo...','...oPPppPPo...',
      '..ooPPPPPPoo..','.oPpPPVVPPpPo.','.oPpPPPPPPpPo.','.oGpPPPPPPpGo.','..oPPpPPPPo...',
      '...oPPppPPo...','...oPpoopPo...','...oPpo.oPo...','...oPPo.oPo...','...ooo..ooo...'
    ]
  },
  fallenpaladin: {
    pal: { o:'#0f0b14', A:'#4a3a66', a:'#2c2140', G:'#b89a54', g:'#6e5a30', k:'#c07aff' },
    rows: [
      '.o..oooooo..o.','ooAoAAAAAAoAoo','.oAAAAAAAAAAo.','..oAkkAAkkAo..','..oAAAAAAAAo..',
      '..ooAggggAoo..','.oAAaAAAAaAAo.','.oAAaAGGAaAAo.','.oAAaAAAAaAAo.','.oAAaaGGaaAAo.',
      '..oAaAAAAaAo..','..oAAaAAaAAo..','..oAaAAAAaAo..','..oAAo..oAAo..','..oAAo..oAAo..',
      '..oAAo..oAAo..','..ooo....ooo..'
    ]
  },
  voidmage: {
    pal: { o:'#0c0814', P:'#4a3478', p:'#2c1e4c', V:'#b07af0', k:'#e8d0ff', d:'#1a1230', C:'#7fe0ff' },
    rows: [
      '....oooo....','...oPPPPo...','..oPPPPPPo..','..oPkkkkPo..','..oPkddkPo..','..oPPddPPo..',
      '..oPPCCPPo..','.oPPPPPPPPo.','.oPpPPPPpPo.','.oPpPVVPpPo.','.oPpPPPPpPo.','.oPppPPppPo.',
      '.oPppppppPo.','..oPppppPo..','..oPpoopPo..','...oo..oo...'
    ]
  },
  /* ---------- 신규 보스 2종 도트 스프라이트 ---------- */
  ignis: {
    pal: { o:'#170b08', A:'#b8361e', a:'#6e1c12', k:'#ffe07a', g:'#e6b455', y:'#ff9a3a', Y:'#ffd66a', d:'#2c1612' },
    rows: [
      '...y..oooooo..y...','..yYyoAAAAAAoyYy..','..oYYAAAAAAAAYYo..','...oAAAAkkAAAAo...',
      '...oAAAAAAAAAAo...','..oAAkkAAAAkkAAo..','..oAAAAAAAAAAAAo..','..oAAggggggggAAo..',
      '..oAaggaggaggaAo..','...oAAAAAAAAAAo...','.oAAAoAAAAAAoAAAo.','.oAAAoAAggAAoAAAo.',
      '.oAAAoAAggAAoAAAo.','.oAAAoAAAAAAoAAAo.','..oAAoAAAAAAoAAo..','..oAAoAgAAgAoAAo..',
      '...ooAAggggAAoo...','....oAAAAAAAAo....','....oAAooooAAo....','....oAAo..oAAo....',
      '....oAAo..oAAo....','....oAAo..oAAo....','...oAAAo..oAAAo...','...ooooo..ooooo...'
    ]
  },
  abyssking: {
    pal: { o:'#0b0812', A:'#4a3478', a:'#2a1d48', G:'#e0b455', g:'#8a6a34', V:'#c07aff', k:'#f0d8ff', d:'#1a1230' },
    rows: [
      '.....oooooooo.....','....oGGGGGGGGo....','...oGGgAAAAgGGo...','...oAkkAAAAkkAo...',
      '...oAAAAAAAAAAo...','..oAAVVVVVVVVAAo..','..oAAVkkVVkkVAAo..','..oAAVVVVVVVVAAo..',
      '..oAAggggggggAAo..','...oAAAAAAAAAAo...','.oAAAoAAAAAAoAAAo.','.oAAAoAAGGAAoAAAo.',
      '.oAAAoAAGGAAoAAAo.','.oAAAoAAAAAAoAAAo.','..oAAoAAAAAAoAAo..','..oAAoAgAAgAoAAo..',
      '...ooAAggggAAoo...','....oAAAAAAAAo....','....oAAooooAAo....','....oAAo..oAAo....',
      '....oAAo..oAAo....','....oAAo..oAAo....','...oAAAo..oAAAo...','...ooooo..ooooo...'
    ]
  },
  /* ---------- 변신 7단계 도트 스프라이트 (10레벨마다 해금) ---------- */
  tskeleton: {
    pal: { o:'#100f14', W:'#e6e2d0', w:'#b3ae98', d:'#1e1c24', b:'#3a4458', B:'#566684', k:'#8fe0ff' },
    rows: [
      '....oooo....','...oWWWWo...','..oWWWWWWo..','..oWkWWkWo..','..oWWddWWo..','...oWddWo...',
      '..oobWWboo..','.oWWwWWwWWo.','.oWwwWWwwWo.','.oWbbbbbbWo.','..obBbbBbo..','..oWbWWbWo..',
      '..oWW..WWo..','..oww..wwo..','..oWW..WWo..','..ooo..ooo..'
    ]
  },
  torc: {
    pal: { o:'#0f140c', G:'#6d9448', g:'#496a32', A:'#7a8290', a:'#4a525e', R:'#c83a2a', r:'#8a241a', k:'#ffe08a', w:'#f0ead2' },
    rows: [
      '....oooo....','...oGGGGo...','..oGGGGGGo..','..oGkGGkGo..','..oGwwwwGo..','...oGGGGo...',
      '.oAAGGGGAAo.','oAAGGrrGGAAo','oAAGGrrGGAAo','.oAGGGGGGAo.','.oAAGGGGAAo.','..oGGGGGGo..',
      '..oGaaaaGo..','..oGG..GGo..','..oGG..GGo..','..oaa..aao..','..ooo..ooo..'
    ]
  },
  tdarkarcher: {
    pal: { o:'#0c1010', D:'#26382c', d:'#16221b', K:'#3f5a44', k:'#d8a0ff', G:'#5a4a34', g:'#3a2f20' },
    rows: [
      '....oooo....','...oDDDDo...','..oDDDDDDo..','..oDkDDkDo..','..oDDddDDo..','...oDddDo...',
      '..ooDDDDoo..','.oDKDDDDKDo.','.oDgDDDDgDo.','.oDgDDDDgDo.','..oDDDDDDo..','..oDDddDDo..',
      '..oDD..DDo..','..odD..Ddo..','..oDD..DDo..','..ooo..ooo..'
    ]
  },
  tdarkknight: {
    pal: { o:'#0b0a0e', A:'#4a4654', a:'#2a2732', h:'#8a8796', k:'#ff5a4a', G:'#b89650', g:'#6e5a30', R:'#7a1c20' },
    rows: [
      '.o..oooo..o.','ooAoAAAAoAoo','.oAAAAAAAAo.','..oAkkkkAo..','..oAaAAaAo..','..ooAAAAoo..',
      '.oAAaGGaAAo.','.oAaaGGaaAo.','.oAaaaaaaAo.','..oAaaaaAo..','..oaAAAAao..','..oaaaaaao..',
      '..oAA..AAo..','..oaa..aao..','..oAA..AAo..','..oaa..aao..','..ooo..ooo..'
    ]
  },
  tdarkmage: {
    pal: { o:'#0d0914', P:'#5a3f96', p:'#35255c', V:'#9a6ae0', k:'#f0d0ff', G:'#c9a45a', g:'#6e5a30', d:'#1d1430' },
    rows: [
      '....oooo....','...oPPPPo...','..oPPPPPPo..','..oPddddPo..','..oPdkkdPo..','...oPddPo...',
      '..oPVVVVPo..','.oPPGggGPPo.','.oPpPPPPpPo.','.oPpPVVPpPo.','.oPpPPPPpPo.','.oPppPPppPo.',
      '.oPppppppPo.','..oPppppPo..','..oPp..pPo..','..ooo..ooo..'
    ]
  },
  darkelf: {
    pal: { o:'#0c0a12', H:'#2e2340', h:'#4a3a66', s:'#c9a6d8', k:'#ff4f6a', A:'#231c30', a:'#15101d', P:'#6a3b8a', p:'#3d2154', w:'#cfd6e8', G:'#8a6a30' },
    rows: [
      '....oooo....','...oHHHHo...','..oHhhhhHo..','..oHskksHo..','..oHsGGsHo..','...oHssHo...',
      '..oPPAApPo..','.oPAAwwAAo..','.oPpAAAApo..','.oPAAaaAAo..','..oPAAAAo...','..oPpAApPo..',
      '..oaa..aao..','..oAA..AAo..','..oaa..aao..','..ooo..ooo..'
    ]
  },
  lord: {
    pal: { o:'#0e0b0a', h:'#d7dee9', s:'#d8b28c', k:'#2a1f18', B:'#244a7a', b:'#173054', G:'#e6c05a', g:'#8a6a30', R:'#8a2a2a' },
    rows: [
      '....oooo....','...oGGGGo...','..oGhhhhGo..','..oGskssGo..','..oGssssGo..','...oGssGo...',
      '.oRBBGGBBo..','oRBBGggGBBo.','oRBbBGGbBbo.','oRBbBBBBbbo.','.oRBBbbBBo..','..oBBBBBBo..',
      '..oBB..BBo..','..obb..bbo..','..oBB..BBo..','..ooo..ooo..'
    ]
  },
  dragoon: {
    pal: { o:'#120a08', R:'#8a2a24', r:'#5d1a16', A:'#5a5866', a:'#34323e', h:'#c8ccd8', k:'#ffb84a', G:'#c9a45a', g:'#6e5a30', H:'#e8e2d2' },
    rows: [
      '..o......o..','..oHo..oHo..','..oRRRRRRo..','..oAkkkkAo..','..oAaAAaAo..','...oAAAAo...',
      '.oAAGggGAAo.','oAARRRRRRAAo','oAaRRGGRRaAo','oAaRRRRRRaAo','.oAARRRRAAo.','..oRRrrRRo..',
      '..oAA..AAo..','..oaa..aao..','..oAA..AAo..','..ooo..ooo..'
    ]
  },
  tflameknight: {
    pal: { o:'#170a07', R:'#b83a22', r:'#7a2214', G:'#e6b455', g:'#8a6a30', Y:'#ffb84a', y:'#ffe08a', k:'#fff2c0' },
    rows: [
      '....y..y....','...yYooYy...','...oYYYYo...','..oRRRRRRo..','..oRkRRkRo..','..oRRggRRo..',
      '...oRRRRo...','.oGGRRRRGGo.','.oRrRYYRrRo.','.oRrRYYRrRo.','..oRRGGRRo..','..oRRRRRRo..',
      '..oRr..rRo..','..oRR..RRo..','..oRR..RRo..','..orr..rro..','..ooo..ooo..'
    ]
  },
  truinlord: {
    pal: { o:'#0b0812', V:'#5a3f96', v:'#35255c', G:'#e6c05a', g:'#8a6a30', Y:'#c89aff', y:'#f0d8ff', k:'#ffffff' },
    rows: [
      '...y.oooo.y...','..yYoGGGGoYy..','..oGGGGGGGGo..','...oVVVVVVo...','..oVVyVVyVVo..',
      '..oVVvvvvVVo..','...oVVVVVVo...','.oGGVVVVVVGGo.','.oGvVVYYVVvGo.','.oGvVVYYVVvGo.',
      '.oGvVVVVVVvGo.','..oVVvVVvVVo..','..oVVGGGGVVo..','..oVVvVVvVVo..','...oVVVVVVo...',
      '...oVVooVVo...','...oVVooVVo...','..oVVo..oVVo..','..oGGo..oGGo..','..ooo....ooo..'
    ]
  }
,
  /* ---------- 변신 상위 8단계 도트 스프라이트 (Lv.80~300) ---------- */
  tfrostknight: {
    pal: { o:'#09121e', A:'#3f6490', a:'#233c58', h:'#cfeaff', k:'#7fe8ff', G:'#e8f6ff', g:'#6d94b8', R:'#2a6fb0', H:'#f2fbff' },
    rows: ['H...oooo...H','ooAoAAAAoAoo','.oAAAAAAAAo.','..oAkkkkAo..','..oAaAAaAo..','..ooAAAAoo..','.oAAaGGaAAo.','.oAaaGGaaAo.','.oAaaaaaaAo.','..oAaaaaAo..','..oaAAAAao..','..oaaaaaao..','..oAA..AAo..','..oaa..aao..','..oAA..AAo..','..oaa..aao..','..ooo..ooo..']
  },
  tstormarcher: {
    pal: { o:'#0a1416', D:'#1f5566', d:'#12323e', K:'#3f9ab0', k:'#fff27a', G:'#8a6a30', g:'#5a4a20' },
    rows: ['.....oo.....','....oDDo....','...oDDDDo...','..oDDDDDDo..','..oDkDDkDo..','..oDDddDDo..','...oDddDo...','..ooDDDDoo..','.oDKDDDDKDo.','.oDgDDDDgDo.','.oDgDDDDgDo.','..oDDDDDDo..','..oDDddDDo..','..oDD..DDo..','..odD..Ddo..','..oDD..DDo..','..ooo..ooo..']
  },
  tbloodmage: {
    pal: { o:'#150810', P:'#7a1c2e', p:'#45101e', V:'#ff4a5e', k:'#ffe0d0', G:'#d8b05a', g:'#7a5a30', d:'#2a0c14' },
    rows: ['.....oo.....','....oPPo....','...oPPPPo...','..oPPPPPPo..','..oPddddPo..','..oPdkkdPo..','...oPddPo...','..oPVVVVPo..','.oPPGggGPPo.','.oPpPPPPpPo.','.oPpPVVPpPo.','.oPpPPPPpPo.','.oPppPPppPo.','.oPppppppPo.','..oPppppPo..','..oPp..pPo..','..ooo..ooo..']
  },
  tdragonknight: {
    pal: { o:'#150a08', A:'#5a3a3a', a:'#33211f', h:'#d8c8c0', k:'#ffb84a', G:'#e6b455', g:'#8a6a30', R:'#c23a24', r:'#7a1e12', H:'#ffe9c0' },
    rows: ['H.o......o.H','..oHo..oHo..','..oRRRRRRo..','..oAkkkkAo..','..oAaAAaAo..','...oAAAAo...','.oAAGggGAAo.','oAARRRRRRAAo','oAaRRGGRRaAo','oAaRRRRRRaAo','.oAARRRRAAo.','..oRRrrRRo..','..oAA..AAo..','..oaa..aao..','..oAA..AAo..','..ooo..ooo..']
  },
  tabysslord: {
    pal: { o:'#08060e', h:'#c9bfe6', s:'#b9a0d0', k:'#ff4f6a', B:'#3a2a6a', b:'#221844', G:'#e6c05a', g:'#8a6a30', R:'#7a2a5a', Y:'#f0d8ff' },
    rows: ['.Y.Y.YY.Y.Y.','Y..Y....Y..Y','....oooo....','...oGGGGo...','..oGhhhhGo..','..oGskssGo..','..oGssssGo..','...oGssGo...','.oRBBGGBBo..','oRBBGggGBBo.','oRBbBGGbBbo.','oRBbBBBBbbo.','.oRBBbbBBo..','..oBBBBBBo..','..oBB..BBo..','..obb..bbo..','..oBB..BBo..','..ooo..ooo..']
  },
  tskyguardian: {
    pal: { o:'#0a1220', V:'#d8e6f6', v:'#9db6d4', G:'#e8c96a', g:'#8a6a30', Y:'#8fe6ff', y:'#ffffff', W:'#bfe0ff' },
    rows: ['......YYYYYY......','.....y.oooo.y.....','....yYoGGGGoYy....','....oGGGGGGGGo....','.....oVVVVVVo.....','W...oVVyVVyVVo...W','WW..oVVvvvvVVo..WW','WW...oVVVVVVo...WW','WW.oGGVVVVVVGGo.WW','WW.oGvVVYYVVvGo.WW','WW.oGvVVYYVVvGo.WW','W..oGvVVVVVVvGo..W','W...oVVvVVvVVo...W','....oVVGGGGVVo....','....oVVvVVvVVo....','.....oVVVVVVo.....','.....oVVooVVo.....','.....oVVooVVo.....','....oVVo..oVVo....','....oGGo..oGGo....','....ooo....ooo....']
  },
  tchaosking: {
    pal: { o:'#0d0609', A:'#6a1c34', a:'#3a0e1e', k:'#ff3a6a', g:'#e0b050' },
    rows: ['..oo..........oo..','.oAAo........oAAo.','..oAAo.oooo.oAAo..','...oAoAAAAAAoAo...','...oAAAAAAAAAAo...','..oAAkkAAAAkkAAo..','..oAAAAAAAAAAAAo..','..oAAggggggggAAo..','...oAAAAAAAAAAo...','.oAAAoAAAAAAoAAAo.','.oAAAoAAggAAoAAAo.','.oAAAoAAggAAoAAAo.','.oAAAoAAAAAAoAAAo.','..oAAoAAAAAAoAAo..','..oAAoAgAAgAoAAo..','...ooAAggggAAoo...','....oAAAAAAAAo....','....oAAooooAAo....','....oAAo..oAAo....','....oAAo..oAAo....','....oAAo..oAAo....','....oAAo..oAAo....','...oAAAo..oAAAo...','...ooooo..ooooo...']
  },
  truingod: {
    pal: { o:'#120a1e', V:'#8a6ad8', v:'#5a3f96', G:'#ffdf7a', g:'#b08a3a', Y:'#fff6d8', y:'#ffe9a8', H:'#ffe27a' },
    rows: ['.......HHHH.......','.....y.oooo.y.....','....yYoGGGGoYy....','....oGGGGGGGGo....','.....oVVVVVVo.....','G...oVVyVVyVVo...G','GG..oVVvvvvVVo..GG','GG...oVVVVVVo...GG','GG.oGGVVVVVVGGo.GG','GG.oGvVVYYVVvGo.GG','GG.oGvVVYYVVvGo.GG','GG.oGvVVVVVVvGo.GG','G...oVVvVVvVVo...G','Y...oVVGGGGVVo...Y','....oVVvVVvVVo....','.....oVVVVVVo.....','.....oVVooVVo.....','.....oVVooVVo.....','....oVVo..oVVo....','....oGGo..oGGo....','....ooo....ooo....']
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
  },
  darkelf: {
    id: 'darkelf', name: '다크엘프', sprite: 'darkelf', role: '근접 · 쌍검과 치명타',
    desc: '그림자처럼 파고들어 빠른 쌍검 연격과 치명타로 적의 숨통을 끊습니다.',
    skills: ['쌍검 3연타', '그림자 연격 (3연속 베기)', '맹독 암습 (치명타·기절)'],
    stats: { STR: 11, DEX: 16, CON: 10, INT: 9, WIS: 9, CHA: 10 },
    hpG: 18, mpG: 6, atkG: 2.4, spd: 4.2, atkInt: 0.34, potionCd: 1.0, critBonus: 0.03,
    starterWeapon: 'd1', skillNames: ['그림자연격', '맹독암습', ''],
    skillInfo: [
      { name: '그림자 연격', mp: 10, cd: 4.0, desc: '전방으로 파고들며 0.85배 3연속 베기' },
      { name: '맹독 암습', mp: 18, cd: 7.0, desc: '치명타로 2.4배 피해·기절·넉백' }
    ]
  },
  lord: {
    id: 'lord', name: '군주', sprite: 'lord', role: '근접 · 지휘와 균형',
    desc: '지휘의 함성으로 전열을 다스리고 경험치·골드 획득을 높이는 균형형 군주입니다.',
    skills: ['세이버 3연타', '지휘의 함성 (공격·경험치·골드 증가)', '정의의 일격 (광역)'],
    stats: { STR: 13, DEX: 12, CON: 12, INT: 11, WIS: 12, CHA: 15 },
    hpG: 22, mpG: 8, atkG: 2.5, spd: 3.7, atkInt: 0.46, potionCd: 1.0,
    starterWeapon: 'l1', skillNames: ['지휘함성', '정의일격', ''],
    skillInfo: [
      { name: '지휘의 함성', mp: 12, cd: 20.0, desc: '30초간 공격력 +15%, 경험치·골드 획득 +20%' },
      { name: '정의의 일격', mp: 16, cd: 6.5, desc: '전방을 크게 베어 1.8배 광역 피해' }
    ]
  },
  dragoon: {
    id: 'dragoon', name: '용기사', sprite: 'dragoon', role: '근접 · 창과 흡혈',
    desc: '긴 창으로 넓게 찌르고 가한 피해의 일부를 체력으로 되돌려 받는 고화력 전사입니다.',
    skills: ['창 3연타', '용의 일격 (넓은 찌르기·흡혈)', '용혈 폭발 (광역·흡혈)'],
    stats: { STR: 15, DEX: 10, CON: 15, INT: 8, WIS: 8, CHA: 9 },
    hpG: 24, mpG: 5, atkG: 2.9, spd: 3.4, atkInt: 0.52, potionCd: 1.0, lifeSteal: 0.03,
    starterWeapon: 'v1', skillNames: ['용의일격', '용혈폭발', ''],
    skillInfo: [
      { name: '용의 일격', mp: 10, cd: 4.5, desc: '긴 사거리로 1.7배 찌르기·피해의 20% 흡혈' },
      { name: '용혈 폭발', mp: 20, cd: 8.5, desc: '주변을 휩쓸어 1.9배 광역 피해·피해의 20% 흡혈' }
    ]
  }
};
const CLASS_IDS = ['knight', 'elf', 'mage', 'darkelf', 'lord', 'dragoon'];

/* ---------- 장비 ---------- */
const ITEM_BASE = {};
const WEAPON_BASES = {
  knight: [
    { id: 'k1', name: '낡은 철검', rar: 'normal', atk: 4, w: 8, cls: 'knight' },
    { id: 'k2', name: '강철 대검', rar: 'advanced', atk: 9, w: 11, cls: 'knight' },
    { id: 'k3', name: '성기사의 검', rar: 'rare', atk: 15, w: 13, crit: 0.03, cls: 'knight' },
    { id: 'k4', name: '심연의 대검', rar: 'epic', atk: 26, str: 3, crit: 0.05, cls: 'knight' },
    { id: 'k5', name: '용혈의 성검', rar: 'legendary', atk: 40, str: 5, hp: 40, crit: 0.08, cls: 'knight' },
    { id: 'k6', name: '제왕의 파괴검', rar: 'mythic', atk: 58, str: 8, dex: 3, crit: 0.12, cls: 'knight' }
  ],
  elf: [
    { id: 'e1', name: '낡은 단궁', rar: 'normal', atk: 4, w: 6, cls: 'elf' },
    { id: 'e2', name: '사냥꾼의 장궁', rar: 'advanced', atk: 8, w: 8, crit: 0.03, cls: 'elf' },
    { id: 'e3', name: '달빛 장궁', rar: 'rare', atk: 14, w: 10, crit: 0.05, cls: 'elf' },
    { id: 'e4', name: '서리빛 장궁', rar: 'epic', atk: 24, dex: 3, crit: 0.07, cls: 'elf' },
    { id: 'e5', name: '성좌의 활', rar: 'legendary', atk: 38, dex: 5, mp: 40, crit: 0.10, cls: 'elf' },
    { id: 'e6', name: '창공의 신궁', rar: 'mythic', atk: 55, dex: 8, crit: 0.14, cls: 'elf' }
  ],
  mage: [
    { id: 'm1', name: '수정 지팡이', rar: 'normal', atk: 5, mp: 10, w: 6, cls: 'mage' },
    { id: 'm2', name: '화염 지팡이', rar: 'advanced', atk: 9, mp: 20, w: 8, cls: 'mage' },
    { id: 'm3', name: '현자의 지팡이', rar: 'rare', atk: 15, mp: 35, w: 9, cls: 'mage' },
    { id: 'm4', name: '공허의 지팡이', rar: 'epic', atk: 26, mp: 45, int: 3, crit: 0.04, cls: 'mage' },
    { id: 'm5', name: '별빛의 대지팡이', rar: 'legendary', atk: 41, mp: 70, int: 5, crit: 0.06, cls: 'mage' },
    { id: 'm6', name: '태초의 마도서 지팡이', rar: 'mythic', atk: 60, mp: 100, int: 8, wis: 3, crit: 0.09, cls: 'mage' }
  ],
  darkelf: [
    { id: 'd1', name: '낡은 쌍단검', rar: 'normal', atk: 4, crit: 0.04, cls: 'darkelf' },
    { id: 'd2', name: '강철 크로우', rar: 'advanced', atk: 9, crit: 0.05, cls: 'darkelf' },
    { id: 'd3', name: '그림자 쌍검', rar: 'rare', atk: 15, dex: 2, crit: 0.07, cls: 'darkelf' },
    { id: 'd4', name: '심연의 쌍아검', rar: 'epic', atk: 25, dex: 3, crit: 0.09, cls: 'darkelf' },
    { id: 'd5', name: '용혈의 쌍검', rar: 'legendary', atk: 39, dex: 5, hp: 40, crit: 0.12, cls: 'darkelf' },
    { id: 'd6', name: '제왕의 쌍월검', rar: 'mythic', atk: 56, dex: 8, crit: 0.17, cls: 'darkelf' }
  ],
  lord: [
    { id: 'l1', name: '낡은 세이버', rar: 'normal', atk: 4, w: 8, cls: 'lord' },
    { id: 'l2', name: '강철 세이버', rar: 'advanced', atk: 9, w: 10, cls: 'lord' },
    { id: 'l3', name: '기사의 세이버', rar: 'rare', atk: 15, w: 12, crit: 0.03, cls: 'lord' },
    { id: 'l4', name: '심연의 지휘검', rar: 'epic', atk: 26, str: 2, cha: 2, crit: 0.04, cls: 'lord' },
    { id: 'l5', name: '용혈의 군주검', rar: 'legendary', atk: 40, str: 4, hp: 60, cha: 3, crit: 0.07, cls: 'lord' },
    { id: 'l6', name: '제왕의 지휘검', rar: 'mythic', atk: 58, str: 6, cha: 6, hp: 50, crit: 0.10, cls: 'lord' }
  ],
  dragoon: [
    { id: 'v1', name: '낡은 창', rar: 'normal', atk: 5, w: 9, cls: 'dragoon' },
    { id: 'v2', name: '강철 창', rar: 'advanced', atk: 10, w: 12, cls: 'dragoon' },
    { id: 'v3', name: '기병의 창', rar: 'rare', atk: 16, w: 14, str: 1, cls: 'dragoon' },
    { id: 'v4', name: '심연의 용창', rar: 'epic', atk: 27, w: 15, str: 3, hp: 30, cls: 'dragoon' },
    { id: 'v5', name: '용혈의 성창', rar: 'legendary', atk: 42, w: 17, str: 5, hp: 70, crit: 0.07, cls: 'dragoon' },
    { id: 'v6', name: '제왕의 용창', rar: 'mythic', atk: 62, str: 8, con: 3, hp: 80, crit: 0.10, cls: 'dragoon' }
  ]
};
const ARMOR_BASES = [
  { id: 'a1', name: '낡은 가죽 갑옷', rar: 'normal', def: 2, hp: 12, w: 10, cls: 'any' },
  { id: 'a2', name: '사슬 갑옷', rar: 'advanced', def: 5, hp: 28, w: 16, cls: 'any' },
  { id: 'a3', name: '룬 강철 갑옷', rar: 'rare', def: 9, hp: 55, w: 22, cls: 'any' },
  { id: 'a4', name: '심연 수호자 갑옷', rar: 'epic', def: 15, hp: 95, con: 2, mr: 5, cls: 'any' },
  { id: 'a5', name: '용린 성갑옷', rar: 'legendary', def: 23, hp: 150, con: 4, mr: 10, cls: 'any' },
  { id: 'a6', name: '제왕의 흑금 갑주', rar: 'mythic', def: 33, hp: 230, con: 6, str: 3, mr: 15, cls: 'any' }
];
/* ---------- 방어구·장신구 확장 (티셔츠 / 장갑 / 망토 / 반지 / 목걸이) ---------- */
const SHIRT_BASES = [
  { id: 't1', name: '낡은 면 티', rar: 'normal', def: 1, hp: 6, cls: 'any' },
  { id: 't2', name: '단련된 가죽 티', rar: 'advanced', def: 2, hp: 16, con: 1, cls: 'any' },
  { id: 't3', name: '성터 수호의 티', rar: 'rare', def: 4, hp: 32, mp: 10, con: 2, cls: 'any' },
  { id: 't4', name: '영웅의 비단 티', rar: 'epic', def: 6, hp: 48, mp: 18, con: 2, str: 1, cls: 'any' },
  { id: 't5', name: '전설의 황금 티', rar: 'legendary', def: 10, hp: 80, mp: 30, con: 3, dex: 2, crit: 0.02, cls: 'any' },
  { id: 't6', name: '신화의 성직 티', rar: 'mythic', def: 15, hp: 125, mp: 50, con: 5, str: 2, int: 2, crit: 0.04, cls: 'any' }
];
const GLOVES_BASES = [
  { id: 'g1', name: '가죽 장갑', rar: 'normal', def: 1, atk: 1, cls: 'any' },
  { id: 'g2', name: '힘의 장갑', rar: 'advanced', def: 2, atk: 2, str: 2, cls: 'any' },
  { id: 'g3', name: '명중의 장갑', rar: 'rare', def: 3, atk: 4, dex: 2, crit: 0.02, cls: 'any' },
  { id: 'g4', name: '심연의 강철 장갑', rar: 'epic', def: 5, atk: 6, str: 2, crit: 0.02, cls: 'any' },
  { id: 'g5', name: '용화의 장갑', rar: 'legendary', def: 8, atk: 10, str: 4, dex: 2, crit: 0.04, cls: 'any' },
  { id: 'g6', name: '제왕의 파멸 장갑', rar: 'mythic', def: 13, atk: 16, str: 7, dex: 4, crit: 0.06, cls: 'any' }
];
const CLOAK_BASES = [
  { id: 'c1', name: '낡은 망토', rar: 'normal', def: 1, hp: 5, mp: 5, cls: 'any' },
  { id: 'c2', name: '보호의 망토', rar: 'advanced', def: 3, hp: 14, mp: 10, cls: 'any' },
  { id: 'c3', name: '마법 저항 망토', rar: 'rare', def: 4, mr: 12, mp: 20, wis: 1, cls: 'any' },
  { id: 'c4', name: '공허의 망토', rar: 'epic', def: 6, mr: 8, hp: 20, mp: 28, wis: 2, cls: 'any' },
  { id: 'c5', name: '성좌의 망토', rar: 'legendary', def: 10, mr: 16, hp: 40, mp: 50, wis: 4, crit: 0.05, cls: 'any' },
  { id: 'c6', name: '제왕의 성야 망토', rar: 'mythic', def: 16, mr: 24, hp: 70, mp: 80, wis: 6, crit: 0.07, cls: 'any' }
];
const RING_BASES = [
  { id: 'r1', name: '구리 반지', rar: 'normal', def: 1, hp: 8, cls: 'any' },
  { id: 'r2', name: '변신의 반지', rar: 'advanced', def: 1, dex: 2, mp: 12, cls: 'any' },
  { id: 'r3', name: '붉은 기사 반지', rar: 'rare', def: 2, str: 2, hp: 20, crit: 0.03, cls: 'any' },
  { id: 'r4', name: '심연의 인장 반지', rar: 'epic', def: 3, str: 3, hp: 30, crit: 0.03, cls: 'any' },
  { id: 'r5', name: '용혈의 반지', rar: 'legendary', def: 5, atk: 6, str: 5, hp: 50, crit: 0.06, cls: 'any' },
  { id: 'r6', name: '제왕의 서약 반지', rar: 'mythic', def: 8, atk: 12, str: 7, dex: 5, int: 5, hp: 80, crit: 0.10, cls: 'any' }
];
const AMULET_BASES = [
  { id: 'n1', name: '은 목걸이', rar: 'normal', def: 1, mp: 8, cls: 'any' },
  { id: 'n2', name: '힘의 목걸이', rar: 'advanced', def: 1, str: 2, hp: 10, cls: 'any' },
  { id: 'n3', name: '지혜의 목걸이', rar: 'advanced', def: 1, int: 2, mp: 25, cls: 'any' },
  { id: 'n4', name: '민첩의 목걸이', rar: 'advanced', def: 1, dex: 2, crit: 0.02, cls: 'any' },
  { id: 'n4r', name: '빛의 성물', rar: 'rare', def: 2, int: 2, wis: 1, mp: 30, crit: 0.02, cls: 'any' },
  { id: 'n5', name: '공허의 성물', rar: 'epic', def: 3, int: 3, wis: 2, mp: 45, crit: 0.03, cls: 'any' },
  { id: 'n6', name: '성좌의 성물', rar: 'legendary', def: 5, int: 6, wis: 4, mp: 80, crit: 0.05, mr: 8, cls: 'any' },
  { id: 'n7', name: '제왕의 성흔 목걸이', rar: 'mythic', def: 8, atk: 8, int: 8, wis: 5, hp: 60, mp: 120, crit: 0.07, mr: 12, cls: 'any' }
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
  rare: { name: '희귀', color: '#f0b84a', sell: 230 },
  epic: { name: '영웅', color: '#c084fc', sell: 650 },
  legendary: { name: '전설', color: '#fbbf24', sell: 1800 },
  mythic: { name: '신화', color: '#fb7185', sell: 5200 }
};
const RARITY_ORDER = ['normal', 'advanced', 'rare', 'epic', 'legendary', 'mythic'];
const HIGH_RARITIES = ['epic', 'legendary', 'mythic'];
const MAX_LEVEL = 300;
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

/* ---------- 랜덤옵션 (무기·방어구·티·장갑·망토) ---------- */
/* 옵션은 아이템 객체의 opts = { 키: 수치 } 로 저장된다. 기존 저장 아이템에는 opts가 없을 수 있으며 없으면 0으로 취급한다. */
const RAND_OPT_KINDS = { weapon: 1, armor: 1, shirt: 1, gloves: 1, cloak: 1 };
const RAND_OPT_DEFS = [
  { k: 'atk', lo: 2, hi: 14, sell: 26 },
  { k: 'def', lo: 2, hi: 14, sell: 22 },
  { k: 'hp', lo: 15, hi: 140, sell: 1.3 },
  { k: 'mp', lo: 8, hi: 70, sell: 1.3 },
  { k: 'crit', lo: 0.005, hi: 0.045, pct: true, sell: 1100 },
  { k: 'atkSpd', lo: 0.01, hi: 0.08, pct: true, sell: 800 },
  { k: 'moveSpd', lo: 0.01, hi: 0.06, pct: true, sell: 600 },
  { k: 'dodge', lo: 0.01, hi: 0.06, pct: true, sell: 900 },
  { k: 'hpDrain', lo: 0.005, hi: 0.03, pct: true, sell: 900 },
  { k: 'mpDrain', lo: 0.005, hi: 0.025, pct: true, sell: 700 },
  { k: 'monsterDmg', lo: 0.02, hi: 0.12, pct: true, sell: 800 },
  { k: 'expBonus', lo: 0.02, hi: 0.10, pct: true, sell: 700 },
  { k: 'goldBonus', lo: 0.02, hi: 0.12, pct: true, sell: 700 },
  { k: 'mr', lo: 2, hi: 12, sell: 11 }
];
const RAND_OPT_MAP = {};
for (const d of RAND_OPT_DEFS) RAND_OPT_MAP[d.k] = d;
const RAND_OPT_INFO = {
  atk: { label: '공격력', fmt: v => '공격력 +' + v },
  def: { label: '방어력', fmt: v => '방어력 +' + v },
  hp: { label: '최대 HP', fmt: v => '최대 HP +' + v },
  mp: { label: '최대 MP', fmt: v => '최대 MP +' + v },
  crit: { label: '치명타', fmt: v => '치명타 +' + Math.round(v * 100) + '%' },
  atkSpd: { label: '공격 속도', fmt: v => '공격 속도 +' + Math.round(v * 100) + '%' },
  moveSpd: { label: '이동 속도', fmt: v => '이동 속도 +' + Math.round(v * 100) + '%' },
  dodge: { label: '회피', fmt: v => '회피 +' + Math.round(v * 100) + '%' },
  hpDrain: { label: 'HP 흡수', fmt: v => 'HP 흡수 +' + (Math.round(v * 1000) / 10) + '%' },
  mpDrain: { label: 'MP 흡수', fmt: v => 'MP 흡수 +' + (Math.round(v * 1000) / 10) + '%' },
  monsterDmg: { label: '몬스터 추가 피해', fmt: v => '몬스터 추가 피해 +' + Math.round(v * 100) + '%' },
  expBonus: { label: '경험치 획득', fmt: v => '경험치 획득 +' + Math.round(v * 100) + '%' },
  goldBonus: { label: '골드 획득', fmt: v => '골드 획득 +' + Math.round(v * 100) + '%' },
  mr: { label: '마법 저항', fmt: v => '마법 저항 +' + v + '%' }
};
const RAND_OPT_COUNT = { normal: [1, 1], advanced: [1, 2], rare: [2, 2], epic: [2, 3], legendary: [3, 3], mythic: [4, 4] };
const RAND_OPT_WEAPON_POOL = ['atk', 'crit', 'atkSpd', 'monsterDmg', 'hpDrain', 'mpDrain', 'moveSpd', 'expBonus', 'goldBonus'];
const RAND_OPT_ARMOR_POOL = ['def', 'hp', 'mp', 'mr', 'dodge', 'atk', 'moveSpd', 'expBonus', 'goldBonus', 'hpDrain'];
function rollRandomOptions(rar, kind) {
  if (!RAND_OPT_KINDS[kind]) return undefined;
  const ri = Math.max(0, RARITY_ORDER.indexOf(rar));
  const cd = RAND_OPT_COUNT[rar] || [1, 1];
  const cnt = cd[0] + Math.floor(Math.random() * (cd[1] - cd[0] + 1));
  const pool = (kind === 'weapon' ? RAND_OPT_WEAPON_POOL : RAND_OPT_ARMOR_POOL).slice();
  const out = {};
  const t = ri / 5;
  for (let i = 0; i < cnt && pool.length; i++) {
    const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const def = RAND_OPT_MAP[k];
    if (!def) continue;
    let v = def.lo + (def.hi - def.lo) * t * (0.75 + Math.random() * 0.5);
    v = Math.min(def.hi, Math.max(def.lo * 0.6, v));
    v = def.pct ? Math.round(v * 1000) / 1000 : Math.max(1, Math.round(v));
    out[k] = v;
  }
  return out;
}
function randomOptsOf(item) {
  const o = item && item.opts;
  return (o && typeof o === 'object') ? o : null;
}
function randOptLines(item) {
  const o = randomOptsOf(item);
  if (!o) return [];
  const lines = [];
  for (const k in o) {
    const info = RAND_OPT_INFO[k]; if (!info) continue;
    const v = o[k]; if (!v) continue;
    lines.push(info.fmt(v));
  }
  return lines;
}
function randOptSellBonus(item) {
  const o = randomOptsOf(item);
  if (!o) return 0;
  let sum = 0;
  for (const k in o) { const def = RAND_OPT_MAP[k]; if (def) sum += o[k] * def.sell; }
  return Math.round(sum);
}
function randOptCombatTotals(item, acc) {
  const o = randomOptsOf(item);
  if (!o) return acc;
  for (const k in o) { if (k in acc) acc[k] += o[k]; }
  return acc;
}

/* ---------- 마법인형 (게임 골드 소환 · 일반~신화) ---------- */
const DOLL_COST = 5000;
const DOLL_COST10 = 45000;
const DOLL_RATES = { normal: 0.545, advanced: 0.27, rare: 0.12, epic: 0.045, legendary: 0.015, mythic: 0.005 };
const DOLL_SELL = { normal: 400, advanced: 1200, rare: 3000, epic: 8000, legendary: 22000, mythic: 90000 };
const DOLLS = [
  { id: 'straw', name: '짚단 인형', rar: 'normal', opts: { expBonus: 0.05 } },
  { id: 'clay', name: '점토 병정 인형', rar: 'normal', opts: { def: 2 } },
  { id: 'cloth', name: '천 조각 요정 인형', rar: 'normal', opts: { hp: 25 } },
  { id: 'copper', name: '구리 방패 인형', rar: 'advanced', opts: { def: 5, hp: 20 } },
  { id: 'ironblade', name: '낡은 철검 인형', rar: 'advanced', opts: { atk: 4 } },
  { id: 'flower', name: '들꽃 요정 인형', rar: 'advanced', opts: { expBonus: 0.08, goldBonus: 0.06 } },
  { id: 'silver', name: '은빛 궁수 인형', rar: 'rare', opts: { atk: 7, crit: 0.02 } },
  { id: 'blue', name: '푸른 마도 인형', rar: 'rare', opts: { mp: 50, mr: 6 } },
  { id: 'goldmerchant', name: '황금 상단 인형', rar: 'rare', opts: { goldBonus: 0.12, expBonus: 0.05 } },
  { id: 'blackknight', name: '흑기사 인형', rar: 'epic', opts: { atk: 12, def: 6 } },
  { id: 'moonwitch', name: '달빛 마녀 인형', rar: 'epic', opts: { atk: 8, crit: 0.03, atkSpd: 0.04 } },
  { id: 'ruinwarden', name: '성터 수호 인형', rar: 'epic', opts: { hp: 150, def: 10 } },
  { id: 'dragon', name: '용의 화신 인형', rar: 'legendary', opts: { atk: 20, monsterDmg: 0.08 } },
  { id: 'prophet', name: '별의 예언자 인형', rar: 'legendary', opts: { expBonus: 0.15, goldBonus: 0.12, mp: 60 } },
  { id: 'king', name: '제왕의 혼 인형', rar: 'mythic', opts: { atk: 32, crit: 0.06, monsterDmg: 0.15 } },
  { id: 'overlord', name: '성터의 지배자 인형', rar: 'mythic', opts: { atk: 26, atkSpd: 0.12, hpDrain: 0.04, moveSpd: 0.06 } },
  { id: 'genesis', name: '태초의 별 인형', rar: 'mythic', opts: { expBonus: 0.25, goldBonus: 0.25, hp: 220, def: 12 } }
];
const DOLL_MAP = {};
for (const d of DOLLS) DOLL_MAP[d.id] = d;
function dollLine(doll) {
  if (!doll) return '';
  const o = doll.opts || {};
  return Object.keys(o).filter(k => RAND_OPT_INFO[k]).map(k => RAND_OPT_INFO[k].fmt(o[k])).join(' · ');
}
function dollCombatTotals(doll, acc) {
  if (!doll || !doll.opts) return acc;
  for (const k in doll.opts) { if (k in acc) acc[k] += doll.opts[k]; }
  return acc;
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
  transform: { name: '변신 주문서', short: '변신', w: 2, color: '#c06a8a', desc: '1시간(60분)간 원하는 모습으로 변신 (Lv.1~300, 변신 15단계 해금)' }
};

/* ---------- 변신 15단계 (Lv.1~300 · 지속 1시간 3600초) ---------- */
const TRANSFORM_DUR = 3600;
const TRANSFORM_TIERS = {
  normal: { name: '일반', color: '#d8cdb8' },
  advanced: { name: '고급', color: '#7db4e8' },
  hero: { name: '영웅', color: '#c084fc' },
  legend: { name: '전설', color: '#fbbf24' },
  myth: { name: '신화', color: '#fb7185' }
};
const TRANSFORMS = {
  skeleton: {
    key: 'skeleton', name: '해골 병사', lv: 1, tier: 'normal', sprite: 'tskeleton', weaponKind: 'knight',
    atkSpd: 1.12, moveSpd: 1.06, atkPct: 0.06, def: 1, crit: 0, mpReg: 0,
    aura: 'rgba(190,220,250,0.16)', aura2: 'rgba(150,190,230,0.42)', ring: 'rgba(190,220,250,0.75)',
    floatColor: '#cfe4ff',
    desc: '뼈갑옷의 병사 — 공격속도·이동속도 소폭 증가'
  },
  orc: {
    key: 'orc', name: '오크 투사', lv: 10, tier: 'normal', sprite: 'torc', weaponKind: 'knight',
    atkSpd: 1.18, moveSpd: 1.08, atkPct: 0.20, def: 4, crit: 0.02, mpReg: 0,
    aura: 'rgba(230,90,60,0.16)', aura2: 'rgba(200,70,45,0.42)', ring: 'rgba(240,110,80,0.75)',
    floatColor: '#ffb49a',
    desc: '근접 공격력·공격속도 상승 — 붉은 전투 도색의 묵직한 체형'
  },
  darkarcher: {
    key: 'darkarcher', name: '암흑 궁수', lv: 20, tier: 'advanced', sprite: 'tdarkarcher', weaponKind: 'elf',
    atkSpd: 1.24, moveSpd: 1.18, atkPct: 0.12, def: 3, crit: 0.08, mpReg: 1,
    aura: 'rgba(120,90,190,0.16)', aura2: 'rgba(140,90,210,0.40)', ring: 'rgba(170,120,240,0.75)',
    floatColor: '#d8b8ff',
    desc: '원거리 사격 — 이동속도·공격속도·치명타 상승, 후드와 활의 그림자'
  },
  darkknight: {
    key: 'darkknight', name: '흑기사', lv: 30, tier: 'advanced', sprite: 'tdarkknight', weaponKind: 'knight',
    atkSpd: 1.22, moveSpd: 1.12, atkPct: 0.18, def: 14, crit: 0.04, mpReg: 0,
    aura: 'rgba(150,40,50,0.18)', aura2: 'rgba(140,30,45,0.45)', ring: 'rgba(220,90,90,0.75)',
    floatColor: '#ffb0a0',
    desc: '어두운 갑주 — 방어력(AC)·공격속도·이동속도 상승'
  },
  darkmage: {
    key: 'darkmage', name: '타락 마도사', lv: 40, tier: 'advanced', sprite: 'tdarkmage', weaponKind: 'mage',
    atkSpd: 1.26, moveSpd: 1.10, atkPct: 0.24, def: 6, crit: 0.06, mpReg: 6, skillCost: 0.85,
    aura: 'rgba(150,80,220,0.18)', aura2: 'rgba(120,50,200,0.46)', ring: 'rgba(190,120,255,0.8)',
    floatColor: '#e0b0ff',
    desc: '보랏빛 로브와 지팡이 — 마법 공격력·MP 회복·공격속도 상승, 스킬 MP 소모 15% 감소'
  },
  flameknight: {
    key: 'flameknight', name: '불꽃 기사', lv: 50, tier: 'hero', sprite: 'tflameknight', weaponKind: 'knight',
    atkSpd: 1.30, moveSpd: 1.16, atkPct: 0.32, def: 18, crit: 0.10, mpReg: 2,
    aura: 'rgba(255,120,40,0.20)', aura2: 'rgba(255,100,30,0.50)', ring: 'rgba(255,170,80,0.85)',
    floatColor: '#ffd08a',
    desc: '붉은 금빛 갑주와 화염 오라 — 공격력·공격속도·치명타·방어력 대폭 상승'
  },
  ruinlord: {
    key: 'ruinlord', name: '성터의 지배자', lv: 60, tier: 'hero', sprite: 'truinlord', weaponKind: 'knight',
    atkSpd: 1.38, moveSpd: 1.24, atkPct: 0.45, def: 28, crit: 0.16, mpReg: 5, skillCost: 0.80,
    aura: 'rgba(170,100,255,0.22)', aura2: 'rgba(230,185,90,0.46)', ring: 'rgba(220,170,255,0.9)',
    floatColor: '#ffe9a8',
    desc: '보랏빛·금빛 최상급 오라 — 공속·이속·공격·AC·치명타 최강, 스킬 MP 소모 20% 감소'
  },
  /* ---------- Lv.60 이후 상위 변신 단계 (Lv.80~300) ---------- */
  frostknight: {
    key: 'frostknight', name: '서리 기사', lv: 80, tier: 'hero', sprite: 'tfrostknight', weaponKind: 'knight',
    atkSpd: 1.40, moveSpd: 1.26, atkPct: 0.55, def: 36, crit: 0.18, mpReg: 6, skillCost: 0.78, hpPct: 0.05, mpPct: 0,
    aura: 'rgba(120,190,255,0.20)', aura2: 'rgba(90,160,240,0.50)', ring: 'rgba(160,220,255,0.9)',
    floatColor: '#cfeaff',
    desc: '푸른 서리 갑주와 얼음 뿔 — 공격·방어·공속 상승, 스킬 MP 소모 22% 감소'
  },
  stormarcher: {
    key: 'stormarcher', name: '폭풍 궁수', lv: 100, tier: 'hero', sprite: 'tstormarcher', weaponKind: 'elf',
    atkSpd: 1.44, moveSpd: 1.30, atkPct: 0.62, def: 48, crit: 0.21, mpReg: 8, skillCost: 0.76, hpPct: 0.07, mpPct: 0.06,
    aura: 'rgba(80,200,220,0.20)', aura2: 'rgba(120,230,250,0.45)', ring: 'rgba(120,230,250,0.9)',
    floatColor: '#aef4ff',
    desc: '뇌광이 감도는 청록 후드 — 높은 치명타·이동속도, 원거리 사격에 최적'
  },
  bloodmage: {
    key: 'bloodmage', name: '혈염 마도사', lv: 130, tier: 'legend', sprite: 'tbloodmage', weaponKind: 'mage',
    atkSpd: 1.48, moveSpd: 1.32, atkPct: 0.74, def: 62, crit: 0.23, mpReg: 14, skillCost: 0.72, hpPct: 0.10, mpPct: 0.12,
    aura: 'rgba(220,50,80,0.22)', aura2: 'rgba(255,80,110,0.48)', ring: 'rgba(255,110,140,0.9)',
    floatColor: '#ffb0c0',
    desc: '핏빛 로브와 첨탑 모자 — 마법 공격력·MP 회복 대폭 상승, 스킬 MP 소모 28% 감소'
  },
  dragonknight: {
    key: 'dragonknight', name: '용염 기사', lv: 160, tier: 'legend', sprite: 'tdragonknight', weaponKind: 'dragoon',
    atkSpd: 1.52, moveSpd: 1.34, atkPct: 0.86, def: 80, crit: 0.25, mpReg: 16, skillCost: 0.68, hpPct: 0.13, mpPct: 0.12,
    aura: 'rgba(255,110,50,0.22)', aura2: 'rgba(230,180,90,0.48)', ring: 'rgba(255,190,110,0.9)',
    floatColor: '#ffd8a8',
    desc: '붉은 용린 갑주와 긴 용뿔 — 공격·방어·치명타가 고르게 크게 오르는 전열 변신'
  },
  abysslord: {
    key: 'abysslord', name: '심연 군주', lv: 200, tier: 'legend', sprite: 'tabysslord', weaponKind: 'lord',
    atkSpd: 1.56, moveSpd: 1.36, atkPct: 1.00, def: 100, crit: 0.28, mpReg: 20, skillCost: 0.65, hpPct: 0.17, mpPct: 0.15,
    aura: 'rgba(140,90,240,0.24)', aura2: 'rgba(230,190,90,0.44)', ring: 'rgba(200,150,255,0.95)',
    floatColor: '#e8d4ff',
    desc: '심연 보랏빛 왕관과 갑주 — Lv.200 전설 변신, 공격력 +100%·방어 +100'
  },
  skyguardian: {
    key: 'skyguardian', name: '천공의 수호자', lv: 240, tier: 'myth', sprite: 'tskyguardian', weaponKind: 'mage',
    atkSpd: 1.60, moveSpd: 1.38, atkPct: 1.12, def: 122, crit: 0.30, mpReg: 24, skillCost: 0.62, hpPct: 0.21, mpPct: 0.18,
    aura: 'rgba(255,240,190,0.24)', aura2: 'rgba(140,220,255,0.44)', ring: 'rgba(255,244,200,0.95)',
    floatColor: '#fff4d0',
    desc: '은빛 날개와 하늘 후광 — 신화 등급, 공격·방어·HP·MP가 전방위로 상승'
  },
  chaosking: {
    key: 'chaosking', name: '혼돈의 제왕', lv: 280, tier: 'myth', sprite: 'tchaosking', weaponKind: 'knight',
    atkSpd: 1.63, moveSpd: 1.40, atkPct: 1.24, def: 140, crit: 0.32, mpReg: 26, skillCost: 0.60, hpPct: 0.25, mpPct: 0.22,
    aura: 'rgba(200,30,80,0.24)', aura2: 'rgba(255,60,120,0.46)', ring: 'rgba(255,90,140,0.95)',
    floatColor: '#ffc0d0',
    desc: '검붉은 혼돈의 갑주와 뿔 — 신화 등급, 보스전에서도 밀리지 않는 공격력·치명타'
  },
  ruingod: {
    key: 'ruingod', name: '성터의 신왕', lv: 300, tier: 'myth', sprite: 'truingod', weaponKind: 'lord',
    atkSpd: 1.68, moveSpd: 1.44, atkPct: 1.40, def: 165, crit: 0.35, mpReg: 30, skillCost: 0.55, hpPct: 0.30, mpPct: 0.25,
    aura: 'rgba(255,225,120,0.26)', aura2: 'rgba(190,130,255,0.46)', ring: 'rgba(255,235,150,1)',
    floatColor: '#fff0b0',
    desc: '황금 후광과 보랏빛 성광 — Lv.300 최종 변신, 공격력 +140%·스킬 MP 소모 45% 감소'
  }
};
const TRANSFORM_ORDER = ['skeleton', 'orc', 'darkarcher', 'darkknight', 'darkmage', 'flameknight', 'ruinlord',
  'frostknight', 'stormarcher', 'bloodmage', 'dragonknight', 'abysslord', 'skyguardian', 'chaosking', 'ruingod'];
function transformByKey(key) { return (typeof key === 'string' && key && TRANSFORMS[key]) ? TRANSFORMS[key] : null; }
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
  { kind: 'scroll', key: 'transform', price: 450 },
  { kind: 'scroll', key: 'weapon', price: 380 },
  { kind: 'scroll', key: 'armor', price: 300 }
];
const SHOP_BULK_SCROLL_KEYS = { weapon: 1, armor: 1 };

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
    exp: 700, gold: [450, 600], aggro: 7.5, atkRange: 2.0, cd: 1.6, ai: 'boss', boss: true,
    cloak: '#45151a', cloak2: '#5e1a1c', bossSub: '검은 성터의 지배자', bossColor: '#ff9a7a',
    bossKillSub: '검은 성터의 어둠이 걷힙니다'
  },
  /* ---------- 잿빛 황무지 몬스터 3종 ---------- */
  scorpion: {
    name: '황무지 전갈', sprite: 'scorpion', artScale: 3.2, r: 0.34, lv: 11, lvMax: 12, hp: 165, atk: 22, spd: 1.5,
    exp: 70, gold: [32, 55], aggro: 6.0, atkRange: 1.3, cd: 1.7, ai: 'cone', boss: false,
    tele: { shape: 'cone', r: 1.35, half: 0.68, dur: 0.52, dmg: 1.15, knock: 2.2 }
  },
  sandlizard: {
    name: '모래 도마뱀', sprite: 'sandlizard', artScale: 3.1, r: 0.32, lv: 12, lvMax: 13, hp: 190, atk: 24, spd: 1.7,
    exp: 80, gold: [38, 64], aggro: 6.4, atkRange: 2.4, cd: 1.6, ai: 'lunge', boss: false,
    tele: { shape: 'line', len: 2.8, wid: 0.7, dur: 0.5, dmg: 1.1, dashSpeed: 8.4 }
  },
  emberimp: {
    name: '불꽃 도깨비', sprite: 'emberimp', artScale: 3.0, r: 0.28, lv: 13, lvMax: 14, hp: 175, atk: 27, spd: 1.35,
    exp: 95, gold: [45, 78], aggro: 6.8, atkRange: 5.8, cd: 1.8, ai: 'archer', boss: false,
    tele: { shape: 'line', len: 5.8, wid: 0.5, dur: 0.65, dmg: 1.1, projSpeed: 7.6 }
  },
  /* ---------- 얼어붙은 협곡 몬스터 3종 ---------- */
  frostwolf: {
    name: '설원 늑대', sprite: 'frostwolf', artScale: 3.1, r: 0.32, lv: 13, lvMax: 14, hp: 200, atk: 27, spd: 2.0,
    exp: 100, gold: [48, 82], aggro: 6.4, atkRange: 2.4, cd: 1.5, ai: 'lunge', boss: false,
    tele: { shape: 'line', len: 3.0, wid: 0.7, dur: 0.5, dmg: 1.15, dashSpeed: 8.8 }
  },
  icespirit: {
    name: '얼음 정령', sprite: 'icespirit', artScale: 3.2, r: 0.3, lv: 14, lvMax: 15, hp: 180, atk: 30, spd: 1.3,
    exp: 115, gold: [52, 88], aggro: 6.0, atkRange: 1.1, cd: 2.2, ai: 'ghost', boss: false, float: true,
    tele: { shape: 'circle', r: 1.15, dur: 0.62, dmg: 1.2, teleport: 1.5 }
  },
  frostgiant: {
    name: '서리 거인', sprite: 'frostgiant', artScale: 3.8, r: 0.42, lv: 15, lvMax: 16, hp: 340, atk: 36, spd: 1.1,
    exp: 150, gold: [70, 110], aggro: 5.8, atkRange: 1.5, cd: 2.0, ai: 'slam', boss: false,
    tele: { shape: 'circle', r: 1.45, dur: 0.9, dmg: 1.3, front: 0.65, knock: 4.4 }
  },
  /* ---------- 용암 동굴 몬스터 3종 + 보스 ---------- */
  flameimp: {
    name: '화염 임프', sprite: 'flameimp', artScale: 3.0, r: 0.28, lv: 16, lvMax: 17, hp: 230, atk: 33, spd: 1.45,
    exp: 140, gold: [60, 100], aggro: 6.8, atkRange: 6.2, cd: 1.8, ai: 'archer', boss: false,
    tele: { shape: 'line', len: 6.2, wid: 0.5, dur: 0.66, dmg: 1.1, projSpeed: 8.0 }
  },
  lavagolem: {
    name: '용암 골렘', sprite: 'lavagolem', artScale: 3.9, r: 0.44, lv: 18, lvMax: 19, hp: 430, atk: 42, spd: 1.05,
    exp: 200, gold: [90, 140], aggro: 5.8, atkRange: 1.55, cd: 2.1, ai: 'slam', boss: false,
    tele: { shape: 'circle', r: 1.5, dur: 0.95, dmg: 1.35, front: 0.65, knock: 4.6 }
  },
  hellhound: {
    name: '지옥 사냥개', sprite: 'hellhound', artScale: 3.1, r: 0.32, lv: 17, lvMax: 18, hp: 270, atk: 37, spd: 2.0,
    exp: 165, gold: [72, 118], aggro: 6.8, atkRange: 2.5, cd: 1.5, ai: 'lunge', boss: false,
    tele: { shape: 'line', len: 3.2, wid: 0.7, dur: 0.55, dmg: 1.25, dashSpeed: 9.4 }
  },
  ignis: {
    name: '화염 군주 이그니스', sprite: 'ignis', artScale: 4.2, r: 0.54, lv: 20, hp: 3400, atk: 50, spd: 1.38,
    exp: 1800, gold: [760, 980], aggro: 8.5, atkRange: 2.2, cd: 1.6, ai: 'boss', boss: true,
    cloak: '#4a1c12', cloak2: '#7a2a16', bossSub: '용암 동굴의 불꽃 군주', bossColor: '#ff8a4a',
    bossKillSub: '용암 동굴의 열기가 사그라듭니다', boltLog: '불꽃 기운을 모읍니다!'
  },
  /* ---------- 심연의 신전 몬스터 3종 + 보스 ---------- */
  abysstracker: {
    name: '심연 추적자', sprite: 'abysstracker', artScale: 3.3, r: 0.32, lv: 22, lvMax: 23, hp: 360, atk: 46, spd: 1.9,
    exp: 230, gold: [95, 145], aggro: 6.8, atkRange: 2.5, cd: 1.5, ai: 'lunge', boss: false,
    tele: { shape: 'line', len: 3.4, wid: 0.7, dur: 0.55, dmg: 1.25, dashSpeed: 9.6 }
  },
  fallenpaladin: {
    name: '타락 성기사', sprite: 'fallenpaladin', artScale: 3.6, r: 0.36, lv: 23, lvMax: 24, hp: 500, atk: 50, spd: 1.45,
    exp: 260, gold: [110, 165], aggro: 6.4, atkRange: 1.5, cd: 1.7, ai: 'bknight', boss: false, cloak: '#3a2a44',
    tele: { shape: 'cone', r: 1.55, half: 0.76, dur: 0.55, dmg: 1.15, knock: 2.8 },
    tele2: { shape: 'line', len: 3.8, wid: 0.68, dur: 0.62, dmg: 1.3, dashSpeed: 9.4 }
  },
  voidmage: {
    name: '공허 마술사', sprite: 'voidmage', artScale: 3.1, r: 0.3, lv: 24, lvMax: 25, hp: 330, atk: 52, spd: 1.15,
    exp: 270, gold: [115, 170], aggro: 7.4, atkRange: 1.2, cd: 2.3, ai: 'ghost', boss: false, float: true,
    tele: { shape: 'circle', r: 1.2, dur: 0.65, dmg: 1.3, teleport: 2.0 }
  },
  abyssking: {
    name: '심연의 제왕', sprite: 'abyssking', artScale: 4.4, r: 0.56, lv: 26, hp: 4600, atk: 58, spd: 1.45,
    exp: 2600, gold: [1100, 1400], aggro: 8.5, atkRange: 2.2, cd: 1.6, ai: 'boss', boss: true,
    cloak: '#2e1f45', cloak2: '#4a2e75', bossSub: '심연의 신전에 군림하는 제왕', bossColor: '#c89aff',
    bossKillSub: '심연의 어둠이 가라앉습니다', boltLog: '공허의 기운을 모읍니다!'
  },
  /* ---------- 군주의 투기장 전용 보스 (기존 보스 3종 + 신규 보스 3종) ---------- */
  goblinchief: {
    name: '고블린 족장 크루그', sprite: 'hobgoblin', artScale: 3.8, r: 0.42, lv: 5, hp: 420, atk: 18, spd: 1.3,
    exp: 180, gold: [120, 180], aggro: 6.5, atkRange: 1.7, cd: 1.6, ai: 'boss', boss: true,
    cloak: '#3a2a14', cloak2: '#5a3a1c', bossSub: '투기장 남쪽 문을 지키는 족장', bossColor: '#ffc86a',
    bossKillSub: '고블린 무리가 흩어집니다'
  },
  orcwarlord: {
    name: '오크 대장군 가르그', sprite: 'orc', artScale: 4.0, r: 0.48, lv: 10, hp: 900, atk: 30, spd: 1.35,
    exp: 420, gold: [260, 360], aggro: 6.8, atkRange: 1.9, cd: 1.6, ai: 'boss', boss: true,
    cloak: '#2c2418', cloak2: '#4a3320', bossSub: '투기장 서쪽을 호령하는 대장군', bossColor: '#f0a05a',
    bossKillSub: '오크 군단이 무너집니다', boltLog: '전투의 함성을 모읍니다!'
  },
  frostking: {
    name: '서리 군주 글라시온', sprite: 'frostgiant', artScale: 4.3, r: 0.56, lv: 18, hp: 2600, atk: 46, spd: 1.2,
    exp: 1400, gold: [620, 820], aggro: 7.2, atkRange: 2.1, cd: 1.6, ai: 'boss', boss: true,
    cloak: '#1f3a4a', cloak2: '#2e5f7a', bossSub: '투기장 북서쪽을 얼려 버리는 서리 군주', bossColor: '#9ad8ff',
    bossKillSub: '서리의 한기가 걷힙니다', boltLog: '서리 기운을 모읍니다!'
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
  // 마을 포탈: 북문(안개 초원) / 서쪽 관문(잿빛 황무지) / 동쪽 관문(얼어붙은 협곡) 2x2
  mrect(m, 23, 2, 2, 2, 'P');
  mrect(m, 2, 19, 2, 2, 'P');
  mrect(m, 44, 19, 2, 2, 'P');
  return {
    id: 'town', name: '회색 마을', short: '회색 마을', sub: '안전지대', theme: 'town', safe: true,
    amb: 0.30, fog: false, w: W, h: H, grid: m.g,
    portals: [
      { id: 'p_meadow', fx: 24, fy: 3, target: 'meadow', label: '안개 초원으로 이동', r: 1.05, color: '#6fb07a' },
      { id: 'p_wasteland', fx: 3, fy: 20, target: 'wasteland', label: '잿빛 황무지로 이동', r: 1.05, color: '#d07a4a' },
      { id: 'p_frostfield', fx: 45, fy: 20, target: 'frostfield', label: '얼어붙은 협곡으로 이동', r: 1.05, color: '#6fc4e8' }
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
  // 포탈: 마을 귀환 (2x2 남서) / 던전 1층 입구 (2x2 북동) / 잿빛 황무지 (2x2 동쪽)
  mrect(m, 8, 47, 2, 2, 'P');
  mrect(m, 54, 5, 2, 2, 'P');
  mrect(m, 59, 24, 2, 2, 'P');
  return {
    id: 'meadow', name: '안개 초원', short: '안개 초원', sub: '초원 필드', theme: 'meadow', safe: false,
    amb: 0.42, fog: true, w: W, h: H, grid: m.g,
    portals: [
      { id: 'p_town', fx: 9, fy: 48, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' },
      { id: 'p_d1', fx: 55, fy: 6, target: 'dungeon1', label: '해골 묘실 1층으로 내려가기', r: 1.05, color: '#9a7fd0' },
      { id: 'p_wasteland', fx: 60, fy: 25, target: 'wasteland', label: '잿빛 황무지로 이동', r: 1.05, color: '#d07a4a' }
    ],
    npcs: [], scarecrows: [], boss: null,
    entry: { fx: 10.2, fy: 48 },
    entryFrom: { dungeon1: { fx: 53.4, fy: 7.2 }, town: { fx: 10.2, fy: 48 }, wasteland: { fx: 58.4, fy: 25 } },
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

/* ---------- 신규 4개 지역 빌더 (내부 장애물 0 · 테두리 1칸 solid · 4096px 이하) ---------- */
function fieldDecorRoll(x, y, seed) {
  let h = (Math.imul(x + 19 + seed, 374761393) + Math.imul(y + 37 + seed, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}
function runeRing(m, cx, cy, r, ch) {
  const n = Math.max(8, Math.round(r * 2 * Math.PI));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    mset(m, Math.floor(cx + Math.cos(a) * r), Math.floor(cy + Math.sin(a) * r), ch);
  }
}

function buildWasteland() {
  // 잿빛 황무지 64×54 — 붉은빛 마른 흙·균열 지형, 테두리 바위 1칸 외 내부 장애물 없음
  const W = 64, H = 54;
  const m = makeMap(W, H, '.');
  for (let x = 0; x < W; x++) { mset(m, x, 0, 'R'); mset(m, x, H - 1, 'R'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, 'R'); mset(m, W - 1, y, 'R'); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = fieldDecorRoll(x, y, 11);
    if (r < 0.10) m.g[y][x] = 'x'; else if (r < 0.16) m.g[y][x] = 'a'; else if (r < 0.20) m.g[y][x] = ';'; else if (r < 0.215) m.g[y][x] = '=';
  }
  // 재 먼지 길: 남서(마을) ↔ 서쪽(초원) ↔ 북동(용암 동굴)
  mrect(m, 4, 21, 5, 1, ','); mrect(m, 8, 21, 1, 27, ',');
  mrect(m, 8, 21, 51, 1, ','); mrect(m, 58, 9, 1, 13, ',');
  // 포탈 2x2: 마을(남서) / 안개 초원(서쪽) / 용암 동굴(북동)
  mrect(m, 7, 47, 2, 2, 'P');
  mrect(m, 3, 20, 2, 2, 'P');
  mrect(m, 57, 8, 2, 2, 'P');
  return {
    id: 'wasteland', name: '잿빛 황무지', short: '잿빛 황무지', sub: '황무지 필드', theme: 'wasteland', safe: false,
    amb: 0.40, fog: false, w: W, h: H, grid: m.g,
    particles: { kind: 'ash', count: 30 },
    portals: [
      { id: 'p_town', fx: 8, fy: 48, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' },
      { id: 'p_meadow', fx: 4, fy: 21, target: 'meadow', label: '안개 초원으로 이동', r: 1.05, color: '#6fb07a' },
      { id: 'p_lavacave', fx: 58, fy: 9, target: 'lavacave', label: '용암 동굴로 들어가기', r: 1.05, color: '#ff6a3a' }
    ],
    npcs: [], scarecrows: [], boss: null,
    entry: { fx: 8, fy: 46.2 },
    entryFrom: { town: { fx: 8, fy: 46.2 }, meadow: { fx: 6, fy: 21 }, lavacave: { fx: 56.2, fy: 9 } },
    spawns: [
      { fx: 14, fy: 40, type: 'scorpion' }, { fx: 22, fy: 44, type: 'scorpion' }, { fx: 30, fy: 38, type: 'scorpion' },
      { fx: 12, fy: 30, type: 'scorpion' }, { fx: 26, fy: 28, type: 'scorpion' }, { fx: 36, fy: 32, type: 'scorpion' },
      { fx: 44, fy: 26, type: 'scorpion' }, { fx: 52, fy: 34, type: 'scorpion' }, { fx: 18, fy: 14, type: 'scorpion' },
      { fx: 46, fy: 16, type: 'scorpion' },
      { fx: 20, fy: 46, type: 'sandlizard' }, { fx: 34, fy: 44, type: 'sandlizard' }, { fx: 42, fy: 40, type: 'sandlizard' },
      { fx: 16, fy: 36, type: 'sandlizard' }, { fx: 28, fy: 34, type: 'sandlizard' }, { fx: 40, fy: 22, type: 'sandlizard' },
      { fx: 48, fy: 14, type: 'sandlizard' }, { fx: 54, fy: 20, type: 'sandlizard' }, { fx: 30, fy: 10, type: 'sandlizard' },
      { fx: 24, fy: 12, type: 'emberimp' }, { fx: 38, fy: 8, type: 'emberimp' }, { fx: 50, fy: 30, type: 'emberimp' },
      { fx: 56, fy: 40, type: 'emberimp' }, { fx: 12, fy: 44, type: 'emberimp' }, { fx: 44, fy: 48, type: 'emberimp' },
      { fx: 60, fy: 16, type: 'emberimp' }, { fx: 10, fy: 24, type: 'emberimp' }
    ]
  };
}

function buildFrostfield() {
  // 얼어붙은 협곡 64×54 — 설원·얼음 바닥, 테두리 1칸(서리 나무·바위) 외 내부 장애물 없음
  const W = 64, H = 54;
  const m = makeMap(W, H, '.');
  for (let x = 0; x < W; x++) { mset(m, x, 0, 'T'); mset(m, x, H - 1, 'T'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, 'T'); mset(m, W - 1, y, 'T'); }
  for (let x = 2; x < W - 2; x += 3) { mset(m, x, 0, 'R'); mset(m, x, H - 1, 'R'); }
  for (let y = 2; y < H - 2; y += 3) { mset(m, 0, y, 'R'); mset(m, W - 1, y, 'R'); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = fieldDecorRoll(x, y, 23);
    if (r < 0.11) m.g[y][x] = 'i'; else if (r < 0.17) m.g[y][x] = ';'; else if (r < 0.185) m.g[y][x] = '=';
  }
  // 눈길: 남서(마을) → 동쪽 → 북동(심연의 신전)
  mrect(m, 8, 24, 1, 24, ','); mrect(m, 8, 24, 51, 1, ','); mrect(m, 58, 6, 1, 19, ',');
  // 포탈 2x2: 마을(남서) / 심연의 신전(북동)
  mrect(m, 7, 47, 2, 2, 'P');
  mrect(m, 57, 5, 2, 2, 'P');
  return {
    id: 'frostfield', name: '얼어붙은 협곡', short: '얼어붙은 협곡', sub: '설원 협곡 필드', theme: 'frostfield', safe: false,
    amb: 0.44, fog: true, fogColor: [190, 226, 255], fogAlpha: 0.14, w: W, h: H, grid: m.g,
    particles: { kind: 'snow', count: 34 },
    portals: [
      { id: 'p_town', fx: 8, fy: 48, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' },
      { id: 'p_abyss', fx: 58, fy: 6, target: 'abyss', label: '심연의 신전으로 들어가기', r: 1.05, color: '#b07af0' }
    ],
    npcs: [], scarecrows: [], boss: null,
    entry: { fx: 8, fy: 46.2 },
    entryFrom: { town: { fx: 8, fy: 46.2 }, abyss: { fx: 56.2, fy: 6.4 } },
    spawns: [
      { fx: 14, fy: 42, type: 'frostwolf' }, { fx: 22, fy: 46, type: 'frostwolf' }, { fx: 32, fy: 40, type: 'frostwolf' },
      { fx: 12, fy: 32, type: 'frostwolf' }, { fx: 26, fy: 30, type: 'frostwolf' }, { fx: 38, fy: 34, type: 'frostwolf' },
      { fx: 46, fy: 28, type: 'frostwolf' }, { fx: 54, fy: 38, type: 'frostwolf' }, { fx: 18, fy: 16, type: 'frostwolf' },
      { fx: 44, fy: 16, type: 'frostwolf' },
      { fx: 24, fy: 14, type: 'icespirit' }, { fx: 36, fy: 8, type: 'icespirit' }, { fx: 48, fy: 22, type: 'icespirit' },
      { fx: 58, fy: 30, type: 'icespirit' }, { fx: 10, fy: 44, type: 'icespirit' }, { fx: 42, fy: 46, type: 'icespirit' },
      { fx: 52, fy: 12, type: 'icespirit' }, { fx: 28, fy: 20, type: 'icespirit' }, { fx: 16, fy: 24, type: 'icespirit' },
      { fx: 30, fy: 44, type: 'frostgiant' }, { fx: 40, fy: 40, type: 'frostgiant' }, { fx: 20, fy: 34, type: 'frostgiant' },
      { fx: 50, fy: 32, type: 'frostgiant' }, { fx: 34, fy: 18, type: 'frostgiant' }, { fx: 12, fy: 10, type: 'frostgiant' },
      { fx: 56, fy: 44, type: 'frostgiant' }, { fx: 46, fy: 48, type: 'frostgiant' }
    ]
  };
}

function buildLavacave() {
  // 용암 동굴 62×52 — 검은 현무암 바닥·가장자리 용암 균열·붉은 발광 룬(전부 통행 가능한 바닥 연출)
  const W = 62, H = 52;
  const m = makeMap(W, H, '=');
  for (let x = 0; x < W; x++) { mset(m, x, 0, '#'); mset(m, x, H - 1, '#'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, '#'); mset(m, W - 1, y, '#'); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = fieldDecorRoll(x, y, 31);
    m.g[y][x] = r < 0.10 ? 'c' : r < 0.145 ? 'l' : r < 0.153 ? 'v' : '=';
  }
  // 가장자리 용암빛 균열(테두리 안쪽 1칸 라인 — 밟고 지나가는 바닥)
  for (let x = 2; x < W - 2; x++) { mset(m, x, 1, 'l'); mset(m, x, H - 2, 'l'); }
  for (let y = 2; y < H - 2; y++) { mset(m, 1, y, 'l'); mset(m, W - 2, y, 'l'); }
  // 보스 아레나 룬 원형 + 발광 룬 문양
  runeRing(m, 31.5, 15.5, 5, 'v');
  runeRing(m, 31.5, 15.5, 2.5, 'v');
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; mset(m, Math.floor(31.5 + Math.cos(a) * 7.5), Math.floor(15.5 + Math.sin(a) * 7.5), 'v'); }
  // 포탈 2x2: 남쪽 중앙(황무지 귀환) / 남서(회색 마을)
  mrect(m, 30, 46, 2, 2, 'P');
  mrect(m, 5, 46, 2, 2, 'P');
  return {
    id: 'lavacave', name: '용암 동굴', short: '용암 동굴', sub: '용암 던전 · 보스', theme: 'lavacave', safe: false,
    amb: 0.68, fog: false, w: W, h: H, grid: m.g, indoor: true,
    particles: { kind: 'ember', count: 28 },
    portals: [
      { id: 'p_wasteland', fx: 31, fy: 47, target: 'wasteland', label: '잿빛 황무지로 돌아가기', r: 1.05, color: '#d07a4a' },
      { id: 'p_town', fx: 6, fy: 47, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' }
    ],
    npcs: [], scarecrows: [], boss: { fx: 31.5, fy: 15.5, type: 'ignis' },
    entry: { fx: 31, fy: 45.4 },
    entryFrom: { wasteland: { fx: 31, fy: 45.4 }, town: { fx: 31, fy: 45.4 }, meadow: { fx: 31, fy: 45.4 } },
    spawns: [
      { fx: 10, fy: 40, type: 'flameimp' }, { fx: 20, fy: 42, type: 'flameimp' }, { fx: 42, fy: 42, type: 'flameimp' },
      { fx: 52, fy: 40, type: 'flameimp' }, { fx: 16, fy: 30, type: 'flameimp' }, { fx: 46, fy: 30, type: 'flameimp' },
      { fx: 10, fy: 20, type: 'flameimp' }, { fx: 52, fy: 20, type: 'flameimp' },
      { fx: 26, fy: 34, type: 'lavagolem' }, { fx: 36, fy: 34, type: 'lavagolem' }, { fx: 14, fy: 24, type: 'lavagolem' },
      { fx: 48, fy: 24, type: 'lavagolem' }, { fx: 22, fy: 12, type: 'lavagolem' }, { fx: 40, fy: 12, type: 'lavagolem' },
      { fx: 26, fy: 44, type: 'lavagolem' }, { fx: 38, fy: 44, type: 'lavagolem' },
      { fx: 18, fy: 36, type: 'hellhound' }, { fx: 44, fy: 36, type: 'hellhound' }, { fx: 30, fy: 28, type: 'hellhound' },
      { fx: 34, fy: 28, type: 'hellhound' }, { fx: 8, fy: 14, type: 'hellhound' }, { fx: 54, fy: 14, type: 'hellhound' },
      { fx: 30, fy: 6, type: 'hellhound' }
    ]
  };
}

function buildAbyss() {
  // 심연의 신전 66×54 — 고대 대리석·자수정빛 바닥·보랏빛 마법진 룬(전부 통행 가능한 바닥 연출)
  const W = 66, H = 54;
  const m = makeMap(W, H, '=');
  for (let x = 0; x < W; x++) { mset(m, x, 0, '#'); mset(m, x, H - 1, '#'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, '#'); mset(m, W - 1, y, '#'); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = fieldDecorRoll(x, y, 47);
    m.g[y][x] = r < 0.16 ? 'q' : r < 0.24 ? 'c' : r < 0.252 ? 'y' : '=';
  }
  // 보스 아레나 대형 보랏빛 마법진(원형 + 8방향 룬선)
  runeRing(m, 33.5, 16.5, 6, 'y');
  runeRing(m, 33.5, 16.5, 3, 'y');
  runeRing(m, 33.5, 16.5, 1.5, 'y');
  for (let i = 0; i < 8; i++) {
    const ang = i * Math.PI / 4;
    for (let d = 1.5; d <= 6; d += 1.5) mset(m, Math.floor(33.5 + Math.cos(ang) * d), Math.floor(16.5 + Math.sin(ang) * d), 'y');
  }
  // 네 모서리 작은 마법진
  runeRing(m, 10.5, 10.5, 2.5, 'y'); runeRing(m, 56.5, 10.5, 2.5, 'y');
  runeRing(m, 10.5, 43.5, 2.5, 'y'); runeRing(m, 56.5, 43.5, 2.5, 'y');
  // 포탈 2x2: 남쪽 중앙(협곡 귀환) / 남서(회색 마을)
  mrect(m, 32, 49, 2, 2, 'P');
  mrect(m, 5, 49, 2, 2, 'P');
  return {
    id: 'abyss', name: '심연의 신전', short: '심연의 신전', sub: '심연 던전 · 보스', theme: 'abyss', safe: false,
    amb: 0.76, fog: false, w: W, h: H, grid: m.g, indoor: true,
    particles: { kind: 'mote', count: 26 },
    portals: [
      { id: 'p_frostfield', fx: 33, fy: 50, target: 'frostfield', label: '얼어붙은 협곡으로 돌아가기', r: 1.05, color: '#6fc4e8' },
      { id: 'p_town', fx: 6, fy: 50, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' }
    ],
    npcs: [], scarecrows: [], boss: { fx: 33.5, fy: 16.5, type: 'abyssking' },
    entry: { fx: 33, fy: 48.2 },
    entryFrom: { frostfield: { fx: 33, fy: 48.2 }, town: { fx: 33, fy: 48.2 }, meadow: { fx: 33, fy: 48.2 } },
    spawns: [
      { fx: 10, fy: 42, type: 'abysstracker' }, { fx: 22, fy: 44, type: 'abysstracker' }, { fx: 44, fy: 44, type: 'abysstracker' },
      { fx: 56, fy: 42, type: 'abysstracker' }, { fx: 16, fy: 32, type: 'abysstracker' }, { fx: 50, fy: 32, type: 'abysstracker' },
      { fx: 10, fy: 22, type: 'abysstracker' }, { fx: 56, fy: 22, type: 'abysstracker' },
      { fx: 28, fy: 36, type: 'fallenpaladin' }, { fx: 38, fy: 36, type: 'fallenpaladin' }, { fx: 14, fy: 26, type: 'fallenpaladin' },
      { fx: 52, fy: 26, type: 'fallenpaladin' }, { fx: 24, fy: 14, type: 'fallenpaladin' }, { fx: 44, fy: 14, type: 'fallenpaladin' },
      { fx: 28, fy: 46, type: 'fallenpaladin' }, { fx: 40, fy: 46, type: 'fallenpaladin' },
      { fx: 18, fy: 38, type: 'voidmage' }, { fx: 48, fy: 38, type: 'voidmage' }, { fx: 32, fy: 30, type: 'voidmage' },
      { fx: 36, fy: 26, type: 'voidmage' }, { fx: 8, fy: 14, type: 'voidmage' }, { fx: 58, fy: 14, type: 'voidmage' },
      { fx: 32, fy: 6, type: 'voidmage' }
    ]
  };
}

function buildBossArena() {
  // 군주의 투기장 60×50 — 검은 화강암 투기장·붉은 룬 마법진, 일반 몬스터 없이 보스 6종만 되살아나는 보스 전용 맵
  const W = 60, H = 50;
  const m = makeMap(W, H, '=');
  for (let x = 0; x < W; x++) { mset(m, x, 0, '#'); mset(m, x, H - 1, '#'); }
  for (let y = 0; y < H; y++) { mset(m, 0, y, '#'); mset(m, W - 1, y, '#'); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = fieldDecorRoll(x, y, 61);
    m.g[y][x] = r < 0.13 ? 'c' : '=';
  }
  // 보스 6종 자리마다 붉은 룬 마법진 (전부 통행 가능한 바닥 연출)
  const spots = [[30.5, 37.5], [14.5, 31.5], [46.5, 31.5], [14.5, 15.5], [46.5, 15.5], [30.5, 9.5]];
  for (const [cx, cy] of spots) { runeRing(m, cx, cy, 3.5, 'y'); runeRing(m, cx, cy, 1.8, 'y'); }
  // 중앙 대형 마법진과 입장로
  runeRing(m, 30.5, 24.5, 5.5, 'y'); runeRing(m, 30.5, 24.5, 2.8, 'y');
  mrect(m, 30, 42, 1, 5, 'y');
  // 화로 6기(장식·조명, 통행 가능)
  for (const [bx, by] of [[25, 41], [36, 41], [8, 24], [53, 24], [25, 5], [36, 5]]) mset(m, bx, by, 'B');
  // 포탈 2x2: 남쪽 중앙(회색 마을 귀환)
  mrect(m, 29, 46, 2, 2, 'P');
  return {
    id: 'bossarena', name: '군주의 투기장', short: '군주의 투기장', sub: '보스 전용 · 신화 확정', theme: 'bossarena', safe: false,
    amb: 0.78, fog: false, w: W, h: H, grid: m.g, indoor: true,
    particles: { kind: 'ember', count: 24 },
    portals: [
      { id: 'p_town', fx: 30, fy: 47, target: 'town', label: '회색 마을로 돌아가기', r: 1.05, color: '#d8a85a' }
    ],
    npcs: [], scarecrows: [], boss: null,
    entry: { fx: 30, fy: 45.2 },
    entryFrom: { town: { fx: 30, fy: 45.2 }, meadow: { fx: 30, fy: 45.2 }, wasteland: { fx: 30, fy: 45.2 }, frostfield: { fx: 30, fy: 45.2 }, dungeon1: { fx: 30, fy: 45.2 }, dungeon2: { fx: 30, fy: 45.2 }, lavacave: { fx: 30, fy: 45.2 }, abyss: { fx: 30, fy: 45.2 } },
    spawns: [],
    // 보스 전용 로스터: 일반 몬스터 0, 보스만 등장·리스폰(남쪽 약한 보스 → 북쪽 강한 보스 순)
    bossRoster: [
      { type: 'goblinchief', fx: 30.5, fy: 37.5, respawn: 14 },
      { type: 'orcwarlord', fx: 14.5, fy: 31.5, respawn: 16 },
      { type: 'boss', fx: 46.5, fy: 31.5, respawn: 20 },
      { type: 'frostking', fx: 14.5, fy: 15.5, respawn: 22 },
      { type: 'ignis', fx: 46.5, fy: 15.5, respawn: 24 },
      { type: 'abyssking', fx: 30.5, fy: 9.5, respawn: 28 }
    ]
  };
}

const ZONES = {
  town: buildTown(),
  meadow: buildMeadow(),
  dungeon1: buildDungeon1(),
  dungeon2: buildDungeon2(),
  wasteland: buildWasteland(),
  frostfield: buildFrostfield(),
  lavacave: buildLavacave(),
  abyss: buildAbyss(),
  bossarena: buildBossArena()
};
const ZONE_ORDER = ['town', 'meadow', 'dungeon1', 'dungeon2', 'wasteland', 'frostfield', 'lavacave', 'abyss', 'bossarena'];
const ZONE_MENU_ORDER = ['town', 'meadow', 'wasteland', 'frostfield', 'dungeon1', 'lavacave', 'dungeon2', 'abyss', 'bossarena'];
/* 레벨 300 확장: 상위 4개 사냥터(황무지·협곡·용암·심연)와 보스 전용 투기장은 플레이어 레벨 25를 넘으면 그만큼 몬스터 레벨이 올라간다.
   레벨 25 이하에서는 기존 구간·난이도가 그대로 유지된다. */
const HIGH_SCALE_ZONES = { wasteland: 1, frostfield: 1, lavacave: 1, abyss: 1, bossarena: 1 };
const HIGH_SCALE_START = 25;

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
  const dl = lv ? Math.max(0, lv - d.lv) : 0;
  return {
    name: d.name, lv: lv || d.lv,
    hp: Math.round(d.hp * (1 + 0.22 * dl)),
    atk: d.atk * (1 + 0.15 * dl),
    exp: Math.round(d.exp * (1 + 0.15 * dl)),
    gold: d.gold
  };
}
