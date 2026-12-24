'use strict';
/* ============================================================
   검은 성터 연대기 — 온라인 (마을 채팅 · 공동 레이드 · 랭킹 · 접속자 presence)
   · api/... 호출이 실패하는 환경(단독 HTML/보기 전용 링크)에서도 싱글플레이는 그대로 동작
   · 다른 유저 문자열은 반드시 textContent / Canvas fillText 로만 출력
   ============================================================ */
const ON = {
  available: null,          // null 확인중 / true 온라인 / false 오프라인
  lastChatId: 0,
  chatOpen: false, unread: 0, chatPolling: false, sendingChat: false, lastSendT: 0, lastLocalErrT: 0,
  raid: null, recentKills: [], rank: null,
  peers: [], sendingPresence: false,
  pendingDmg: 0, lastHitSent: 0,
  profileTimer: null, socialOpen: false, socialTab: 'raid',
  timer: null, tickBusy: false, lastRankFetch: 0, chatHistoryLoaded: false, tickN: 0
};
const NICK_KEY = 'dark_ruin_rpg_nick';
const NICK_MAX = 12;
const NICK_DEFAULT = '모험가';

function normalizeNick(raw) {
  return String(raw == null ? '' : raw)
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function validateNick(raw) {
  const n = normalizeNick(raw);
  if (!n) return { ok: false, error: '이름을 입력해 주세요. (1~' + NICK_MAX + '자)' };
  if (n.length > NICK_MAX) return { ok: false, error: '이름은 ' + NICK_MAX + '자까지 입력할 수 있습니다. (현재 ' + n.length + '자)' };
  return { ok: true, nick: n };
}
function nickStorageKey() { return (typeof slotKey === 'function') ? slotKey(NICK_KEY) : NICK_KEY; }
function getNick() {
  let n = null;
  try { n = localStorage.getItem(nickStorageKey()); } catch (e) { }
  n = normalizeNick(n).slice(0, NICK_MAX);
  return n || NICK_DEFAULT;
}
function setNick(v) {
  const r = validateNick(v);
  if (!r.ok) return null;
  try { localStorage.setItem(nickStorageKey(), r.nick); } catch (e) { }
  return r.nick;
}

/* ---------- 캐릭터 이름 변경 (좌상단 HUD · 능력치 창 · 광장 공통) ---------- */
function applyNickToHud() {
  const elName = document.getElementById('charName');
  if (elName) elName.textContent = getNick();
}
function changeNick(raw) {
  const r = validateNick(raw);
  if (!r.ok) return r;
  const oldNick = getNick();
  const nick = setNick(r.nick);
  if (!nick) return { ok: false, error: '이름을 저장하지 못했습니다.' };
  applyNickToHud();
  if (typeof addLog === 'function') {
    addLog("캐릭터 이름을 '" + nick + "'(으)로 변경했습니다.", '#ffe27a');
  }
  if (oldNick !== nick) {
    try { chatLocalNotice('캐릭터 이름이 「' + nick + '」(으)로 바뀌었습니다.'); } catch (e) { }
  }
  // 온라인 연결 상태면 프로필·접속자 정보에도 새 이름을 바로 반영 (오프라인이면 조용히 건너뜀)
  if (ON.available !== false) {
    try { syncProfile(); } catch (e) { }
    try { pushPresence(); } catch (e) { }
  }
  if (typeof sfx === 'function') sfx('ui');
  return { ok: true, nick, changed: oldNick !== nick };
}
function buildNickEditor(container, opts) {
  opts = opts || {};
  const form = document.createElement('form');
  form.className = 'nick-form';
  form.id = opts.formId || 'nickForm';
  form.autocomplete = 'off';
  form.noValidate = true;

  const row = document.createElement('div');
  row.className = 'nick-row';

  const input = document.createElement('input');
  input.className = 'text-in nick-input';
  input.id = opts.inputId || 'nickInput';
  input.type = 'text';
  input.maxLength = 30;
  input.value = getNick();
  input.placeholder = '캐릭터 이름 (1~12자)';
  input.setAttribute('aria-label', '캐릭터 이름');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('spellcheck', 'false');
  input.setAttribute('enterkeyhint', 'done');

  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'btn gold nick-save';
  save.id = opts.saveId || 'nickSave';
  save.textContent = '저장';

  row.appendChild(input);
  row.appendChild(save);

  const msg = document.createElement('div');
  msg.className = 'nick-msg';
  msg.id = opts.msgId || 'nickMsg';
  msg.setAttribute('role', 'status');
  msg.setAttribute('aria-live', 'polite');

  const hint = document.createElement('div');
  hint.className = 'nick-hint';
  hint.textContent = '한글·영문·숫자 1~12자 (앞뒤 공백은 자동으로 정리됩니다)';

  function setMsg(text, kind) {
    msg.textContent = text || '';
    msg.className = 'nick-msg' + (kind ? ' ' + kind : '');
  }
  function onSaved(res) {
    input.value = res.nick;
    input.removeAttribute('aria-invalid');
    setMsg("캐릭터 이름을 '" + res.nick + "'(으)로 변경했습니다.", 'ok');
    if (opts.onSaved) { try { opts.onSaved(res); } catch (e) { } }
  }

  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    setMsg('', '');
  });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const res = changeNick(input.value);
    if (!res.ok) {
      input.setAttribute('aria-invalid', 'true');
      setMsg(res.error, 'err');
      try { input.focus(); } catch (e) { }
      if (typeof sfx === 'function') sfx('deny');
      return;
    }
    onSaved(res);
  });

  form.appendChild(row);
  form.appendChild(msg);
  form.appendChild(hint);
  container.appendChild(form);

  if (opts.autoFocus) {
    setTimeout(() => {
      try { const i = document.getElementById(form.id) ? document.getElementById(form.id).querySelector('.nick-input') : input; if (i) { i.focus(); i.select(); } } catch (e) { }
    }, 60);
  }
  return { form, input, save, msg };
}
function openRenameModal() {
  if (typeof showModal !== 'function' || typeof el !== 'function') return;
  audioInit(); sfx('ui');
  showModal('캐릭터 이름 변경', (body) => {
    const cur = el('div', 'nick-current');
    cur.appendChild(el('span', null, '현재 이름'));
    const curVal = el('b', null, getNick());
    curVal.id = 'nickCurrentVal';
    cur.appendChild(curVal);
    body.appendChild(cur);
    buildNickEditor(body, {
      formId: 'renameNickForm', inputId: 'nickInput', saveId: 'nickSave', msgId: 'nickMsg',
      autoFocus: true,
      onSaved: (res) => { curVal.textContent = res.nick; }
    });
    body.appendChild(el('div', 'help-text', '좌상단 이름을 탭하거나 능력치 창에서도 같은 이름을 바꿀 수 있습니다. 이름은 이 기기의 게임에 바로 저장되며, 온라인 연결 중이면 랭킹·접속자 표시에도 새 이름이 반영됩니다.'));
    const actions = el('div', 'detail-actions nick-modal-actions');
    const closeBtn = el('button', 'btn ghost', '닫기');
    closeBtn.type = 'button';
    closeBtn.id = 'nickClose';
    closeBtn.addEventListener('click', () => { if (typeof closeModal === 'function') closeModal(); });
    actions.appendChild(closeBtn);
    body.appendChild(actions);
  });
}

/* ---------- 플레이어 식별 (독립 웹 버전: 브라우저마다 UUID 자동 생성·보관) ---------- */
const PLAYER_ID_KEY = 'darkruin_player_id_v1';
function getPlayerId() {
  let id = null;
  try { id = localStorage.getItem(PLAYER_ID_KEY); } catch (e) { }
  if (!id || !/^[A-Za-z0-9_.:-]{8,64}$/.test(id)) {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') id = window.crypto.randomUUID();
      else id = 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
    } catch (e) {
      id = 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
    }
    try { localStorage.setItem(PLAYER_ID_KEY, id); } catch (e) { }
  }
  return id;
}

/* ---------- fetch 래퍼 (실패해도 조용히 오프라인 전환) ---------- */
async function apiFetch(path, opts) {
  opts = opts || {};
  if (location.protocol === 'file:') { if (ON.available !== false) setOnline(false); return null; }
  const ctrl = new AbortController();
  const to = setTimeout(() => { try { ctrl.abort(); } catch (e) { } }, 6000);
  try {
    const headers = Object.assign({ 'Content-Type': 'application/json', 'X-Player-Id': getPlayerId() }, opts.headers || {});
    const res = await fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body,
      signal: ctrl.signal,
      cache: 'no-store'
    });
    clearTimeout(to);
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (ON.available !== true) setOnline(true);
    return { status: res.status, data };
  } catch (e) {
    clearTimeout(to);
    if (ON.available !== false) setOnline(false);
    return null;
  }
}

function setOnline(v) {
  ON.available = v;
  const chip = document.getElementById('onlineChip');
  const dot = document.getElementById('onlineDot');
  const w = document.getElementById('raidWidget');
  if (chip) chip.textContent = v ? '온라인 연결됨' : '오프라인(혼자하기)';
  if (dot) { dot.classList.toggle('on', !!v); dot.classList.toggle('off', !v); }
  if (w) w.classList.toggle('offline', !v);
  try { renderRaidWidget(); } catch (e) { }
  if (typeof modalIsOpen === 'function' && modalIsOpen() && ON.socialOpen && !socialNickEditing()) renderSocialBody();
}

/* ---------- 초기화 ---------- */
function setupOnlineUi() {
  const form = document.getElementById('chatForm');
  if (form) form.addEventListener('submit', (ev) => { ev.preventDefault(); sendChat(); });
  const close = document.getElementById('chatClose');
  if (close) close.addEventListener('click', () => closeChat());
  const btnChat = document.getElementById('btnChat');
  if (btnChat) btnChat.addEventListener('click', () => toggleChat());
  const w = document.getElementById('raidWidget');
  if (w) w.addEventListener('click', () => openSocial('raid'));
  const inp = document.getElementById('chatInput');
  if (inp) inp.addEventListener('focus', () => { ON.unread = 0; updateChatBadge(); const log = document.getElementById('chatLog'); if (log) log.scrollTop = log.scrollHeight; });
  document.addEventListener('visibilitychange', () => {
    // 화면이 가려지면 폴링을 멈추고, 다시 보이면 재개한다 (배터리·발열 절감)
    if (document.visibilityState === 'visible') { startOnlineTimer(); tickNow(); }
    else stopOnlineTimer();
  });
}

/* 발열 절감: 폴링 간격 2.5초 → 4초, 화면이 가려지면 타이머 자체를 중지 */
const ONLINE_POLL_MS = 4000;
function startOnlineTimer() {
  if (ON.timer || ON.available === false) return;
  ON.timer = setInterval(() => { tickNow(); }, ONLINE_POLL_MS);
}
function stopOnlineTimer() {
  if (ON.timer) { clearInterval(ON.timer); ON.timer = null; }
}

function onlineOnPlayStart() {
  const chip = document.getElementById('onlineChip');
  if (chip) chip.textContent = '연결 확인 중…';
  // 첫 확인 + 채팅 기록
  pollChat(true);
  pollRaid();
  pushPresence();
  syncProfile(true);
  if (document.visibilityState === 'visible') startOnlineTimer();
}
function onlineOnZone(zid) {
  if (ON.available) { pushPresence(); }
}
function tickNow() {
  if (document.visibilityState !== 'visible') return;
  if (ON.available === false) return; // 오프라인 확정: 폴링 안 함
  if (ON.available === null) {
    // 첫 연결 확인 중: 모든 요청을 한 번 보내 본다 (성공하면 온라인, 실패하면 오프라인 전환)
    pollChat(true); pollRaid(); pushPresence(); syncProfile();
    return;
  }
  ON.tickN = (ON.tickN || 0) + 1;
  pollChat(false);
  pushPresence();
  // 공동 레이드 위젯은 사회 탭을 보고 있을 때는 매 틱, 그 외에는 3틱(12초)마다만 갱신
  if (ON.socialOpen || ON.tickN % 3 === 1) pollRaid();
  if (ON.pendingDmg > 0 && performance.now() - ON.lastHitSent >= 300) flushRaidHit();
  if (ON.socialOpen && ON.socialTab === 'rank' && performance.now() - ON.lastRankFetch > 4000) fetchRank();
  if (ON.profileTimer && performance.now() - ON.profileTimer > 900) { ON.profileTimer = null; syncProfile(); }
}

/* ---------- 마을 채팅 ---------- */
function renderChatMsg(m) {
  const log = document.getElementById('chatLog');
  if (!log) return;
  const line = document.createElement('div');
  line.className = 'chat-line ' + (m.kind === 'system' ? 'sys' : 'usr');
  if (m.kind === 'system') {
    const s = document.createElement('span');
    s.className = 'chat-sys';
    s.textContent = '✦ ' + m.text;
    line.appendChild(s);
  } else {
    const n = document.createElement('b');
    n.className = 'chat-nick';
    n.textContent = m.nick + ' : ';
    const t = document.createElement('span');
    t.className = 'chat-text';
    t.textContent = m.text;
    line.appendChild(n); line.appendChild(t);
  }
  log.appendChild(line);
  while (log.children.length > 90) log.removeChild(log.firstChild);
  log.scrollTop = log.scrollHeight;
}
function chatLocalNotice(text) {
  const log = document.getElementById('chatLog');
  if (!log) return;
  const line = document.createElement('div');
  line.className = 'chat-line sys local';
  const s = document.createElement('span');
  s.className = 'chat-sys';
  s.textContent = '· ' + text;
  line.appendChild(s);
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
}
function updateChatBadge() {
  const dot = document.getElementById('chatDot');
  if (!dot) return;
  if (ON.unread > 0) { dot.textContent = ON.unread > 9 ? '9+' : String(ON.unread); dot.classList.remove('hidden'); }
  else dot.classList.add('hidden');
}
async function pollChat(initial) {
  if (ON.chatPolling) return;
  if (ON.available === false) return;
  ON.chatPolling = true;
  const r = await apiFetch('api/chat?since=' + (initial ? 0 : ON.lastChatId));
  ON.chatPolling = false;
  if (!r || !r.data || !r.data.ok) return;
  const msgs = r.data.messages || [];
  for (const m of msgs) {
    if (m.id > ON.lastChatId) {
      renderChatMsg(m);
      if (!initial && !ON.chatOpen && m.kind === 'user' && m.nick !== getNick()) ON.unread++;
      if (m.id > ON.lastChatId) ON.lastChatId = m.id;
    }
  }
  if (typeof r.data.latest === 'number' && r.data.latest > ON.lastChatId) ON.lastChatId = r.data.latest;
  updateChatBadge();
}
function toggleChat() { if (ON.chatOpen) closeChat(); else openChat(); }
function openChat() {
  const p = document.getElementById('chatPanel');
  if (!p) return;
  p.classList.remove('hidden');
  ON.chatOpen = true; ON.unread = 0; updateChatBadge();
  if (typeof audioInit === 'function') audioInit();
  if (typeof sfx === 'function') sfx('ui');
  pollChat(!ON.chatHistoryLoaded);
  ON.chatHistoryLoaded = true;
  const log = document.getElementById('chatLog');
  if (log) log.scrollTop = log.scrollHeight;
  if (ON.available === false) chatLocalNotice('오프라인 상태입니다. 온라인으로 초대된 뒤에 채팅할 수 있습니다.');
}
function closeChat() {
  const p = document.getElementById('chatPanel');
  if (p) p.classList.add('hidden');
  ON.chatOpen = false;
  const inp = document.getElementById('chatInput');
  if (inp) inp.blur();
}
async function sendChat() {
  const inp = document.getElementById('chatInput');
  if (!inp) return;
  const text = inp.value.replace(/[\x00-\x1f\x7f]/g, ' ').trim();
  if (!text) return;
  if (text.length > 120) { chatLocalNotice('메시지는 120자까지 보낼 수 있습니다.'); return; }
  if (ON.available === false) { chatLocalNotice('오프라인 상태에서는 채팅을 보낼 수 없습니다.'); return; }
  const now = performance.now();
  if (ON.sendingChat) return;
  if (now - ON.lastSendT < 1000) { chatLocalNotice('너무 빠릅니다. 잠시 후 다시 보내세요.'); return; }
  ON.sendingChat = true; ON.lastSendT = now;
  const r = await apiFetch('api/chat', { method: 'POST', body: JSON.stringify({ nick: getNick(), text }) });
  ON.sendingChat = false;
  if (!r) { chatLocalNotice('서버에 연결할 수 없습니다.'); return; }
  if (r.data && r.data.ok) { inp.value = ''; pollChat(false); }
  else { chatLocalNotice((r.data && r.data.error) || '메시지를 보내지 못했습니다.'); ON.lastSendT = performance.now() - 800; }
}

/* ---------- 시스템 알림 (채팅 로그) ---------- */
async function onlineSystem(type, data) {
  if (ON.available !== true) return;
  if (document.visibilityState !== 'visible') return;
  try {
    await apiFetch('api/system', { method: 'POST', body: JSON.stringify(Object.assign({ type, nick: getNick() }, data || {})) });
  } catch (e) { }
}

/* ---------- 프로필 / 랭킹 ---------- */
function onlineSyncProfile(immediate) {
  if (ON.available === false) return;
  if (!S.cls) return;
  if (immediate) { syncProfile(); return; }
  ON.profileTimer = performance.now();
}
async function syncProfile() {
  if (ON.available === false || !S.cls) return;
  try {
    await apiFetch('api/profile', {
      method: 'POST',
      body: JSON.stringify({ nick: getNick(), cls: S.cls, lv: S.level, enchant: maxEnhOfEquipped(), boss_kills: S.bossKills || 0, align: S.alignment || 0 })
    });
  } catch (e) { }
}
async function fetchRank() {
  if (ON.available !== true) return;
  ON.lastRankFetch = performance.now();
  const r = await apiFetch('api/rank');
  if (r && r.data && r.data.ok) { ON.rank = r.data; if (ON.socialOpen && ON.socialTab === 'rank' && !socialNickEditing()) renderSocialBody(); }
}

/* ---------- 공동 레이드 ---------- */
function renderRaidWidget() {
  const w = document.getElementById('raidWidget');
  if (!w) return;
  const raid = ON.raid;
  const nameEl = document.getElementById('raidName');
  const seasonEl = document.getElementById('raidSeason');
  const fill = document.getElementById('raidHpFill');
  const txt = document.getElementById('raidHpTxt');
  const peersEl = document.getElementById('raidPeers');
  if (raid) {
    if (seasonEl) seasonEl.textContent = '시즌 ' + raid.season;
    if (nameEl) nameEl.textContent = raid.name;
    const pct = raid.max_hp > 0 ? Math.max(0, Math.min(100, raid.hp / raid.max_hp * 100)) : 0;
    if (fill) fill.style.width = pct.toFixed(1) + '%';
    if (txt) txt.textContent = raid.hp.toLocaleString() + ' / ' + raid.max_hp.toLocaleString();
  } else {
    if (nameEl) nameEl.textContent = ON.available === false ? '싱글 플레이 중' : '공동 레이드';
    if (fill) fill.style.width = '0%';
    if (txt) txt.textContent = '';
  }
  if (peersEl) peersEl.textContent = ON.available ? ('접속 ' + ON.peers.length) : '';
}
async function pollRaid() {
  if (ON.available === false) return;
  const r = await apiFetch('api/raid');
  if (r && r.data && r.data.ok) {
    ON.raid = r.data.raid; ON.recentKills = r.data.recent_kills || [];
    renderRaidWidget();
    if (ON.socialOpen && ON.socialTab === 'raid' && !socialNickEditing()) renderSocialBody();
  }
}
function onlineRaidHit(dmg) {
  if (ON.available !== true) return;
  ON.pendingDmg += Math.max(0, dmg);
  if (performance.now() - ON.lastHitSent >= 300) flushRaidHit();
}
async function flushRaidHit() {
  const dmg = Math.max(1, Math.min(800, Math.round(ON.pendingDmg || 0)));
  if (!(ON.pendingDmg > 0)) return;
  ON.pendingDmg = 0; ON.lastHitSent = performance.now();
  const r = await apiFetch('api/raid/hit', { method: 'POST', body: JSON.stringify({ nick: getNick(), cls: S.cls, lv: S.level, dmg }) });
  if (r && r.data && r.data.ok) {
    ON.raid = r.data.raid;
    renderRaidWidget();
    if (r.data.killed && r.data.dead_raid) {
      const dr = r.data.dead_raid;
      addLog(`공동 레이드: ${dr.name} 처치! (시즌 ${dr.season})`, '#ffd27a');
      if (typeof uiShowBanner === 'function') uiShowBanner('공동 레이드 격파!', `시즌 ${dr.season} · ${dr.name}`, 2.4, '#ff9a7a');
      if (dr.reward) {
        const g = dr.reward_gold || 0;
        S.gold += g; addLog(`레이드 처치 보상 ${g} 골드를 받았습니다.`, '#ffd166');
        // 공동 레이드 보스 처치 시에도 신화 등급 장비 최소 1개 확정 지급
        if (typeof rollMythicEquip === 'function') {
          const mitem = rollMythicEquip();
          if (mitem) {
            // 자동 팔기 ON이면 공동 레이드 보상도 즉시 골드로 전환된다.
            let autoSold = false;
            if (typeof autoSellIncomingEquip === 'function') { try { autoSold = !!autoSellIncomingEquip(mitem, '공동 레이드 격파 보상'); } catch (e) { } }
            if (!autoSold) {
              S.inventory.push(mitem);
              const mb = ITEM_BASE[mitem.base] || {};
              const mr = RARITY[mb.rar] || RARITY.mythic;
              const mn = itemName(mitem);
              addLog(`[신화] ${mn}${josa(mn, '을', '를')} 획득했습니다! (공동 레이드 격파 보상)`, mr.color);
              if (typeof uiShowBanner === 'function') uiShowBanner(`[신화] ${mn} 획득!`, '공동 레이드 격파 보상', 2.4, mr.color);
              if (typeof onlineSystem === 'function') { try { onlineSystem('rare_drop', { item: mb.name, rar: mb.rar }); } catch (e) { } }
            }
          }
        }
        saveAll(); sfx('coin');
      }
      pollRaid();
    }
  }
}

/* ---------- 접속자 presence ---------- */
async function pushPresence() {
  if (ON.available === false || !zone || !S.cls || !P) return;
  if (document.visibilityState !== 'visible') return;
  if (ON.sendingPresence) return;
  ON.sendingPresence = true;
  const enh = P.buffs.transform > 0 ? 7 : (S.weapon ? S.weapon.enh : 0);
  const body = {
    nick: getNick(), cls: S.cls, zone: zone.id,
    x: Math.round(P.fx * 100) / 100, y: Math.round(P.fy * 100) / 100,
    lv: S.level, align: S.alignment || 0, enchant: enh,
    poly: P.buffs.transform > 0 ? (P.transformKey || 'skeleton') : '', hp_pct: Math.round(Math.max(0, Math.min(1, P.hp / (ST.maxHp || 1))) * 100)
  };
  await apiFetch('api/presence', { method: 'POST', body: JSON.stringify(body) });
  const r2 = await apiFetch('api/presence?zone=' + zone.id);
  ON.sendingPresence = false;
  if (r2 && r2.data && r2.data.ok) updatePeersFrom(r2.data.players || []);
}
function updatePeersFrom(list) {
  const now = performance.now();
  const seen = new Set();
  for (const pl of list) {
    if (!pl || typeof pl.nick !== 'string') continue;
    const key = pl.nick + '|' + (pl.cls || '');
    seen.add(key);
    let p = ON.peers.find(q => q.key === key);
    if (!p) {
      // 같은 닉네임+직업이 다른 위치에서 새로 등장하면 새로 만든다
      p = { key, nick: pl.nick.slice(0, 16), cls: CLASSES[pl.cls] ? pl.cls : 'knight', zone: pl.zone, fx: pl.x, fy: pl.y, tx: pl.x, ty: pl.y, lastSeen: now };
      ON.peers.push(p);
    }
    p.cls = CLASSES[pl.cls] ? pl.cls : 'knight';
    p.zone = pl.zone;
    p.tx = pl.x; p.ty = pl.y;
    p.lv = pl.lv || 1; p.align = pl.align || 0; p.enchant = pl.enchant || 0;
    p.poly = pl.poly || ''; p.hp_pct = pl.hp_pct == null ? 100 : pl.hp_pct;
    p.lastSeen = now;
  }
  ON.peers = ON.peers.filter(p => seen.has(p.key) || now - p.lastSeen < 4200);
  renderRaidWidget();
  if (typeof drawMinimap === 'function') { /* 미니맵은 다음 프레임에 반영 */ }
}
function onlinePeersTick(dt) {
  const k = 1 - Math.exp(-dt * 5.5);
  for (const p of ON.peers) {
    p.fx += (p.tx - p.fx) * k;
    p.fy += (p.ty - p.fy) * k;
  }
}
function onlinePeersVisible() {
  if (!zone) return [];
  return ON.peers.filter(p => p.zone === zone.id);
}
function peerTransformOf(poly) {
  if (!poly) return null;
  if (typeof poly === 'string') {
    if (TRANSFORMS[poly]) return TRANSFORMS[poly];
    if (poly === '1') return TRANSFORMS.darkknight;
    return null;
  }
  return poly ? TRANSFORMS.darkknight : null;
}
function drawPeer(ctx, p, t) {
  if (!CLASSES[p.cls]) return;
  const [px, py] = project(p.fx, p.fy);
  const peerTf = peerTransformOf(p.poly);
  const sprName = peerTf ? peerTf.sprite : CLASSES[p.cls].sprite;
  const moving = Math.abs(p.tx - p.fx) + Math.abs(p.ty - p.fy) > 0.02;
  const faceAng = moving ? Math.atan2(p.ty - p.fy, p.tx - p.fx) : (p.faceAng || Math.PI / 2);
  p.faceAng = faceAng;
  const scx = Math.cos(faceAng) - Math.sin(faceAng);
  const flip = scx < -0.05;
  const spr = getSprite(sprName, flip);
  const s = 3.2, w = spr._w * s, h = spr._h * s;
  const bob = moving ? -Math.abs(Math.sin(t * 9 + p.fy)) * 2.2 : 0;
  ell(ctx, px, py, 13, 5.5, 'rgba(0,0,0,.38)');
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (peerTf) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, px, py - 3, 18, 8, peerTf.aura2 || peerTf.aura || 'rgba(150,80,140,0.26)');
    ell(ctx, px, py - 20, 24, 28, peerTf.aura || 'rgba(140,60,130,0.22)');
    ell(ctx, px, py - 20, 14, 20, peerTf.aura2 || peerTf.aura || 'rgba(170,80,90,0.2)');
    ctx.restore();
  }
  ctx.drawImage(spr, px - w / 2, py - h + 2 + bob, w, h);
  ctx.restore();
  // +5 이상 무기 오라
  if (p.enchant >= 5) {
    const a = p.enchant >= 9 ? 0.5 : p.enchant >= 7 ? 0.38 : 0.22;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ell(ctx, px + (flip ? -11 : 11), py - 22 + bob, 7 + p.enchant * 0.9, 7 + p.enchant * 0.9, `rgba(110,170,255,${a})`);
    ctx.restore();
  }
  // 닉네임(성향색) + HP 미니바
  const col = p.align > 0 ? '#7fb4f0' : p.align < 0 ? '#f07060' : '#ece4d4';
  ctx.save();
  ctx.font = '11px Galmuri11, Pretendard, sans-serif';
  ctx.textAlign = 'center';
  const label = p.nick;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(0,0,0,.58)'; ctx.fillRect(px - tw / 2 - 4, py - h - 27 + bob, tw + 8, 14);
  ctx.fillStyle = col; ctx.fillText(label, px, py - h - 16 + bob);
  const bw = 30, bx = px - bw / 2, by = py - h - 10 + bob;
  ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
  ctx.fillStyle = '#7a1f18'; ctx.fillRect(bx, by, bw, 3);
  ctx.fillStyle = '#5fb868'; ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, (p.hp_pct || 0) / 100)), 3);
  ctx.restore();
}

/* ---------- 소셜 모달 (공동 레이드 · 랭킹) ---------- */
function openSocial(tab) {
  ON.socialOpen = true;
  ON.socialTab = tab || 'raid';
  if (typeof showModal === 'function') showModal('광장', renderSocialBody);
  if (ON.available === true) { pollRaid(); fetchRank(); }
  else if (ON.available === null) { pollRaid(); fetchRank(); }
}
function closeSocialModal() { ON.socialOpen = false; }
function socialNickEditing() {
  const body = document.getElementById('modalBody');
  if (!body) return false;
  const form = body.querySelector('#socialNickForm');
  if (!form) return false;
  const inp = form.querySelector('.nick-input');
  if (!inp) return false;
  if (document.activeElement === inp) return true;
  const msg = form.querySelector('.nick-msg');
  if (msg && msg.textContent) return true; // 인라인 안내가 보이는 동안에는 폴링 재렌더로 지우지 않는다
  return inp.value !== getNick();
}
function renderSocialBody() {
  const body = document.getElementById('modalBody');
  if (!body) return;
  body.textContent = '';
  // 탭
  const tabs = document.createElement('div');
  tabs.className = 'tabs';
  const mkTab = (id, label) => {
    const b = document.createElement('button');
    b.className = 'tab' + (ON.socialTab === id ? ' active' : '');
    b.textContent = label;
    b.addEventListener('click', () => { ON.socialTab = id; if (id === 'rank') fetchRank(); renderSocialBody(); });
    tabs.appendChild(b);
  };
  mkTab('raid', '공동 레이드');
  mkTab('rank', '랭킹');
  body.appendChild(tabs);

  const status = document.createElement('div');
  status.className = 'online-status ' + (ON.available === true ? 'on' : 'off');
  status.textContent = ON.available === true ? '● 온라인 연결됨 — 초대한 친구와 함께 사냥할 수 있습니다.' : (ON.available === null ? '○ 연결 확인 중…' : '○ 오프라인(혼자하기) — 지금은 나 혼자 플레이합니다.');
  body.appendChild(status);

  // 닉네임 (좌상단 HUD · 능력치 창과 같은 편집기/검증 로직 사용)
  const nickSec = document.createElement('div');
  nickSec.className = 'nick-sec';
  const nl = document.createElement('label'); nl.className = 'nick-label'; nl.textContent = '캐릭터 닉네임';
  nl.setAttribute('for', 'nickInput');
  nickSec.appendChild(nl);
  buildNickEditor(nickSec, { formId: 'socialNickForm', inputId: 'nickInput', saveId: 'nickSave', msgId: 'nickMsg' });
  body.appendChild(nickSec);

  if (ON.socialTab === 'raid') {
    const raid = ON.raid;
    const card = document.createElement('div'); card.className = 'raid-card';
    if (raid) {
      const h = document.createElement('div'); h.className = 'raid-head';
      const sn = document.createElement('span'); sn.className = 'raid-season'; sn.textContent = '시즌 ' + raid.season;
      const nm = document.createElement('b'); nm.className = 'raid-name'; nm.textContent = raid.name;
      h.appendChild(sn); h.appendChild(nm);
      card.appendChild(h);
      const bar = document.createElement('div'); bar.className = 'raid-bigbar';
      const fill = document.createElement('i'); fill.style.width = (raid.max_hp > 0 ? Math.max(0, Math.min(100, raid.hp / raid.max_hp * 100)) : 0) + '%';
      bar.appendChild(fill); card.appendChild(bar);
      const num = document.createElement('div'); num.className = 'raid-num';
      num.textContent = '공유 HP ' + raid.hp.toLocaleString() + ' / ' + raid.max_hp.toLocaleString();
      card.appendChild(num);
      const me = document.createElement('div'); me.className = 'raid-me';
      me.textContent = '내 누적 피해: ' + (raid.my_dmg || 0).toLocaleString();
      card.appendChild(me);
      const ct = document.createElement('div'); ct.className = 'sec-title'; ct.textContent = '기여자'; card.appendChild(ct);
      const list = document.createElement('div'); list.className = 'contrib-list';
      if (!raid.contributors || !raid.contributors.length) {
        const em = document.createElement('div'); em.className = 'muted'; em.textContent = '아직 피해를 입힌 모험가가 없습니다. 첫 격파자가 되어 보세요!';
        list.appendChild(em);
      } else {
        raid.contributors.forEach((c, i) => {
          const row = document.createElement('div'); row.className = 'contrib-row';
          const rk = document.createElement('span'); rk.className = 'c-rank'; rk.textContent = (i + 1) + '.';
          const cn = document.createElement('span'); cn.className = 'c-name'; cn.textContent = c.nick;
          const cj = document.createElement('span'); cj.className = 'c-cls'; cj.textContent = (CLASSES[c.cls] ? CLASSES[c.cls].name : '') + ' Lv.' + c.lv;
          const cd = document.createElement('b'); cd.className = 'c-dmg'; cd.textContent = c.dmg.toLocaleString();
          row.appendChild(rk); row.appendChild(cn); row.appendChild(cj); row.appendChild(cd);
          list.appendChild(row);
        });
      }
      card.appendChild(list);
    } else {
      const em = document.createElement('div'); em.className = 'muted'; em.textContent = ON.available === false ? '오프라인 상태입니다. 온라인으로 초대되면 친구들과 같은 레이드 보스를 함께 공격할 수 있습니다.' : '레이드 정보를 불러오는 중…';
      card.appendChild(em);
    }
    body.appendChild(card);
    const tip = document.createElement('div'); tip.className = 'help-text';
    tip.textContent = '검은 성터 2층의 「성터의 군주」를 공격하면 피해가 공유 레이드 보스에게도 반영됩니다. HP를 0으로 만들면 시즌이 넘어가고 다음 레이드 보스가 나타납니다.';
    body.appendChild(tip);
    if (ON.recentKills && ON.recentKills.length) {
      const ct = document.createElement('div'); ct.className = 'sec-title'; ct.textContent = '최근 격파 기록'; body.appendChild(ct);
      const kl = document.createElement('div'); kl.className = 'kill-list';
      for (const k of ON.recentKills) {
        const row = document.createElement('div'); row.className = 'kill-row';
        row.textContent = `시즌 ${k.season} · ${k.name} — ${k.killer}`;
        kl.appendChild(row);
      }
      body.appendChild(kl);
    }
  } else {
    // 랭킹
    const rank = ON.rank;
    if (!rank) {
      const em = document.createElement('div'); em.className = 'muted'; em.textContent = '랭킹을 불러오는 중…';
      body.appendChild(em);
    } else {
      const tbl = document.createElement('div'); tbl.className = 'rank-table';
      const head = document.createElement('div'); head.className = 'rank-row head';
      for (const t of ['#', '닉네임', '직업', 'Lv', '강화', '보스', '성향']) { const s = document.createElement('span'); s.textContent = t; head.appendChild(s); }
      tbl.appendChild(head);
      if (!rank.top || !rank.top.length) {
        const em = document.createElement('div'); em.className = 'muted'; em.textContent = '아직 등록된 모험가가 없습니다.';
        tbl.appendChild(em);
      } else {
        for (const r of rank.top) {
          const row = document.createElement('div'); row.className = 'rank-row' + (r.me ? ' me' : '');
          const c1 = document.createElement('span'); c1.textContent = r.rank;
          const c2 = document.createElement('span'); c2.className = 'r-nick'; c2.textContent = r.nick + (r.me ? ' (나)' : '');
          const c3 = document.createElement('span'); c3.textContent = CLASSES[r.cls] ? CLASSES[r.cls].name : r.cls;
          const c4 = document.createElement('span'); c4.textContent = r.lv;
          const c5 = document.createElement('span'); c5.textContent = r.enchant > 0 ? '+' + r.enchant : '-';
          const c6 = document.createElement('span'); c6.textContent = r.boss_kills;
          const c7 = document.createElement('span'); c7.className = r.align > 0 ? 'al-law' : (r.align < 0 ? 'al-cha' : 'al-neu'); c7.textContent = r.align > 0 ? '선' : (r.align < 0 ? '악' : '중');
          row.appendChild(c1); row.appendChild(c2); row.appendChild(c3); row.appendChild(c4); row.appendChild(c5); row.appendChild(c6); row.appendChild(c7);
          tbl.appendChild(row);
        }
      }
      body.appendChild(tbl);
      if (rank.me && rank.me.rank == null) {
        const meRow = document.createElement('div'); meRow.className = 'muted'; meRow.style.marginTop = '8px';
        meRow.textContent = `내 기록: Lv.${rank.me.lv} · 강화 +${rank.me.enchant} · 보스 ${rank.me.boss_kills}회`;
        body.appendChild(meRow);
      }
      const tip = document.createElement('div'); tip.className = 'help-text';
      tip.textContent = '레벨 · 무기/방어구 최고 강화 · 보스 처치 순으로 TOP 20을 매깁니다.';
      body.appendChild(tip);
    }
  }
}

/* ---------- 초기 연결 ---------- */
function onlineBoot() {
  try { setupOnlineUi(); } catch (e) { }
}
