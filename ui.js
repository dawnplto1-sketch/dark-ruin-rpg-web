'use strict';
/* ============================================================
   검은 성터 연대기 — UI (직업 선택 · HUD · 모달 · 상점 · 대장장이 · 가방/스탯)
   ============================================================ */

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function $(id) { return document.getElementById(id); }
function fmtComma(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

/* ---------- 모달 ---------- */
let modalState = { title: '', builder: null };
let modalOpenedAt = 0;
function uiNowMs() { return (typeof tfNowMs === 'function') ? tfNowMs() : ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()); }
function showModal(title, builder) {
  modalOpenedAt = uiNowMs();
  modalState = { title, builder };
  const t = $('modalTitle'); if (t) t.textContent = title;
  const m = $('modal'); if (m) m.classList.remove('hidden');
  const body0 = $('modalBody'); if (body0) body0.scrollTop = 0;
  refreshModal();
}
function refreshModal() {
  const body = $('modalBody');
  if (!body) return;
  const keepScroll = body.scrollTop;
  body.textContent = '';
  if (modalState.builder) { try { modalState.builder(body); } catch (e) { body.textContent = '표시할 내용을 불러오지 못했습니다.'; } }
  // 다시 그려도 보던 위치를 유지한다 — 선택한 항목의 상세/장착 버튼이 화면 밖으로 사라지지 않도록
  if (keepScroll > 0) body.scrollTop = keepScroll;
}
function closeModal() {
  const m = $('modal'); if (m) m.classList.add('hidden');
  modalState = { title: '', builder: null };
  ON.socialOpen = false;
  smithState.animItem = null; smithState.result = null; smithState.confirm = false;
  smithState.bulkSel = null; smithState.bulkResult = null; smithState.batchConfirm = false;
  bagSel = null; bagDiscard = null; bagScrollToDetail = false; bulkSellConfirm = null; autoSellConfirm = null;
  if (typeof sfx === 'function') sfx('ui');
}
function modalIsOpen() {
  const m = $('modal');
  return !!m && !m.classList.contains('hidden');
}

/* ---------- 배너 / 로그 ---------- */
let bannerTimer = 0;
function uiShowBanner(title, sub, dur, color) {
  const b = $('banner'); if (!b) return;
  const t = $('bannerTitle'), s = $('bannerSub');
  if (t) { t.textContent = title || ''; t.style.color = color || '#f4e2b8'; }
  if (s) s.textContent = sub || '';
  b.classList.remove('hidden');
  b.classList.add('show');
  bannerTimer = dur || 2.0;
}
function uiRenderLog() {
  const elLog = $('sysLog'); if (!elLog) return;
  const last = LOGS.slice(-3);
  elLog.textContent = '';
  last.forEach((l, i) => {
    const d = document.createElement('div');
    const age = last.length - 1 - i;
    d.className = 'sys-line' + (age === 2 ? ' oldest' : age === 1 ? ' old' : '');
    d.style.color = l.color;
    d.textContent = l.text;
    elLog.appendChild(d);
  });
}

/* ---------- 직업 선택 화면 ---------- */
let selectedCls = null;
let titleRaf = false;
let titleInited = false;
function initTitleScreen() {
  if (!titleInited) {
    titleInited = true;
    const cards = document.querySelectorAll('.class-card');
    cards.forEach((card) => {
      const clsId = card.dataset.cls;
      const cv = card.querySelector('canvas.cls-sprite');
      if (cv) drawClassPreview(cv, CLASSES[clsId].sprite);
      card.addEventListener('click', () => {
        selectedCls = clsId;
        cards.forEach(c => c.classList.toggle('selected', c === card));
        const c = CLASSES[clsId];
        $('clsDesc').textContent = `${c.name} — ${c.desc} [${c.skills.join(' · ')}]`;
        $('btnStart').disabled = false;
        audioInit(); sfx('ui');
      });
    });
    const nameInput = $('startNameInput');
    if (nameInput) nameInput.addEventListener('input', () => {
      nameInput.removeAttribute('aria-invalid');
      const nm = $('startNameMsg'); if (nm) { nm.textContent = ''; nm.className = 'start-name-msg'; }
    });
    $('btnStart').addEventListener('click', () => {
      if (!selectedCls) return;
      const ni = $('startNameInput'), nm = $('startNameMsg');
      const cleaned = typeof normalizeNick === 'function' ? normalizeNick(ni ? ni.value : '') : '';
      const maxLen = typeof NICK_MAX === 'number' ? NICK_MAX : 12;
      if (cleaned.length > maxLen) {
        if (nm) { nm.textContent = '이름은 ' + maxLen + '자까지 입력할 수 있습니다. (현재 ' + cleaned.length + '자)'; nm.className = 'start-name-msg err'; }
        if (ni) { ni.setAttribute('aria-invalid', 'true'); try { ni.focus(); } catch (e) { } }
        sfx('deny');
        return;
      }
      const nick = cleaned || '모험가';
      if (typeof setNick === 'function') setNick(nick);
      if (typeof applyNickToHud === 'function') applyNickToHud();
      audioInit(); sfx('warhorn');
      startNewGame(selectedCls);
      enterGameScreen();
    });
  }
  if (!titleRaf) { titleRaf = true; drawTitleBg(); }
}
function drawClassPreview(cv, sprName) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const gr = g.createRadialGradient(W / 2, H * 0.72, 4, W / 2, H * 0.72, W * 0.7);
  gr.addColorStop(0, 'rgba(150,110,60,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const spr = getSprite(sprName, false);
  const s = 6;
  g.imageSmoothingEnabled = false;
  g.drawImage(spr, W / 2 - spr._w * s / 2, H - spr._h * s - 4, spr._w * s, spr._h * s);
}
function drawTitleBg() {
  const cv = $('titleBg'); if (!cv) return;
  const g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, embers = [], bg = null, lastT = 0;
  function buildStatic() {
    // 변경이 없는 배경(그라디언트·성터 실루엣·바닥 안개)은 오프스크린에 한 번만 그려 재사용한다
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
    const b = bg.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gr = b.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#0f0b09'); gr.addColorStop(0.45, '#1a120e'); gr.addColorStop(0.78, '#2b1a11'); gr.addColorStop(1, '#0d0907');
    b.fillStyle = gr; b.fillRect(0, 0, W, H);
    const mg = b.createRadialGradient(W * 0.78, H * 0.16, 0, W * 0.78, H * 0.16, Math.max(W, H) * 0.42);
    mg.addColorStop(0, 'rgba(232,190,130,0.22)'); mg.addColorStop(1, 'rgba(232,190,130,0)');
    b.fillStyle = mg; b.fillRect(0, 0, W, H);
    b.fillStyle = '#090605';
    const base = H * 0.9;
    b.beginPath(); b.moveTo(0, H); b.lineTo(0, base);
    const towers = [[0.06, 0.20, 0.05], [0.13, 0.30, 0.04], [0.22, 0.24, 0.06], [0.30, 0.14, 0.09], [0.70, 0.14, 0.09], [0.78, 0.26, 0.06], [0.86, 0.32, 0.04], [0.94, 0.20, 0.05]];
    for (const [x, h, w] of towers) {
      const bx = x * W, bw = w * W, bh = h * H;
      b.lineTo(bx - bw / 2, base - bh * 0.72);
      b.lineTo(bx - bw / 2, base - bh);
      b.lineTo(bx - bw * 0.26, base - bh);
      b.lineTo(bx - bw * 0.26, base - bh * 1.07);
      b.lineTo(bx - bw * 0.08, base - bh * 1.07);
      b.lineTo(bx - bw * 0.08, base - bh);
      b.lineTo(bx + bw * 0.08, base - bh);
      b.lineTo(bx + bw * 0.08, base - bh * 1.07);
      b.lineTo(bx + bw * 0.26, base - bh * 1.07);
      b.lineTo(bx + bw * 0.26, base - bh);
      b.lineTo(bx + bw / 2, base - bh);
      b.lineTo(bx + bw / 2, base - bh * 0.72);
    }
    b.lineTo(W, base); b.lineTo(W, H); b.closePath(); b.fill();
    const fg = b.createLinearGradient(0, H * 0.72, 0, H);
    fg.addColorStop(0, 'rgba(60,44,30,0)'); fg.addColorStop(1, 'rgba(40,28,18,0.5)');
    b.fillStyle = fg; b.fillRect(0, H * 0.72, W, H * 0.28);
  }
  function resize() {
    dpr = Math.min(1.25, window.devicePixelRatio || 1);
    W = cv.clientWidth || window.innerWidth; H = cv.clientHeight || window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    embers = [];
    for (let i = 0; i < 24; i++) embers.push({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.02, vy: -(0.025 + Math.random() * 0.05), r: 0.8 + Math.random() * 2.0, a: 0.25 + Math.random() * 0.55, ph: Math.random() * 6, c: Math.random() < 0.5 ? '#ffb45a' : '#ff8a4a' });
    buildStatic();
  }
  function frame(ts) {
    const scr = $('classScreen');
    if (scr && scr.classList.contains('active')) requestAnimationFrame(frame);
    else { setTimeout(() => { if (scr && scr.classList.contains('active')) requestAnimationFrame(frame); }, 400); return; }
    // 발열 절감: 화면이 숨겨져 있으면 그리지 않고, 초당 20프레임으로 제한한다
    if (document.hidden) return;
    if (ts - lastT < 48) return;
    const step = lastT ? Math.min(0.1, (ts - lastT) / 1000) : 0.016;
    lastT = ts;
    if (!W) resize();
    const t = ts / 1000;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(bg, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 창 불빛
    const base = H * 0.9;
    for (let i = 0; i < 14; i++) {
      const x = (0.08 + hash2(i, 3, 11) * 0.84) * W, y = base - (0.05 + hash2(i, 5, 11) * 0.16) * H;
      const fl = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      g.fillStyle = `rgba(255,170,80,${0.25 + fl * 0.45})`;
      g.fillRect(x, y, 2.5, 3.5);
    }
    // 불티
    for (const e of embers) {
      e.x += e.vx * step; e.y += e.vy * step;
      if (e.y < -0.05) { e.y = 1.05; e.x = Math.random(); }
      if (e.x < -0.05) e.x = 1.05; if (e.x > 1.05) e.x = -0.05;
      const px = e.x * W + Math.sin(t * 1.3 + e.ph) * 14, py = e.y * H;
      const a = e.a * (0.6 + 0.4 * Math.sin(t * 4 + e.ph));
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = e.c; g.globalAlpha = Math.max(0, a);
      g.fillRect(px - e.r / 2, py - e.r / 2, e.r, e.r);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }
  window.addEventListener('resize', () => { W = 0; });
  resize();
  requestAnimationFrame(frame);
}

/* ---------- 게임 화면 전환 ---------- */
function enterGameScreen() {
  $('classScreen').classList.remove('active');
  $('gameScreen').classList.add('active');
  resizeCanvas();
  continueGame();
  beginPlay();
}
function uiOnPlayStart() {
  // 스킬 버튼 라벨/소모 MP 적용
  const c = CLASSES[S.cls];
  for (let i = 0; i < 3; i++) {
    const btn = $('btnSkill' + i);
    if (!btn) continue;
    const info = c.skillInfo[i];
    if (info) {
      btn.classList.remove('hidden');
      btn.querySelector('.sk-name').textContent = c.skillNames[i];
      btn.querySelector('.sk-mp').textContent = info.mp;
    } else btn.classList.add('hidden');
  }
  updateSoundBtn();
  if (typeof updatePowerBtn === 'function') updatePowerBtn();
  if (typeof updateAutoSellButton === 'function') updateAutoSellButton(true);
  uiRenderLog();
  if (typeof applyNickToHud === 'function') applyNickToHud();
  uiUpdateAutoButton(true);
  uiUpdateHud(true);
  try { if (typeof uiUpdatePartyBar === 'function') uiUpdatePartyBar(true); } catch (e) { }
}
let lastAutoUi = '';
function uiUpdateAutoButton(force) {
  const on = (typeof AUTO !== 'undefined') && AUTO.on;
  const paused = on && (typeof modalIsOpen === 'function') && modalIsOpen();
  const waiting = on && !paused && !!(zone && zone.safe);
  const key = on ? (paused ? 'p' : waiting ? 'w' : 'h') : 'off';
  if (!force && key === lastAutoUi) return;
  lastAutoUi = key;
  const b = $('btnAuto');
  if (b) {
    b.classList.toggle('on', on);
    b.classList.toggle('wait', waiting);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    const t = $('autoBtnTxt'); if (t) t.textContent = on ? '자동 ON' : '자동 OFF';
  }
  const badge = $('autoBadge');
  if (badge) {
    if (!on) {
      badge.classList.add('hidden');
      badge.classList.remove('on', 'wait', 'pause');
    } else {
      badge.classList.remove('hidden');
      badge.classList.toggle('on', !waiting && !paused);
      badge.classList.toggle('wait', waiting);
      badge.classList.toggle('pause', paused);
      badge.textContent = paused ? '자동 사냥 일시정지' : waiting ? '자동 대기 중 · 사냥터에서 출발' : '자동 사냥 중';
    }
  }
}
function uiOnTravel() {
  updateHudHeight();
  uiUpdateAutoButton(true);
  uiUpdateHud(true);
}
function updateSoundBtn() {
  const b = $('btnSound');
  if (b) { b.textContent = S.sound ? '소리' : '소리✕'; b.style.opacity = S.sound ? '1' : '0.6'; }
}
function updatePowerBtn() {
  const b = $('btnPower');
  if (!b) return;
  const on = typeof powerSaveOn === 'function' ? powerSaveOn() : false;
  b.textContent = on ? '절전 ON' : '절전 OFF';
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.title = on ? '절전(저발열) 모드 켜짐 — 누르면 끄기' : '절전(저발열) 모드 꺼짐 — 누르면 켜기';
}
function updateHudHeight() {
  const hud = $('classicHud');
  if (!hud) return;
  const h = hud.offsetHeight || 150;
  document.documentElement.style.setProperty('--hudH', h + 'px');
}

/* ---------- 상호작용 버튼 / HUD 프레임 ---------- */
let hudAcc = 0, miniAcc = 0, buffAcc = 0, lastBuffText = '';
let lastInteractKey = null;
/* 매 프레임 반복되는 DOM 쓰기를 줄이기 위한 마지막 값 캐시 (발열·CPU 절감) */
const SK_LAST = { bg: [-1, -1, -1], op: ['', '', ''], stam: -1 };
const BAR_LAST = { bossKey: '', bossPhase: '', bossW: '', bossShow: null, tKey: '', tW: '', tShow: null };
const HUD_LAST = {};
function hudSetTxt(id, val) { if (HUD_LAST['t:' + id] === val) return; const e = $(id); if (!e) return; HUD_LAST['t:' + id] = val; e.textContent = val; }
function hudSetW(id, val) { if (HUD_LAST['w:' + id] === val) return; const e = $(id); if (!e) return; HUD_LAST['w:' + id] = val; e.style.width = val; }
function uiFrame(dt) {
  if (!zone || !P) return;
  uiUpdateAutoButton(false);
  // 배너
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) { const b = $('banner'); if (b) b.classList.remove('show'); }
  }
  // 상호작용 버튼(월드 좌표)
  const ib = $('interactBtn');
  if (ib) {
    if (currentInteract && !P.dead && !modalIsOpen()) {
      const [px, py] = project(currentInteract.fx, currentInteract.fy);
      const sx = view.w / 2 + (px - camWX) * view.zoom + shakeX;
      const sy = view.h / 2 + (py - camWY) * view.zoom + shakeY - 46 * view.zoom;
      ib.style.left = Math.round(sx) + 'px';
      ib.style.top = Math.round(Math.max(60, sy)) + 'px';
      if (lastInteractKey !== currentInteract.key) {
        ib.textContent = currentInteract.label;
        lastInteractKey = currentInteract.key;
      }
      ib.classList.remove('hidden');
    } else {
      ib.classList.add('hidden');
      lastInteractKey = null;
    }
  }
  // 스킬 쿨타임 링 — 값이 바뀔 때만 스타일을 쓴다(매 프레임 conic-gradient 재설정 방지)
  if (S.cls) {
    const c = CLASSES[S.cls];
    for (let i = 0; i < 3; i++) {
      const btn = $('btnSkill' + i);
      if (!btn || btn.classList.contains('hidden')) continue;
      const info = c.skillInfo[i];
      const cdEl = btn.querySelector('.sk-cd');
      if (cdEl && info) {
        const cd = P.skillCd[i];
        const deg = cd > 0 ? Math.ceil((cd / info.cd) * 360) : 0;
        if (SK_LAST.bg[i] !== deg) {
          SK_LAST.bg[i] = deg;
          cdEl.style.background = deg > 0 ? `conic-gradient(rgba(8,6,5,.84) ${deg}deg, transparent 0deg)` : 'none';
        }
      }
      const dim = (info && P.mp < info.mp) ? '0.62' : '1';
      if (SK_LAST.op[i] !== dim) { SK_LAST.op[i] = dim; btn.style.opacity = dim; }
    }
    const stEl = document.querySelector('#btnDodge .st-ring');
    if (stEl) {
      const s = P.stamina || 0;
      const sdeg = s < 100 ? Math.ceil((100 - s) / 100 * 360) : 0;
      if (SK_LAST.stam !== sdeg) {
        SK_LAST.stam = sdeg;
        stEl.style.background = sdeg > 0 ? `conic-gradient(rgba(6,8,12,.72) ${sdeg}deg, transparent 0deg)` : 'none';
      }
    }
  }
  const PSF = powerSaveOn();
  miniAcc += dt; buffAcc += dt; hudAcc += dt;
  if (miniAcc > (PSF ? 0.28 : 0.14)) { miniAcc = 0; try { drawMinimap(); } catch (e) { } }
  if (buffAcc > 0.25) {
    buffAcc = 0;
    const chips = $('buffChips');
    if (chips) {
      const txt = ['haste', 'moveHaste', 'atkHaste'].map(k => (P.buffs[k] > 0 ? Math.ceil(P.buffs[k]) : 0)).join(':') + ':' + (P.buffs.transform > 0 ? Math.ceil(P.buffs.transform) + (P.transformKey || '') : 0);
      if (txt !== lastBuffText) {
        lastBuffText = txt;
        chips.textContent = '';
        const fmtBuff = (sec) => { sec = Math.max(0, Math.ceil(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; };
        const chip = (cls, text, tip) => { const c = el('span', 'buff-chip ' + cls, text); c.title = tip; chips.appendChild(c); };
        if (P.buffs.haste > 0) chip('haste', `가속 ${fmtBuff(P.buffs.haste)}`, '가속 물약 · 지속 1시간(60분)');
        if (P.buffs.moveHaste > 0) chip('move-haste', `이동가속 ${fmtBuff(P.buffs.moveHaste)}`, '이동 가속 물약 · 지속 1시간(60분)');
        if (P.buffs.atkHaste > 0) chip('atk-haste', `공격가속 ${fmtBuff(P.buffs.atkHaste)}`, '공격 가속 물약 · 지속 1시간(60분)');
        if (P.buffs.transform > 0) {
          const tfNow = (typeof activeTransform === 'function') ? activeTransform() : null;
          const tchip = el('span', 'buff-chip transform', `변신 ${tfNow ? tfNow.name + ' ' : ''}${fmtBuff(P.buffs.transform)}`);
          tchip.title = '변신 주문 · 지속 1시간(60분)';
          chips.appendChild(tchip);
        }
      }
    }
  }
  if (hudAcc > (PSF ? 0.16 : 0.08)) { hudAcc = 0; uiUpdateHud(false); }
  // 다캐릭터 파티 바 (0.5초마다 갱신 — 4개 슬롯 요약)
  if (typeof uiUpdatePartyBar === 'function') {
    partyBarAcc += dt;
    if (partyBarAcc >= 0.5) { partyBarAcc = 0; try { uiUpdatePartyBar(false); } catch (e) { } }
  }
  // 타깃 바 / 보스 바
  updateTargetBars();
}
function uiUpdateHud(force) {
  if (!S.cls || !ST.maxHp) return;
  const hp = Math.max(0, Math.ceil(P.hp)), mp = Math.max(0, Math.ceil(P.mp));
  hudSetW('hpFill', clamp(P.hp / ST.maxHp * 100, 0, 100) + '%');
  hudSetTxt('hpTxt', hp + '/' + ST.maxHp);
  hudSetW('mpFill', clamp(P.mp / ST.maxMp * 100, 0, 100) + '%');
  hudSetTxt('mpTxt', mp + '/' + ST.maxMp);
  const need = expNeed(S.level);
  const atMax = S.level >= MAX_LEVEL;
  hudSetW('xpFill', atMax ? '100%' : clamp(S.exp / need * 100, 0, 100) + '%');
  hudSetTxt('xpTxt', atMax ? 'MAX' : (S.exp / need * 100).toFixed(1) + '%');
  hudSetTxt('acTxt', String(ST.ac));
  const sat = Math.round(S.satiety);
  hudSetW('satFill', clamp(sat, 0, 100) + '%');
  if (HUD_LAST.satLow !== (sat <= 20)) { HUD_LAST.satLow = (sat <= 20); $('satFill').classList.toggle('low', sat <= 20); }
  hudSetTxt('satTxt', sat + '%');
  hudSetTxt('goldVal', String(S.gold));
  const zn = $('zoneName'); if (zn) { const zname = zone ? zone.name : ''; if (HUD_LAST.zn !== zname) { HUD_LAST.zn = zname; zn.textContent = zname; } }
  hudSetTxt('charLv', 'Lv.' + S.level);
  hudSetTxt('charCls', CLASSES[S.cls].name);
  const cnEl = $('charName');
  if (cnEl && typeof getNick === 'function') {
    const nm = getNick();
    if (cnEl.textContent !== nm) cnEl.textContent = nm;
  }
  const ap = $('alignPill');
  if (ap) {
    const a = S.alignment || 0;
    ap.textContent = a > 0 ? '선' : a < 0 ? '악' : '중립';
    ap.className = 'align-pill ' + (a > 0 ? 'law' : a < 0 ? 'cha' : 'neu');
  }
  // 퀵슬롯 개수
  document.querySelectorAll('.q-n').forEach((n) => {
    const key = n.dataset.n;
    const cnt = key in S.potions ? (S.potions[key] || 0) : (S.scrolls[key] || 0);
    if (n.textContent !== String(cnt)) n.textContent = cnt;
    const slot = n.closest('.qslot');
    if (slot) slot.classList.toggle('empty', cnt <= 0);
  });
  // 스탯 포인트 뱃지
  const sd = $('statDot');
  if (sd) {
    if (S.statPoints > 0) { sd.textContent = S.statPoints; sd.classList.remove('hidden'); }
    else sd.classList.add('hidden');
  }
}
function updateTargetBars() {
  const tb = $('targetBar'), bb = $('bossBar');
  // 보스
  let boss = null;
  for (const m of MON) { if (m.boss && !m.dead && m.alive && (m.aggro || m.hp < m.maxHp)) { boss = m; break; } }
  if (bb) {
    if (boss) {
      if (BAR_LAST.bossKey !== boss.uid + boss.name) { BAR_LAST.bossKey = boss.uid + boss.name; $('bossName').textContent = boss.name; }
      const ph = boss.phase2 ? '2단계 · 분노' : '1단계';
      if (BAR_LAST.bossPhase !== ph) { BAR_LAST.bossPhase = ph; $('bossPhase').textContent = ph; }
      const w = Math.round(clamp(boss.hp / boss.maxHp * 100, 0, 100)) + '%';
      if (BAR_LAST.bossW !== w) { BAR_LAST.bossW = w; $('bossFill').style.width = w; }
      if (BAR_LAST.bossShow !== true) { BAR_LAST.bossShow = true; bb.classList.remove('hidden'); }
    } else if (BAR_LAST.bossShow !== false) { BAR_LAST.bossShow = false; bb.classList.add('hidden'); }
  }
  if (tb) {
    const t = P.target;
    if (t && !t.dead && t.alive && !t.boss && !t.dummy && MON.indexOf(t) >= 0) {
      const nm = `${t.name} Lv.${t.lv}`;
      if (BAR_LAST.tKey !== nm) { BAR_LAST.tKey = nm; $('targetName').textContent = nm; }
      const w = Math.round(clamp(t.hp / t.maxHp * 100, 0, 100)) + '%';
      if (BAR_LAST.tW !== w) { BAR_LAST.tW = w; $('targetFill').style.width = w; }
      if (BAR_LAST.tShow !== true) { BAR_LAST.tShow = true; tb.classList.remove('hidden'); }
    } else if (BAR_LAST.tShow !== false) { BAR_LAST.tShow = false; tb.classList.add('hidden'); }
  }
}

/* ---------- 사망 오버레이 ---------- */
function uiShowDeath(loss) {
  const d = $('deathOverlay'); if (!d) return;
  $('deathText').textContent = `경험치 ${loss}를 잃고 회복의 샘터에서 눈을 뜹니다. (레벨은 내려가지 않습니다)`;
  d.classList.remove('hidden');
  if (ON.chatOpen) closeChat();
}
function uiHideDeath() { const d = $('deathOverlay'); if (d) d.classList.add('hidden'); }

/* ---------- 아이콘 헬퍼 ---------- */
function iconFor(kind, key) {
  const wrap = el('span', 'q-ico');
  if (kind === 'potion') {
    wrap.classList.add(key === 'meat' ? 'meat' : 'potion');
    if (key === 'move_haste') wrap.classList.add('speed-move');
    if (key === 'atk_haste') wrap.classList.add('speed-atk');
    wrap.style.setProperty('--c', CONSUMABLES[key].color);
  }
  else if (kind === 'scroll') { wrap.classList.add('scroll'); wrap.style.setProperty('--c', SCROLLS[key].color); }
  return wrap;
}
function rarityColor(item) { return RARITY[ITEM_BASE[item.base].rar].color; }
function rarityClass(rar) { return (rar === 'epic' || rar === 'legendary' || rar === 'mythic') ? ('rar-' + rar) : ''; }

/* ---------- 가방 ---------- */
let bagSel = null;       // {item, equipped}
let bagDiscard = null;   // uid 확인 대기
let bagScrollToDetail = false; // 항목 선택 직후 상세/장착 버튼이 보이도록 스크롤
let bulkSellConfirm = null;     // 일괄 판매 확인 대기 모드
let autoSellConfirm = null;     // 자동 팔기 켜기 2차 확인 대기 모드
let bagTab = 'equip';
/* 가방 UI는 한 번에 BAG_PAGE개만 그리고 '더 보기'로 이어서 그린다 (수천 개가 쌓여도 멈추지 않도록) */
const BAG_PAGE = 60;
let bagShow = BAG_PAGE;
let bagFilter = 'all';
let shopShow = BAG_PAGE;
function openBag() {
  bagSel = null; bagDiscard = null; bagTab = 'equip'; bagScrollToDetail = false; bulkSellConfirm = null; autoSellConfirm = null;
  bagShow = BAG_PAGE; bagFilter = 'all';
  audioInit(); sfx('ui');
  // 자동 팔기 ON이면 가방을 열 때 이미 쌓여 있는 기준 등급 이하 미장착 장비를 정리한다.
  try { if (typeof autoSellEnabled === 'function' && autoSellEnabled()) autoSellSweep('bag'); } catch (e) { }
  showModal('가방', buildBagBody);
}
/* ---------- 자동 팔기 설정 UI ---------- */
let lastAutoSellUi = '';
function updateAutoSellButton(force) {
  const mode = (typeof autoSellMode === 'function') ? autoSellMode() : 'off';
  const on = mode !== 'off';
  const label = on ? ((typeof autoSellModeLabel === 'function') ? autoSellModeLabel(mode) : mode) : '꺼짐';
  if (!force && lastAutoSellUi === mode) return;
  lastAutoSellUi = mode;
  const b = $('btnAutoSell');
  if (b) {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? `자동 팔기 켜짐 (${label}) — 눌러서 설정` : '자동 팔기 꺼짐 — 눌러서 설정';
  }
  const t = $('autoSellBtnTxt'); if (t) t.textContent = on ? label : '꺼짐';
}
function buildAutoSellBlock() {
  const cur = (typeof autoSellMode === 'function') ? autoSellMode() : 'off';
  const curLabel = (typeof autoSellModeLabel === 'function') ? autoSellModeLabel(cur) : '꺼짐';
  const box = el('div', 'auto-sell-box');
  box.id = 'autoSellBox';
  box.appendChild(el('b', 'auto-sell-head', cur === 'off' ? '자동 팔기: 꺼짐' : `자동 팔기: ${curLabel} 자동 판매 중`));
  box.appendChild(el('div', 'auto-sell-desc', cur === 'off'
    ? '켜면 사냥·보스·공동 레이드로 얻는 장비(선택한 등급 이하)를 가방에 넣지 않고 즉시 골드로 바꿉니다. 기본값은 꺼짐입니다.'
    : `사냥·보스·공동 레이드로 얻는 ${curLabel} 장비와 가방에 쌓인 미장착 ${curLabel} 장비를 즉시 골드로 바꿉니다.`));
  box.appendChild(el('div', 'auto-sell-safe', '안전 보호: 장착 중인 장비 · 강화(+1 이상) 장비 · 물약·주문서 · 마법인형은 절대 팔지 않습니다.'));
  if (autoSellConfirm) {
    const m = autoSellConfirm;
    const mode = AUTO_SELL_MODES[m];
    const cand = (typeof autoSellCandidates === 'function') ? autoSellCandidates(m) : [];
    const total = cand.reduce((a, it) => a + sellPrice(it), 0);
    const rc = {}; for (const r of BULK_SELL_RAR_KEYS) rc[r] = 0;
    for (const it of cand) { const b = ITEM_BASE[it.base]; if (b && rc[b.rar] != null) rc[b.rar]++; }
    const eqN = EQUIP_SLOTS.filter(sl => S[sl.key]).length;
    const enhN = S.inventory.filter(it => (it.enh || 0) > 0).length;
    const conf = el('div', 'auto-sell-confirm');
    conf.appendChild(el('b', null, `「${mode.label} 자동 팔기」를 켤까요?`));
    conf.appendChild(el('div', null, cand.length
      ? `지금 가방에 있는 미장착 ${mode.label} 장비 ${fmtComma(cand.length)}개가 즉시 판매되어 +${fmtComma(total)}G가 됩니다. 앞으로 획득하는 ${mode.label} 장비도 자동으로 판매됩니다.`
      : `지금 가방에 바로 팔릴 장비는 없습니다. 앞으로 획득하는 ${mode.label} 장비부터 자동으로 판매됩니다.`));
    if (cand.length) conf.appendChild(el('div', null, `등급별: ${BULK_SELL_RAR_KEYS.map(r => `${RARITY[r].name} ${fmtComma(rc[r])}개`).join(' · ')}`));
    if (m === 'mythic_down') conf.appendChild(el('div', null, '※ 신화 등급 장비도 모두 판매됩니다. 장착 중인 장비와 강화(+1 이상) 장비는 보호됩니다.'));
    conf.appendChild(el('div', null, `보호: 장착 장비 ${eqN}슬롯 · 강화(+1 이상) 장비 ${fmtComma(enhN)}개 · 물약·주문서·마법인형은 판매 대상이 아닙니다.`));
    const row = el('div', 'detail-actions');
    const no = el('button', 'btn ghost', '취소'); no.type = 'button'; no.dataset.autoSellCancel = '1';
    no.addEventListener('click', () => { autoSellConfirm = null; refreshModal(); sfx('ui'); });
    const ok = el('button', 'btn danger', cand.length ? `켜고 즉시 판매 (+${fmtComma(total)}G)` : '자동 팔기 켜기');
    ok.type = 'button'; ok.dataset.autoSellOk = m;
    ok.addEventListener('click', () => { autoSellConfirm = null; audioInit(); setAutoSell(m); refreshModal(); try { sfx('coin'); } catch (e) { } });
    row.appendChild(no); row.appendChild(ok);
    conf.appendChild(row);
    box.appendChild(conf);
    return box;
  }
  const grid = el('div', 'auto-sell-grid');
  for (const k of AUTO_SELL_ORDER) {
    const mode = AUTO_SELL_MODES[k];
    const b = el('button', 'btn small auto-sell-opt' + (cur === k ? ' on' : '') + (k === 'mythic_down' ? ' danger' : ''), mode.label);
    b.type = 'button'; b.dataset.autoSellMode = k;
    b.setAttribute('aria-pressed', cur === k ? 'true' : 'false');
    b.addEventListener('click', () => {
      audioInit(); sfx('ui');
      if (k === 'off') { autoSellConfirm = null; setAutoSell('off'); refreshModal(); return; }
      autoSellConfirm = k; refreshModal();
    });
    grid.appendChild(b);
  }
  box.appendChild(grid);
  return box;
}
function openAutoSellModal() {
  audioInit(); sfx('ui');
  autoSellConfirm = null;
  showModal('자동 팔기 설정', (body) => {
    body.appendChild(buildAutoSellBlock());
    body.appendChild(el('div', 'help-text', '자동 팔기 설정은 저장되어 앱을 다시 열어도 유지됩니다. 기존 플레이어의 기본값은 꺼짐입니다.'));
    body.appendChild(el('div', 'help-text', '장착 중인 장비 8슬롯과 강화(+1 이상) 장비는 어떤 설정에서도 팔리지 않습니다. 물약·주문서·마법인형도 판매 대상이 아닙니다.'));
  });
}
/* ---------- 대량 팔기 UI (가방·상점 공용) ---------- */
function buildBulkSellBlock() {
  const box = el('div', 'bulk-box');
  const sets = {};
  for (const k of BULK_SELL_ORDER) sets[k] = bulkSellCandidates(k);
  const sumOf = (arr) => arr.reduce((a, it) => a + sellPrice(it), 0);
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const rarCounts = (list) => {
    const c = {}; for (const r of BULK_SELL_RAR_KEYS) c[r] = 0;
    for (const it of list) { const b = ITEM_BASE[it.base]; if (b && c[b.rar] != null) c[b.rar]++; }
    return c;
  };
  if (bulkSellConfirm) {
    const list = sets[bulkSellConfirm];
    const total = sumOf(list);
    const mode = BULK_SELL_MODES[bulkSellConfirm];
    const rc = rarCounts(list);
    const enhN = list.filter(it => (it.enh || 0) > 0).length;
    const eqN = EQUIP_SLOTS.filter(sl => S[sl.key]).length;
    const lockedRars = BULK_SELL_RAR_KEYS.filter(r => mode.rars.indexOf(r) < 0);
    const lockedN = S.inventory.filter(it => { const b = ITEM_BASE[it.base]; return b && lockedRars.indexOf(b.rar) >= 0; }).length;
    const lockNames = lockedRars.map(r => RARITY[r].name).join('·');
    const info = el('div', 'bulk-info');
    info.appendChild(el('b', null, `「${mode.label}」 — 미장착 장비 ${list.length}개 · 총 ${fmt(total)}G를 판매할까요?`));
    info.appendChild(el('div', null, `등급별: ${BULK_SELL_RAR_KEYS.map(r => `${RARITY[r].name} ${rc[r]}개`).join(' · ')}`));
    if (bulkSellConfirm === 'all') {
      const w = el('div');
      if (rc.rare || rc.epic || rc.legendary || rc.mythic || enhN) {
        w.appendChild(document.createTextNode(`포함: 희귀 ${rc.rare}개 · 영웅 ${rc.epic}개 · 전설 ${rc.legendary}개 · 신화 ${rc.mythic}개 · 강화(+1 이상) ${enhN}개. `));
        w.appendChild(el('b', null, '희귀·영웅·전설·신화·강화 장비도 함께 팝니다.'));
      } else w.textContent = '희귀·영웅·전설·신화·강화 장비는 포함되지 않았습니다.';
      info.appendChild(w);
      info.appendChild(el('div', null, '신화 장비를 남기려면 「전설 이하 팔기」를 이용하세요.'));
      info.appendChild(el('div', null, '장착 중인 장비는 어떤 경우에도 판매되지 않습니다.'));
    } else if (bulkSellConfirm === 'mythic_down') {
      const w = el('div');
      if (rc.mythic || enhN) {
        w.appendChild(document.createTextNode(`포함: 신화 ${rc.mythic}개 · 강화(+1 이상) ${enhN}개. `));
        w.appendChild(el('b', null, '신화 등급과 강화 장비까지 미장착 전체를 팝니다.'));
      } else w.textContent = '신화 등급 장비와 강화 장비는 포함되지 않았습니다.';
      info.appendChild(w);
      info.appendChild(el('div', null, '장착 중인 장비 8슬롯만 보호됩니다. 신화라도 미장착 장비는 모두 판매됩니다.'));
    } else {
      const w = el('div');
      if (mode.keepEnhanced) {
        w.textContent = '장착 중인 장비와 강화(+1 이상)·희귀·영웅·전설·신화 장비는 판매하지 않습니다.';
      } else if (enhN) {
        w.appendChild(document.createTextNode('※ 강화(+1 이상) 장비 '));
        w.appendChild(el('b', null, `${enhN}개도 함께 판매됩니다`));
        w.appendChild(document.createTextNode('.'));
      } else {
        w.textContent = '강화(+1 이상) 장비는 포함되지 않았습니다.';
      }
      info.appendChild(w);
      info.appendChild(el('div', null, `${lockNames}·장착 장비는 보호됩니다. (${lockNames} ${lockedN}개 · 장착 중 ${eqN}개 슬롯 판매 제외)`));
    }
    box.appendChild(info);
    const row = el('div', 'detail-actions');
    const no = el('button', 'btn ghost', '취소');
    no.addEventListener('click', () => { bulkSellConfirm = null; refreshModal(); });
    const ok = el('button', 'btn danger', `판매하기 (+${fmt(total)}G)`);
    ok.disabled = !list.length;
    ok.dataset.bulkSellOk = bulkSellConfirm;
    ok.addEventListener('click', () => { bulkSellEquip(bulkSellConfirm); bulkSellConfirm = null; bagSel = null; bagDiscard = null; refreshModal(); });
    row.appendChild(no); row.appendChild(ok);
    box.appendChild(row);
    requestAnimationFrame(() => { try { box.scrollIntoView({ block: 'nearest' }); } catch (e) { } });
    return box;
  }
  const info = el('div', 'bulk-info');
  const enhProtected = S.inventory.filter(it => (it.enh || 0) > 0).length;
  const invRarN = (r) => S.inventory.filter(it => ITEM_BASE[it.base].rar === r).length;
  const shortLabel = { normal: '일반(+0)', normal_advanced: '일반+고급(+0)', rare_down: '희귀 이하', epic_down: '영웅 이하', legendary_down: '전설 이하', mythic_down: '신화 이하', all: '미장착 전체' };
  info.appendChild(el('b', null, '미장착 장비 일괄 판매'));
  info.appendChild(el('div', null, BULK_SELL_ORDER.map(k => `${shortLabel[k]} ${sets[k].length}개 ${fmt(sumOf(sets[k]))}G`).join(' · ')));
  info.appendChild(el('div', null, `장착 중인 장비 8슬롯은 제외됩니다. 일반(+0)/일반+고급(+0)은 강화(+1 이상)·희귀 이상 장비를 보호하고, 희귀·영웅·전설·신화 이하 팔기는 강화 장비까지 포함하되 그보다 높은 등급(전설 이하 팔기는 신화, 신화 이하 팔기는 보호 등급 없음)을 보호합니다.${enhProtected ? ` (강화된 장비 ${enhProtected}개)` : ''}`));
  info.appendChild(el('div', null, `가방 내 고등급 장비 — 희귀 ${invRarN('rare')} · 영웅 ${invRarN('epic')} · 전설 ${invRarN('legendary')} · 신화 ${invRarN('mythic')}`));
  box.appendChild(info);
  const acts = el('div', 'bulk-actions bulk-sell-grid');
  const mk = (mode, label, cls) => {
    const b = el('button', 'btn small ' + (cls || ''), label);
    b.disabled = !sets[mode].length;
    b.dataset.bulkSell = mode;
    b.addEventListener('click', () => { bulkSellConfirm = mode; refreshModal(); sfx('ui'); });
    return b;
  };
  acts.appendChild(mk('normal', '일반(+0) 팔기', 'gold'));
  acts.appendChild(mk('normal_advanced', '일반+고급(+0) 팔기', ''));
  acts.appendChild(mk('rare_down', '희귀 이하 팔기', ''));
  acts.appendChild(mk('epic_down', '영웅 이하 팔기', ''));
  acts.appendChild(mk('legendary_down', '전설 이하 팔기', 'gold'));
  acts.appendChild(mk('mythic_down', '신화 이하 팔기', 'danger'));
  acts.appendChild(mk('all', '미장착 전체 팔기', 'danger'));
  box.appendChild(acts);
  return box;
}
function itemBaseStatsLine(item) {
  const b = ITEM_BASE[item.base];
  const enh = item.enh || 0;
  if (b.kind === 'weapon') {
    const parts = [`공격력 +${b.atk + enh * 2}`];
    if (b.mp) parts.push(`최대 MP +${b.mp}`);
    if (b.crit) parts.push(`치명타 +${Math.round(b.crit * 100)}%`);
    for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) if (b[k]) parts.push(`${STAT_LABEL[k]} +${b[k]}`);
    if (b.hp) parts.push(`최대 HP +${b.hp}`);
    if (b.mr) parts.push(`마법 저항 +${b.mr}%`);
    return parts.join(' · ');
  }
  const parts = [];
  const def = (b.def || 0) + enh; if (def) parts.push(`방어력 +${def}`);
  const hp = (b.hp || 0) + enh * 4; if (hp) parts.push(`최대 HP +${hp}`);
  if (b.mp) parts.push(`최대 MP +${b.mp}`);
  if (b.atk) parts.push(`공격력 +${b.atk}`);
  for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) if (b[k]) parts.push(`${STAT_LABEL[k]} +${b[k]}`);
  if (b.crit) parts.push(`치명타 +${Math.round(b.crit * 100)}%`);
  if (b.mr) parts.push(`마법 저항 +${b.mr}%`);
  return parts.join(' · ');
}
function itemOptsSummary(item) {
  const lines = randOptLines(item);
  return lines.length ? ` ◆ ${lines.join(' · ')}` : '';
}
function itemStatsLine(item) {
  return itemBaseStatsLine(item) + itemOptsSummary(item);
}
function buildBagBody(body) {
  // 상단 요약
  const top = el('div', 'shop-gold');
  top.appendChild(el('i', 'coin'));
  const gs = el('span', null, `${S.gold} 골드 · 장비 ${S.inventory.length}개`);
  top.appendChild(gs);
  body.appendChild(top);

  // 장착 슬롯 (무기·갑옷 + 티·장갑·망토·반지 1/2·목걸이)
  const eq = el('div', 'equip-box');
  const mkSlot = (slotKey, label) => {
    const it = S[slotKey];
    const slot = el('div', 'equip-slot' + (it ? '' : ' empty'));
    slot.appendChild(el('span', 'es-kind', label));
    if (it) {
      const nm = el('span', 'es-name ' + rarityClass(ITEM_BASE[it.base].rar), itemName(it)); nm.style.color = rarityColor(it); slot.appendChild(nm);
      slot.appendChild(el('span', 'es-stat', itemStatsLine(it)));
      if (bagSel && bagSel.equipped && bagSel.item.uid === it.uid) slot.classList.add('sel');
      slot.addEventListener('click', () => { bagSel = { item: it, equipped: true, slot: slotKey }; bagDiscard = null; bagScrollToDetail = true; refreshModal(); sfx('ui'); });
    } else {
      slot.appendChild(el('span', 'es-name', '없음')); slot.style.color = '#8a7c64';
      const mk = el('span', 'es-stat', '장착한 ' + label + josa(label, '이', '가') + ' 없습니다'); slot.appendChild(mk);
    }
    return slot;
  };
  for (const sl of EQUIP_SLOTS) eq.appendChild(mkSlot(sl.key, sl.label));
  body.appendChild(eq);

  // 인벤토리 (등급 필터 + 60개씩 페이징)
  body.appendChild(el('div', 'sec-title', `장비 가방 (${S.inventory.length}개)`));
  if (S.inventory.length > 500) {
    // 비파괴 정리 제안: 판매는 사용자가 아래 「장비 일괄 판매」를 눌러 확인해야만 실행된다
    const rarN = (r) => S.inventory.filter(it => ITEM_BASE[it.base] && ITEM_BASE[it.base].rar === r).length;
    const enhN = S.inventory.filter(it => (it.enh || 0) > 0).length;
    const lowEq = S.inventory.filter(it => { const b = ITEM_BASE[it.base]; return b && (b.rar === 'normal' || b.rar === 'advanced') && !((it.enh || 0) > 0); });
    const lowGold = lowEq.reduce((a, it) => a + sellPrice(it), 0);
    const w = el('div', 'bag-warn');
    w.appendChild(el('b', null, `정리 제안 — 가방에 장비가 ${fmtComma(S.inventory.length)}개 있습니다.`));
    w.appendChild(el('div', null, `일반 ${fmtComma(rarN('normal'))} · 고급 ${fmtComma(rarN('advanced'))} · 희귀 ${fmtComma(rarN('rare'))} · 영웅 ${fmtComma(rarN('epic'))} · 전설 ${fmtComma(rarN('legendary'))} · 신화 ${fmtComma(rarN('mythic'))} (강화 +1 이상 ${fmtComma(enhN)}개)`));
    w.appendChild(el('div', null, `일반·고급(+0) ${fmtComma(lowEq.length)}개만 팔면 +${fmtComma(lowGold)}G — 아래 「일반+고급(+0) 팔기」를 누르면 확인을 거쳐 판매합니다. 영웅·전설·신화·강화 장비는 그대로 보관됩니다.`));
    body.appendChild(w);
  }
  const filterDefs = [['all', '전체'], ['mythic', '신화'], ['legendary', '전설'], ['epic', '영웅'], ['rare', '희귀'], ['advanced', '고급'], ['normal', '일반']];
  const fCounts = { all: S.inventory.length };
  for (const it of S.inventory) { const b = ITEM_BASE[it.base]; if (b) fCounts[b.rar] = (fCounts[b.rar] || 0) + 1; }
  const filters = el('div', 'bag-filters');
  for (const [fk, fl] of filterDefs) {
    const fb = el('button', 'bag-chip' + (bagFilter === fk ? ' on' : ''), `${fl} ${fmtComma(fCounts[fk] || 0)}`);
    fb.type = 'button'; fb.dataset.bagFilter = fk;
    fb.setAttribute('aria-pressed', bagFilter === fk ? 'true' : 'false');
    fb.addEventListener('click', () => { bagFilter = fk; bagShow = BAG_PAGE; bagSel = null; bagDiscard = null; refreshModal(); sfx('ui'); });
    filters.appendChild(fb);
  }
  body.appendChild(filters);
  const invAll = S.inventory;
  const invList = bagFilter === 'all' ? invAll : invAll.filter(it => { const b = ITEM_BASE[it.base]; return b && b.rar === bagFilter; });
  const grid = el('div', 'inv-grid');
  if (!invList.length) grid.appendChild(el('div', 'inv-empty', bagFilter === 'all' ? '가방이 비어 있습니다. 사냥으로 장비를 얻어 보세요.' : '해당 등급의 장비가 없습니다.'));
  // 최신 획득 순(배열 뒤쪽부터)으로 bagShow개만 그린다
  const bagFrom = Math.max(0, invList.length - bagShow);
  for (let bi = invList.length - 1; bi >= bagFrom; bi--) {
    const it = invList[bi];
    const b = ITEM_BASE[it.base];
    if (!b) continue;
    const row = el('button', 'inv-item');
    row.type = 'button'; row.dataset.uid = String(it.uid);
    if (bagSel && !bagSel.equipped && bagSel.item.uid === it.uid) row.classList.add('sel');
    const ico = el('span', 'inv-ico ' + b.kind, KIND_GLYPHS[b.kind] || '갑');
    row.appendChild(ico);
    const meta = el('span', 'inv-meta');
    const nm = el('span', 'inv-name ' + rarityClass(b.rar), itemName(it)); nm.style.color = RARITY[b.rar].color; meta.appendChild(nm);
    const st = el('span', 'inv-sub', `${RARITY[b.rar].name} · ${b.kind === 'weapon' ? (CLASSES[it.cls] ? CLASSES[it.cls].name : '') + ' 전용' : '공용'} · ${itemStatsLine(it)}`);
    meta.appendChild(st);
    row.appendChild(meta);
    row.addEventListener('click', () => { bagSel = { item: it, equipped: false }; bagDiscard = null; bagScrollToDetail = true; refreshModal(); sfx('ui'); });
    grid.appendChild(row);
  }
  body.appendChild(grid);
  const bagShown = invList.length - bagFrom;
  if (invList.length > bagShown) {
    body.appendChild(el('div', 'bag-count-note', `최신순 ${fmtComma(bagShown)} / ${fmtComma(invList.length)}개 표시 중`));
    const more = el('button', 'btn small bag-more', `더 보기 (남은 ${fmtComma(invList.length - bagShown)}개)`);
    more.type = 'button'; more.dataset.bagMore = '1';
    more.addEventListener('click', () => { bagShow += BAG_PAGE; refreshModal(); sfx('ui'); });
    body.appendChild(more);
  } else if (invList.length > BAG_PAGE) {
    body.appendChild(el('div', 'bag-count-note', `전체 ${fmtComma(invList.length)}개 표시 중`));
  }

  // 선택 상세
  let detailBoxEl = null;
  if (bagSel && (bagSel.equipped || S.inventory.indexOf(bagSel.item) >= 0)) {
    const it = bagSel.item; const b = ITEM_BASE[it.base]; const rar = RARITY[b.rar];
    const box = el('div', 'detail-box');
    const nm = el('span', 'detail-name ' + rarityClass(b.rar), itemName(it)); nm.style.color = rar.color; box.appendChild(nm);
    box.appendChild(el('span', 'detail-rar', `${rar.name} · ${KIND_NAMES[b.kind] || '방어구'}${b.kind === 'weapon' && it.cls && it.cls !== S.cls ? ' (다른 직업 전용)' : ''}`));
    const stats = el('div', 'detail-stats');
    stats.appendChild(el('div', null, itemBaseStatsLine(it)));
    for (const ln of randOptLines(it)) stats.appendChild(el('div', 'opt-line', '◆ ' + ln));
    if (b.kind === 'weapon') {
      const cur = S.weapon;
      if (cur && cur.uid !== it.uid) {
        const curVal = ITEM_BASE[cur.base].atk + cur.enh * 2, thisVal = b.atk + it.enh * 2;
        const diff = thisVal - curVal;
        const line = el('div');
        line.appendChild(document.createTextNode('현재 장착 무기 대비 공격력 '));
        const sp = el('span', diff >= 0 ? 'up' : 'down', (diff >= 0 ? '▲ +' : '▼ ') + diff);
        line.appendChild(sp);
        stats.appendChild(line);
      }
      if (it.enh >= 6) stats.appendChild(el('div', 'up', it.enh >= 7 ? `푸른 빛 오라 (+${it.enh})` : `은은한 푸른 기운 (+${it.enh})`));
    } else {
      const cmpSlot = b.kind === 'ring' ? (!S.ring1 ? 'ring1' : !S.ring2 ? 'ring2' : 'ring1') : KIND_SLOT[b.kind];
      const cur = cmpSlot ? S[cmpSlot] : null;
      const cmpLabel = b.kind === 'ring' ? '반지' : (KIND_NAMES[b.kind] || '방어구');
      if (cur && cur.uid !== it.uid) {
        const curVal = (ITEM_BASE[cur.base].def || 0) + (cur.enh || 0), thisVal = (b.def || 0) + (it.enh || 0);
        const diff = thisVal - curVal;
        const line = el('div');
        line.appendChild(document.createTextNode(`현재 장착 ${cmpLabel} 대비 방어력 `));
        line.appendChild(el('span', diff >= 0 ? 'up' : 'down', (diff >= 0 ? '▲ +' : '▼ ') + diff));
        stats.appendChild(line);
      }
      if (it.enh >= 6) stats.appendChild(el('div', 'up', it.enh >= 7 ? `푸른 빛 오라 (+${it.enh})` : `은은한 푸른 기운 (+${it.enh})`));
    }
    stats.appendChild(el('div', null, `판매가 ${sellPrice(it)} 골드`));
    box.appendChild(stats);
    const actions = el('div', 'detail-actions');
    if (bagSel.equipped) {
      const un = el('button', 'btn', '해제'); un.addEventListener('click', () => { unequipItem(bagSel.slot || KIND_SLOT[b.kind]); refreshModal(); });
      actions.appendChild(un);
    } else {
      const canEquip = b.kind !== 'weapon' || !it.cls || it.cls === S.cls;
      if (b.kind === 'ring' && canEquip) {
        for (const rs of ['ring1', 'ring2']) {
          const occ = S[rs];
          const rb = el('button', 'btn gold', occ ? `반지 ${rs === 'ring1' ? '1' : '2'} 교체` : `반지 ${rs === 'ring1' ? '1' : '2'}에 장착`);
          rb.addEventListener('click', () => { if (equipItem(it, rs)) { bagSel = null; refreshModal(); } });
          actions.appendChild(rb);
        }
      } else {
        const eqb = el('button', 'btn gold', canEquip ? '장착' : '장착 불가'); eqb.disabled = !canEquip;
        eqb.addEventListener('click', () => { if (equipItem(it)) { bagSel = null; refreshModal(); } });
        actions.appendChild(eqb);
      }
      if (bagDiscard === it.uid) {
        const cf = el('button', 'btn danger', '정말 버리기');
        cf.addEventListener('click', () => { discardItem(it); bagDiscard = null; bagSel = null; refreshModal(); });
        actions.appendChild(cf);
        const cc = el('button', 'btn ghost', '취소'); cc.addEventListener('click', () => { bagDiscard = null; refreshModal(); });
        actions.appendChild(cc);
      } else {
        const db = el('button', 'btn ghost', '버리기');
        db.addEventListener('click', () => { bagDiscard = it.uid; refreshModal(); });
        actions.appendChild(db);
      }
    }
    box.appendChild(actions);
    body.appendChild(box);
    detailBoxEl = box;
  }
  // 항목을 고른 직후에는 상세(장착/해제) 버튼이 보이도록 그 상자까지 스크롤한다
  if (bagScrollToDetail) {
    bagScrollToDetail = false;
    if (detailBoxEl) requestAnimationFrame(() => { try { detailBoxEl.scrollIntoView({ block: 'nearest' }); } catch (e) { } });
  }

  // 자동 팔기 설정
  body.appendChild(el('div', 'sec-title', '자동 팔기'));
  body.appendChild(buildAutoSellBlock());

  // 미장착 장비 일괄 판매
  if (S.inventory.length) {
    body.appendChild(el('div', 'sec-title', '장비 일괄 판매'));
    body.appendChild(buildBulkSellBlock());
  }

  // 소모품/주문서
  body.appendChild(el('div', 'sec-title', '소모품 · 주문서'));
  const list = el('div', 'shop-list');
  const mkRow = (kind, key) => {
    const def = kind === 'potion' ? CONSUMABLES[key] : SCROLLS[key];
    const cnt = kind === 'potion' ? (S.potions[key] || 0) : (S.scrolls[key] || 0);
    const row = el('div', 'shop-row');
    const ico = el('span', 'shop-ico'); ico.appendChild(iconFor(kind, key)); row.appendChild(ico);
    const nm = el('span', 'shop-name');
    nm.appendChild(el('b', null, `${def.name} × ${cnt}`));
    nm.appendChild(el('span', null, def.desc));
    row.appendChild(nm);
    if (kind === 'potion') {
      const ub = el('button', 'btn small bag-use', '사용');
      ub.type = 'button'; ub.disabled = cnt <= 0; ub.dataset.useKey = key;
      ub.addEventListener('click', () => { usePotion(key); refreshModal(); });
      row.appendChild(ub);
    }
    list.appendChild(row);
  };
  for (const k of ['red', 'orange', 'blue', 'haste', 'move_haste', 'atk_haste', 'meat']) mkRow('potion', k);
  for (const k of ['weapon', 'armor', 'teleport', 'return', 'transform']) mkRow('scroll', k);
  body.appendChild(list);
  body.appendChild(el('div', 'help-text', '가방에 아이템을 제한 없이 자유롭게 보관할 수 있습니다.'));
}

/* ---------- 스탯 ---------- */
let resetConfirm = false;
function openStats() {
  resetConfirm = false;
  audioInit(); sfx('ui');
  showModal('능력치', buildStatsBody);
}
function buildStatsBody(body) {
  const c = CLASSES[S.cls];
  // 캐릭터 이름 (여기서도 바로 변경 가능)
  body.appendChild(el('div', 'sec-title', '캐릭터 이름'));
  const nameBox = el('div', 'name-box');
  const curRow = el('div', 'name-current');
  curRow.appendChild(el('span', null, '현재 이름'));
  const curVal = el('b', null, typeof getNick === 'function' ? getNick() : '모험가');
  curVal.id = 'statsCurrentName';
  curRow.appendChild(curVal);
  nameBox.appendChild(curRow);
  if (typeof buildNickEditor === 'function') {
    buildNickEditor(nameBox, {
      formId: 'statsNickForm', inputId: 'statsNickInput', saveId: 'statsNickSave', msgId: 'statsNickMsg',
      onSaved: (res) => { curVal.textContent = res.nick; }
    });
  }
  body.appendChild(nameBox);

  const sum = el('div', 'stat-summary');
  const addSum = (k, v) => { const s = el('span', null, k + ' '); s.appendChild(el('b', null, String(v))); sum.appendChild(s); };
  addSum('레벨', S.level);
  addSum('직업', c.name);
  addSum('공격력', ST.atk);
  addSum('AC(방어)', ST.ac);
  addSum('최대 HP', ST.maxHp);
  addSum('최대 MP', ST.maxMp);
  addSum('치명타', Math.round(ST.crit * 100) + '%');
  addSum('마법 저항', (ST.mr || 0) + '%');
  addSum('남은 스탯 포인트', S.statPoints);
  body.appendChild(sum);
  const descs = {
    STR: '근접(기사) 공격력 +1.1',
    DEX: '요정 공격력 +1.15 · 치명타 확률 +0.6%',
    CON: '최대 HP +6 · 방어력 +0.35',
    INT: '마법사 공격력 +1.2 · 최대 MP +3',
    WIS: '최대 MP +3 · MP 자연 회복 +0.25',
    CHA: '골드 획득 +0.4% · 장비 판매가 +1%'
  };
  for (const k of ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']) {
    const row = el('div', 'stat-row');
    row.appendChild(el('span', 'stat-key', k));
    row.appendChild(el('span', 'stat-val', S.stats[k]));
    row.appendChild(el('span', 'stat-desc', descs[k]));
    const b = el('button', 'stat-add', '+');
    b.disabled = S.statPoints <= 0;
    b.addEventListener('click', () => { if (applyStatPoint(k)) refreshModal(); });
    row.appendChild(b);
    body.appendChild(row);
  }
  body.appendChild(el('div', 'help-text', '레벨이 오를 때마다 스탯 포인트 1점을 받습니다. AC(방어도)는 낮을수록 좋습니다.'));
  const foot = el('div', 'detail-actions');
  foot.style.marginTop = '12px';
  const ng = el('button', 'btn ghost', '새 게임');
  ng.type = 'button'; ng.id = 'btnNewGameStats';
  ng.addEventListener('click', () => { openNewGameConfirm(); });
  foot.appendChild(ng);
  body.appendChild(foot);
}

/* ---------- 상점 ---------- */
function openShop() {
  bulkSellConfirm = null; autoSellConfirm = null; shopShow = BAG_PAGE;
  audioInit(); sfx('ui');
  showModal('잡화상인 · 상점', buildShopBody);
}
function buildShopBody(body) {
  const top = el('div', 'shop-gold');
  top.appendChild(el('i', 'coin')); top.appendChild(el('span', null, `보유 골드 ${S.gold}`));
  body.appendChild(top);
  body.appendChild(el('div', 'sec-title', '사기'));
  const list = el('div', 'shop-list');
  for (const si of SHOP_ITEMS) {
    const def = si.kind === 'potion' ? CONSUMABLES[si.key] : SCROLLS[si.key];
    const row = el('div', 'shop-row');
    const ico = el('span', 'shop-ico'); ico.appendChild(iconFor(si.kind, si.key)); row.appendChild(ico);
    const nm = el('span', 'shop-name');
    nm.appendChild(el('b', null, def.name));
    nm.appendChild(el('span', null, def.desc));
    row.appendChild(nm);
    row.appendChild(el('span', 'shop-price', si.price + 'G'));
    if (si.kind === 'scroll' && typeof SHOP_BULK_SCROLL_KEYS !== 'undefined' && SHOP_BULK_SCROLL_KEYS[si.key]) {
      const bw = el('span', 'shop-buy-group');
      for (const qty of [1, 10]) {
        const qb = el('button', 'btn small shop-buy shop-buy-qty', '×' + qty);
        qb.type = 'button';
        qb.dataset.buyKey = si.key; qb.dataset.buyQty = String(qty);
        qb.disabled = S.gold < si.price * qty;
        qb.addEventListener('click', () => { if (buyItem(si.kind, si.key, si.price, qty)) refreshModal(); });
        bw.appendChild(qb);
      }
      row.appendChild(bw);
    } else {
      const buy = el('button', 'btn small shop-buy', '구매');
      buy.disabled = S.gold < si.price;
      buy.addEventListener('click', () => { if (buyItem(si.kind, si.key, si.price)) refreshModal(); });
      row.appendChild(buy);
    }
    list.appendChild(row);
  }
  body.appendChild(list);

  // 장비 구매 (티셔츠·장갑·망토·반지·목걸이: 기본·중급)
  body.appendChild(el('div', 'sec-title', '장비 구매'));
  body.appendChild(el('div', 'help-text', '무기·방어구·티·장갑·망토를 구매하면 등급에 따라 랜덤옵션(1~4개)이 붙습니다. 반지·목걸이에는 랜덤옵션이 붙지 않습니다.'));
  const eqList = el('div', 'shop-list');
  for (const se of SHOP_EQUIP) {
    const b = ITEM_BASE[se.base];
    if (!b) continue;
    const row = el('div', 'shop-row');
    const ico = el('span', 'shop-ico'); ico.appendChild(el('span', 'inv-ico ' + b.kind, KIND_GLYPHS[b.kind] || '갑')); row.appendChild(ico);
    const nm = el('span', 'shop-name');
    const nmB = el('b', 'shop-eq-name ' + rarityClass(b.rar), b.name); nmB.style.color = RARITY[b.rar].color; nm.appendChild(nmB);
    nm.appendChild(el('span', null, `${RARITY[b.rar].name} · ${itemStatsLine({ base: se.base, enh: 0 })}`));
    row.appendChild(nm);
    row.appendChild(el('span', 'shop-price', se.price + 'G'));
    const buy = el('button', 'btn small shop-buy', '구매');
    buy.disabled = S.gold < se.price;
    buy.addEventListener('click', () => { if (buyItem('equip', se.base, se.price)) refreshModal(); });
    row.appendChild(buy);
    eqList.appendChild(row);
  }
  body.appendChild(eqList);

  body.appendChild(el('div', 'sec-title', '자동 팔기'));
  body.appendChild(buildAutoSellBlock());

  if (S.inventory.length) {
    body.appendChild(el('div', 'sec-title', `장비 팔기 (${S.inventory.length}개)`));
    body.appendChild(buildBulkSellBlock());
    const shopFrom = Math.max(0, S.inventory.length - shopShow);
    for (let si2 = S.inventory.length - 1; si2 >= shopFrom; si2--) {
      const it = S.inventory[si2];
      const row = el('div', 'sell-row');
      const nm = el('span', 'inv-name', itemName(it)); nm.style.color = rarityColor(it); row.appendChild(nm);
      row.appendChild(el('span', 'shop-price', sellPrice(it) + 'G'));
      const sb = el('button', 'btn small', '판매');
      sb.addEventListener('click', () => { sellItem(it); refreshModal(); });
      row.appendChild(sb);
      body.appendChild(row);
    }
    const shopShown = S.inventory.length - shopFrom;
    if (S.inventory.length > shopShown) {
      body.appendChild(el('div', 'bag-count-note', `최신순 ${fmtComma(shopShown)} / ${fmtComma(S.inventory.length)}개 표시 중`));
      const more = el('button', 'btn small bag-more', `더 보기 (남은 ${fmtComma(S.inventory.length - shopShown)}개)`);
      more.type = 'button'; more.dataset.shopMore = '1';
      more.addEventListener('click', () => { shopShow += BAG_PAGE; refreshModal(); sfx('ui'); });
      body.appendChild(more);
    }
  }
  body.appendChild(el('div', 'help-text', '강화 주문서는 대장장이에게 가져가세요. 무기·방어구 강화 주문서는 ×1 / ×10으로 한 번에 살 수 있습니다.'));
}

/* ---------- 대장장이 ---------- */
let smithScrollToPanel = false;
const smithState = { selUid: null, confirm: false, animItem: null, result: null, bulkSel: null, bulkResult: null, batchFilter: null, batchConfirm: false };
function openSmith() {
  smithState.selUid = null; smithState.confirm = false; smithState.animItem = null; smithState.result = null;
  smithState.bulkSel = null; smithState.bulkResult = null; smithScrollToPanel = false;
  smithState.batchFilter = (typeof bulkEnhDefaultFilter === 'function') ? bulkEnhDefaultFilter() : null;
  smithState.batchConfirm = false;
  audioInit(); sfx('ui');
  showModal('대장장이 · 강화', buildSmithBody);
}
function bulkSafePreview() {
  let items = 0, needW = 0, needA = 0;
  for (const sl of EQUIP_SLOTS) {
    const it = S[sl.key]; if (!it) continue;
    const cat = enhCat(it.kind), cap = ENH_SAFE[cat], cur = it.enh || 0;
    if (cur >= cap) continue;
    items++;
    if (cat === 'weapon') needW += cap - cur; else needA += cap - cur;
  }
  const haveW = S.scrolls.weapon || 0, haveA = S.scrolls.armor || 0;
  return { items, needW, needA, haveW, haveA, canW: Math.min(needW, haveW), canA: Math.min(needA, haveA), canDo: items > 0 && (Math.min(needW, haveW) + Math.min(needA, haveA)) > 0 };
}
function buildBulkSafeBox() {
  const pv = bulkSafePreview();
  const box = el('div', 'bulk-box');
  const info = el('div', 'bulk-info');
  info.appendChild(el('b', null, '장착 장비 안전 강화 일괄'));
  if (pv.items === 0) info.appendChild(el('div', null, '장착 중인 장비가 모두 안전선(무기 +6 · 방어구·장신구 +4) 이상입니다.'));
  else {
    info.appendChild(el('div', null, `안전선 미만 ${pv.items}종 — 필요: 무기 주문서 ${pv.needW}장 · 방어구 주문서 ${pv.needA}장 / 보유: ${pv.haveW}장 · ${pv.haveA}장`));
    info.appendChild(el('div', null, `한 번에 ${pv.canW + pv.canA}회까지 100% 안전하게 강화합니다.`));
  }
  box.appendChild(info);
  const acts = el('div', 'bulk-actions');
  const go = el('button', 'btn gold', '장착 장비 안전 강화 일괄');
  go.id = 'btnBulkSafe';
  go.disabled = !pv.canDo;
  go.addEventListener('click', () => {
    const res = bulkEnhanceToSafeEquipped();
    smithState.bulkSel = null; smithState.bulkResult = res;
    refreshModal();
  });
  acts.appendChild(go);
  box.appendChild(acts);
  return box;
}
/* 가방(미장착) 장비까지 포함하는 필터 일괄 강화 UI — 기존 "장착 장비 안전 강화 일괄"은 그대로 둔다 */
function buildBulkEnhanceBox() {
  if (!smithState.batchFilter) smithState.batchFilter = bulkEnhDefaultFilter();
  const f = smithState.batchFilter;
  const plan = bulkEnhancePlan(f);
  const box = el('div', 'bulk-box bulk-batch');
  box.id = 'bulkBatchBox';
  const info = el('div', 'bulk-info');
  info.appendChild(el('b', null, '가방 장비 포함 일괄 강화'));
  info.appendChild(el('div', null, '가방에 있는 장착 안 한 장비도 대장장이에게 한 번에 맡길 수 있습니다. 강화 성공·실패·파괴 규칙은 기존과 같고(안전선: 무기 +6·방어구·장신구 +4까지 100% 성공, 그 위는 실패 시 증발), 주문서 1장만 소모되며 골드는 들지 않습니다.'));
  box.appendChild(info);
  const chipRow = (title, defs, key) => {
    const row = el('div', 'bulk-filter-row');
    row.appendChild(el('span', 'bulk-filter-lbl', title));
    const chips = el('div', 'bulk-chips');
    for (const [val, label] of defs) {
      const on = String(f[key]) === String(val);
      const b = el('button', 'btn small' + (on ? ' gold on' : ''), label);
      b.type = 'button'; b.dataset.batchFilter = key; b.dataset.batchVal = String(val);
      b.disabled = smithState.batchConfirm;
      b.addEventListener('click', () => { f[key] = (key === 'target' && val !== 'safe') ? parseInt(val, 10) : val; smithState.batchConfirm = false; refreshModal(); sfx('ui'); });
      chips.appendChild(b);
    }
    row.appendChild(chips);
    return row;
  };
  box.appendChild(chipRow('대상', BULK_ENH_SCOPES, 'scope'));
  box.appendChild(chipRow('등급', BULK_ENH_RARS, 'rar'));
  box.appendChild(chipRow('부위', BULK_ENH_KINDS, 'kind'));
  box.appendChild(chipRow('목표', [['safe', '안전선까지'], [5, '+5'], [6, '+6'], [7, '+7'], [8, '+8'], [9, '+9']], 'target'));
  const pv = el('div', 'bulk-info');
  if (plan.items === 0) pv.appendChild(el('div', null, '조건에 맞는 강화 대상 장비가 없거나 이미 목표 수치입니다.'));
  else {
    pv.appendChild(el('div', null, `대상 ${fmtComma(plan.items)}개 — 목표까지 필요: 무기 주문서 ${fmtComma(plan.needW)}장 · 방어구 주문서 ${fmtComma(plan.needA)}장 / 보유: ${fmtComma(plan.haveW)}장 · ${fmtComma(plan.haveA)}장`));
    pv.appendChild(el('div', null, `보유 주문서로 ${fmtComma(plan.doableItems)}개(시도 ${fmtComma(plan.doableSteps)}회)까지 진행할 수 있습니다.${plan.doableItems < plan.items ? ' 주문서가 부족하면 취급 가능한 장비부터 강화하고 나머지는 그대로 둡니다.' : ''}`));
    if (plan.risky) {
      const w = el('div', 'enh-note rate-danger');
      w.textContent = `위험 구간 포함: 위험 강화 ${fmtComma(plan.riskySteps)}회(대상 ${fmtComma(plan.riskyItems)}개)는 실패 확률이 있으며 실패한 장비는 증발합니다.`;
      pv.appendChild(w);
    } else pv.appendChild(el('div', null, '선택한 목표는 모두 안전 구간(100% 성공)입니다. 실패·증발 없이 확정으로 강화됩니다.'));
    pv.appendChild(el('div', 'muted', '주문서가 부족하면 장착 장비 → 높은 등급 장비 순으로 처리합니다. 다른 직업 전용 무기는 제외되며, 반지·목걸이도 방어구 주문서로 강화됩니다.'));
  }
  box.appendChild(pv);
  if (!smithState.batchConfirm) {
    const acts = el('div', 'bulk-actions');
    const go = el('button', 'btn ' + (plan.risky ? 'danger' : 'gold'), plan.risky ? '위험 구간 포함 일괄 강화' : '가방 포함 안전 일괄 강화');
    go.id = 'btnBulkBatch'; go.type = 'button';
    go.disabled = !plan.canDo;
    go.addEventListener('click', () => { smithState.batchConfirm = true; refreshModal(); sfx('ui'); });
    acts.appendChild(go);
    box.appendChild(acts);
  } else {
    const cf = el('div', 'enh-confirm');
    const p = el('p');
    if (plan.risky) {
      p.appendChild(document.createTextNode(`대상 ${fmtComma(plan.items)}개(최대 ${fmtComma(plan.doableSteps)}회 시도 예정)를 일괄 강화합니다. `));
      p.appendChild(el('b', null, '위험 구간에서 실패하면 해당 장비가 증발하며, 남은 장비는 계속 진행합니다.'));
    } else {
      p.textContent = `대상 ${fmtComma(plan.doableItems)}개를 안전선까지 일괄 강화합니다. 안전 구간이라 실패·증발 없이 반드시 성공합니다.`;
    }
    cf.appendChild(p);
    const cfInfo = el('div', 'bulk-info');
    cfInfo.textContent = `소모 예정: 무기 주문서 최대 ${fmtComma(Math.min(plan.needW, plan.haveW))}장 · 방어구 주문서 최대 ${fmtComma(Math.min(plan.needA, plan.haveA))}장 (골드 소모 없음)`;
    cf.appendChild(cfInfo);
    const row = el('div', 'row');
    const no = el('button', 'btn ghost', '취소'); no.type = 'button';
    no.addEventListener('click', () => { smithState.batchConfirm = false; refreshModal(); });
    const ok = el('button', 'btn ' + (plan.risky ? 'danger' : 'gold'), plan.risky ? '증발 감수하고 일괄 강화 시작' : '일괄 강화 시작');
    ok.id = 'btnBulkBatchGo'; ok.type = 'button';
    ok.addEventListener('click', () => {
      const res = bulkEnhanceApply(smithState.batchFilter);
      smithState.batchConfirm = false; smithState.bulkResult = res;
      refreshModal();
    });
    row.appendChild(no); row.appendChild(ok);
    cf.appendChild(row);
    box.appendChild(cf);
  }
  return box;
}
function findEquipByUid(uid) {
  for (const sl of EQUIP_SLOTS) if (S[sl.key] && S[sl.key].uid === uid) return S[sl.key];
  return S.inventory.find(it => it.uid === uid) || null;
}
function buildSmithBody(body) {
  if (smithState.animItem) { buildEnhanceAnim(body); return; }
  if (smithState.result) { buildEnhanceResult(body); return; }
  if (smithState.bulkResult) { buildBulkEnhanceResult(body); return; }

  body.appendChild(el('div', 'help-text', '무기는 +6까지 안전(100%)하지만 +7부터 실패 시 증발합니다. 방어구·티·장갑·망토·장신구는 +4까지 안전하고 +5부터 실패 시 증발합니다.'));
  const wSc = S.scrolls.weapon || 0, aSc = S.scrolls.armor || 0;
  const scRow = el('div', 'shop-gold');
  scRow.style.justifyContent = 'flex-start';
  scRow.textContent = `무기 강화 주문서 ${wSc}장 · 방어구 강화 주문서 ${aSc}장 · 골드 ${S.gold}`;
  body.appendChild(scRow);

  body.appendChild(el('div', 'sec-title', '빠른 일괄 강화'));
  body.appendChild(buildBulkSafeBox());
  body.appendChild(buildBulkEnhanceBox());

  body.appendChild(el('div', 'sec-title', '강화할 장비 선택'));
  const items = [];
  for (const sl of EQUIP_SLOTS) if (S[sl.key]) items.push({ item: S[sl.key], eq: true });
  for (const it of S.inventory) { const b = ITEM_BASE[it.base]; if (b.kind === 'weapon' && it.cls !== S.cls) continue; items.push({ item: it, eq: false }); }

  if (!items.length) body.appendChild(el('div', 'muted', '강화할 장비가 없습니다.'));
  for (const { item, eq } of items) {
    const b = ITEM_BASE[item.base];
    const row = el('button', 'smith-item' + (smithState.selUid === item.uid ? ' sel' : ''));
    row.appendChild(el('span', 'inv-ico ' + b.kind, KIND_GLYPHS[b.kind] || '갑'));
    const meta = el('span', 'inv-meta');
    const nm = el('span', 'inv-name ' + rarityClass(b.rar), itemName(item)); nm.style.color = RARITY[b.rar].color; meta.appendChild(nm);
    meta.appendChild(el('span', 'inv-sub', itemStatsLine(item)));
    row.appendChild(meta);
    const tag = el('span', 'tag', eq ? '장착 중' : (KIND_NAMES[b.kind] || '방어구'));
    row.appendChild(tag);
    row.addEventListener('click', () => { smithState.selUid = item.uid; smithState.confirm = false; smithScrollToPanel = true; refreshModal(); sfx('ui'); });
    body.appendChild(row);
  }

  const sel = smithState.selUid != null ? findEquipByUid(smithState.selUid) : null;
  if (sel) {
    const b = ITEM_BASE[sel.base];
    const target = sel.enh + 1;
    const info = enhInfo(sel.kind, target);
    const scKey = enhCat(sel.kind);
    const scCnt = S.scrolls[scKey] || 0;
    const panel = el('div', 'enh-panel');
    const arrow = el('div', 'enh-arrow');
    arrow.appendChild(document.createTextNode(`${itemName(sel)}  →  `));
    arrow.appendChild(el('em', null, info ? (b.name + ' +' + target) : '최대 강화 (+9)'));
    panel.appendChild(arrow);
    if (info) {
      const tbl = el('table', 'enh-table');
      const tr1 = el('tr'); tr1.appendChild(el('td', null, '성공 확률')); tr1.appendChild(el('td', 'rate-' + (info.safe ? 'safe' : (info.rate >= 0.5 ? 'risk' : 'danger')), Math.round(info.rate * 100) + '%' + (info.safe ? ' (안전 구간)' : ''))); tbl.appendChild(tr1);
      const tr2 = el('tr'); tr2.appendChild(el('td', null, '실패 시')); tr2.appendChild(el('td', info.destroy ? 'danger' : 'rate-safe', info.destroy ? '장비 증발' : '변화 없음')); tbl.appendChild(tr2);
      const tr3 = el('tr'); tr3.appendChild(el('td', null, '소모')); tr3.appendChild(el('td', null, `${SCROLLS[scKey].name} 1장 (보유 ${scCnt}장)`)); tbl.appendChild(tr3);
      const tr4 = el('tr'); tr4.appendChild(el('td', null, '강화 효과')); tr4.appendChild(el('td', null, enhCat(sel.kind) === 'weapon' ? `공격력 +2 (현재 +${sel.enh * 2} → +${target * 2})` : `방어력 +1 · 최대HP +4 (현재 +${sel.enh}/${sel.enh * 4} → +${target}/${target * 4})`)); tbl.appendChild(tr4);
      panel.appendChild(tbl);
      const note = el('div', 'enh-note');
      if (info.destroy) {
        note.appendChild(document.createTextNode('실패하면 이 장비는 영영 사라집니다. '));
        note.appendChild(el('b', null, '주문서는 성공·실패와 무관하게 소모됩니다.'));
      } else note.textContent = '안전 구간입니다. 실패 없이 확정으로 강화됩니다.';
      panel.appendChild(note);
      if (target >= 7) panel.appendChild(el('div', 'stats-up', ''));
      if (scCnt <= 0) { const warn = el('div', 'enh-note rate-danger', `${SCROLLS[scKey].name}가 부족합니다.`); panel.appendChild(warn); }
      if (!smithState.confirm) {
        const go = el('button', 'btn gold enh-go', '강화하기');
        go.disabled = scCnt <= 0;
        go.addEventListener('click', () => { smithState.confirm = true; refreshModal(); sfx('ui'); });
        panel.appendChild(go);
      } else {
        const cf = el('div', 'enh-confirm');
        const p = el('p');
        if (info.destroy) {
          p.appendChild(document.createTextNode(`정말 「${itemName(sel)}」을(를) +${target}로 강화합니까? 성공 확률 ${Math.round(info.rate * 100)}%, `));
          p.appendChild(el('b', null, '실패 시 장비가 증발합니다.'));
        } else {
          p.textContent = `「${itemName(sel)}」을(를) +${target}로 강화합니다. 안전 구간이라 반드시 성공합니다. (주문서 1장 소모)`;
        }
        cf.appendChild(p);
        const row = el('div', 'row');
        const ok = el('button', 'btn gold', info.destroy ? '강화 시작 (승부)' : '강화 시작');
        ok.addEventListener('click', () => {
          smithState.confirm = false; smithState.animItem = sel; smithState.result = null;
          refreshModal();
        });
        const no = el('button', 'btn ghost', '취소'); no.addEventListener('click', () => { smithState.confirm = false; refreshModal(); });
        row.appendChild(no); row.appendChild(ok);
        cf.appendChild(row);
        panel.appendChild(cf);
      }
      // 원클릭 연속 강화: 목표 수치까지 보유 주문서로 자동 시도
      const cap = ENH_SAFE[scKey];
      const bbox = el('div', 'bulk-box'); bbox.id = 'smithBulkBox';
      bbox.appendChild(el('div', 'bulk-info', `연속 강화 — 목표 수치까지 보유 주문서(${SCROLLS[scKey].name} ${scCnt}장)로 자동 시도합니다. +${cap + 1}부터는 실패 시 장비가 증발하고 즉시 중단됩니다.`));
      const tlist = Array.from(new Set([cap, 3, 5, 6, 7, 8, 9])).filter(t => t > sel.enh && t <= MAX_ENH).sort((x, y) => x - y);
      if (smithState.bulkSel && smithState.bulkSel.uid === sel.uid && smithState.bulkSel.confirm) {
        const t = smithState.bulkSel.target;
        const cf = el('div', 'enh-confirm');
        const pp = el('p');
        pp.appendChild(document.createTextNode(`「${itemName(sel)}」을(를) +${t}까지 연속 강화합니다. 보유 주문서 ${scCnt}장. `));
        pp.appendChild(el('b', null, `+${cap + 1} 이상에서 실패하면 장비가 증발하며 즉시 중단됩니다.`));
        cf.appendChild(pp);
        const rr = el('div', 'row');
        const no2 = el('button', 'btn ghost', '취소');
        no2.addEventListener('click', () => { smithState.bulkSel = null; refreshModal(); });
        const ok2 = el('button', 'btn danger', `+${t}까지 강화 시작`); ok2.id = 'btnBulkTargetGo';
        ok2.addEventListener('click', () => {
          const res = bulkEnhanceToTarget(sel, t);
          smithState.bulkSel = null; smithState.bulkResult = res;
          refreshModal();
        });
        rr.appendChild(no2); rr.appendChild(ok2);
        cf.appendChild(rr);
        bbox.appendChild(cf);
        requestAnimationFrame(() => { try { bbox.scrollIntoView({ block: 'nearest' }); } catch (e) { } });
      } else {
        const chips = el('div', 'bulk-chips');
        for (const t of tlist) {
          const risky = t > cap;
          const chip = el('button', 'btn small' + (risky ? '' : ' gold'), `+${t}까지`);
          chip.disabled = scCnt <= 0;
          chip.dataset.target = t;
          chip.addEventListener('click', () => {
            if (scCnt <= 0) { sfx('deny'); return; }
            if (risky) { smithState.bulkSel = { uid: sel.uid, target: t, confirm: true }; refreshModal(); sfx('ui'); }
            else { const res = bulkEnhanceToTarget(sel, t); smithState.bulkSel = null; smithState.bulkResult = res; refreshModal(); }
          });
          chips.appendChild(chip);
        }
        bbox.appendChild(chips);
      }
      panel.appendChild(bbox);
      body.appendChild(panel);
      if (smithScrollToPanel) {
        smithScrollToPanel = false;
        requestAnimationFrame(() => { try { panel.scrollIntoView({ block: 'nearest' }); } catch (e) { } });
      }
    }
  }
}
function buildBulkEnhanceResult(body) {
  const r = smithState.bulkResult;
  if (!r) { buildSmithBody(body); return; }
  if (r.type === 'batch') {
    body.appendChild(el('div', 'sec-title', '일괄 강화 결과'));
    const box = el('div', 'bulk-result');
    if (r.steps > 0) {
      const head = el('div', 'bulk-info');
      head.appendChild(el('b', null, `일괄 강화 ${fmtComma(r.steps)}회 시도 · ${fmtComma(r.completed)}개 완성${r.partial ? ` · ${fmtComma(r.partial)}개 주문서 부족으로 중단` : ''}${r.destroyed.length ? ` · 증발 ${fmtComma(r.destroyed.length)}개` : ''}`));
      box.appendChild(head);
      const rarTxt = RARITY_ORDER.slice().reverse().filter(k => r.byRar[k]).map(k => `${RARITY[k].name} ${fmtComma(r.byRar[k])}개`).join(' · ');
      if (rarTxt) box.appendChild(el('div', 'bulk-info', `완성 등급: ${rarTxt}`));
      const kindTxt = BULK_ENH_KINDS.filter(([k]) => k !== 'all' && r.byKind[k]).map(([k, l]) => `${l} ${fmtComma(r.byKind[k])}개`).join(' · ');
      if (kindTxt) box.appendChild(el('div', 'bulk-info', `완성 부위: ${kindTxt}`));
      box.appendChild(el('div', 'bulk-info', `사용 주문서: 무기 ${fmtComma(r.usedW)}장 · 방어구 ${fmtComma(r.usedA)}장 → 남은 주문서: 무기 ${fmtComma(S.scrolls.weapon || 0)}장 · 방어구 ${fmtComma(S.scrolls.armor || 0)}장`));
      box.appendChild(el('div', 'bulk-info', `공격력 ${r.before.atk} → ${r.after.atk} · AC ${r.before.ac} → ${r.after.ac} · 최대 HP ${r.before.maxHp} → ${r.after.maxHp} · 최대 MP ${r.before.maxMp} → ${r.after.maxMp}`));
      if (r.destroyed.length) {
        const w = el('div', 'enh-note rate-danger');
        const names = r.destroyed.slice(0, 6).map(d => `${d.name} (+${d.target} 시도)`).join(', ');
        w.textContent = `증발 ${r.destroyed.length}개: ${names}${r.destroyed.length > 6 ? ` 외 ${r.destroyed.length - 6}개` : ''}`;
        box.appendChild(w);
      }
      if (r.short) box.appendChild(el('div', 'enh-note rate-danger', '주문서가 부족해 남은 장비는 그대로 두고 멈췄습니다.'));
    } else {
      box.appendChild(el('div', 'bulk-info', '강화할 장비가 없거나 보유 주문서가 부족합니다.'));
    }
    body.appendChild(box);
    const row = el('div', 'enh-done-row');
    const ok = el('button', 'btn gold', '확인'); ok.id = 'btnBulkResultOk'; ok.type = 'button';
    ok.addEventListener('click', () => { smithState.bulkResult = null; smithState.batchFilter = bulkEnhDefaultFilter(); smithState.batchConfirm = false; refreshModal(); });
    row.appendChild(ok);
    body.appendChild(row);
    return;
  }
  if (r.type === 'safe') {
    body.appendChild(el('div', 'sec-title', '장착 장비 안전 강화 일괄 결과'));
    const box = el('div', 'bulk-result');
    if (r.steps > 0) {
      const head = el('div', 'bulk-info'); head.appendChild(el('b', null, `장착 장비 ${r.items.length}종 · ${r.steps}회 안전 강화 완료`)); box.appendChild(head);
      const tbl = el('table', 'enh-table');
      for (const it of r.items) {
        const tr = el('tr'); tr.appendChild(el('td', null, `${it.slot} · ${it.base}`));
        tr.appendChild(el('td', 'rate-safe', `+${it.from} → +${it.to}`)); tbl.appendChild(tr);
      }
      box.appendChild(tbl);
      box.appendChild(el('div', 'bulk-info', `사용 주문서: 무기 ${r.usedW}장 · 방어구 ${r.usedA}장 → 남은 주문서: 무기 ${S.scrolls.weapon || 0}장 · 방어구 ${S.scrolls.armor || 0}장`));
      box.appendChild(el('div', 'bulk-info', `공격력 ${r.before.atk} → ${r.after.atk} · AC ${r.before.ac} → ${r.after.ac} · 최대 HP ${r.before.maxHp} → ${r.after.maxHp} · 최대 MP ${r.before.maxMp} → ${r.after.maxMp}`));
    } else {
      box.appendChild(el('div', 'bulk-info', '안전 강화할 장비가 없거나 주문서가 부족합니다.'));
    }
    if (r.short) {
      const s = el('div', 'enh-note rate-danger');
      s.textContent = `${SCROLLS[r.short.scKey].name}가 부족해 「${r.short.name}」(${r.short.slot})${josa(r.short.slot, '은', '는')} ${r.short.need}회 남은 지점에서 멈췄습니다.`;
      box.appendChild(s);
    }
    body.appendChild(box);
  } else {
    body.appendChild(el('div', 'sec-title', '연속 강화 결과'));
    const box = el('div', 'bulk-result');
    const h = el('div', 'bulk-info');
    h.appendChild(el('b', null, r.destroyed ? `「${r.baseName}」 증발 — 연속 강화 중단` : `「${r.baseName}」 +${r.finalEnh}${r.reason === 'complete' ? ' 완성!' : ''}`));
    box.appendChild(h);
    const tbl = el('table', 'enh-table');
    const add = (k, v, cls) => { const tr = el('tr'); tr.appendChild(el('td', null, k)); tr.appendChild(el('td', cls || null, v)); tbl.appendChild(tr); };
    add('목표', `+${r.target}`);
    add('시도', `${r.attempts}회 시도 · 성공 ${r.successes}회 · 실패 ${r.failures}회`);
    add('최종', r.destroyed ? '증발' : `+${r.finalEnh}`, r.destroyed ? 'danger' : 'rate-safe');
    add('사용 주문서', `${r.used}장 (남은 ${r.kind === 'weapon' ? (S.scrolls.weapon || 0) : (S.scrolls.armor || 0)}장)`);
    box.appendChild(tbl);
    let why = '';
    if (r.reason === 'no_scroll') why = '주문서가 부족하여 목표에 도달하기 전에 멈췄습니다.';
    else if (r.reason === 'destroyed') why = `+${r.from + r.successes + 1} 시도에서 실패하여 장비가 재가 되어 사라졌습니다…`;
    else if (r.reason === 'max') why = '이미 최대 강화(+9)입니다.';
    else if (r.reason === 'complete') why = `목표한 +${r.target} 강화를 달성했습니다.`;
    if (why) box.appendChild(el('div', r.destroyed ? 'enh-note rate-danger' : 'bulk-info', why));
    box.appendChild(el('div', 'bulk-info', `공격력 ${r.before.atk} → ${r.after.atk} · AC ${r.before.ac} → ${r.after.ac} · 최대 HP ${r.before.maxHp} → ${r.after.maxHp}`));
    body.appendChild(box);
  }
  const row = el('div', 'enh-done-row');
  const ok = el('button', 'btn gold', '확인'); ok.id = 'btnBulkResultOk';
  ok.addEventListener('click', () => { smithState.bulkResult = null; refreshModal(); });
  row.appendChild(ok);
  body.appendChild(row);
}
function buildEnhanceAnim(body) {
  const item = smithState.animItem;
  const info = enhInfo(item.kind, item.enh + 1) || { rate: 1, safe: true, destroy: false };
  const target = item.enh + 1;
  body.textContent = '';
  const stage = el('div', 'enh-stage');
  const cv = document.createElement('canvas');
  stage.appendChild(cv);
  const label = el('div', 'enh-label');
  label.appendChild(document.createTextNode(`${itemName(item)}  →  +${target}`));
  label.appendChild(el('small', null, info.safe ? '안전 구간 · 성공 확률 100%' : `성공 확률 ${Math.round(info.rate * 100)}% · 실패 시 장비 증발`));
  stage.appendChild(label);
  body.appendChild(stage);
  const note = el('div', 'enh-note', info.destroy ? '대장장이가 숨을 고르고 망치를 듭니다… 두근, 두근…' : '대장장이가 망치를 듭니다… 쨍그랑!');
  body.appendChild(note);

  const DUR = info.safe ? 1250 : 1750;
  const strikes = info.safe ? 3 : 5;
  const t0 = performance.now();
  let lastStrike = -1, nextBeat = 0.25, ended = false;
  function tick(now) {
    if (smithState.animItem !== item) return; // 모달이 닫힘
    const ms = now - t0;
    const t = ms / 1000, p = Math.min(1, ms / DUR);
    drawAnvilStage(cv, t, p, info);
    const idx = Math.floor(p * strikes);
    if (idx > lastStrike && p < 0.9) { lastStrike = idx; sfx('hammer'); vib(10); }
    if (!info.safe && t >= nextBeat && p < 0.94) { sfx('heartbeat'); nextBeat += Math.max(0.16, 0.5 - p * 0.34); }
    if (p >= 1 && !ended) {
      ended = true;
      finishEnhance(item);
      return;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function drawAnvilStage(cv, t, p, info) {
  const dpr = Math.min(1.25, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 300, H = cv.clientHeight || 168;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  // 배경 불빛
  const fl = 0.6 + 0.4 * Math.sin(t * 12);
  const gr = g.createRadialGradient(W * 0.5, H * 0.72, 4, W * 0.5, H * 0.72, W * 0.55);
  gr.addColorStop(0, `rgba(255,150,60,${0.26 + 0.1 * fl})`); gr.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // 모루
  const cx = W * 0.5, by = H * 0.76;
  g.fillStyle = '#2c2622'; g.fillRect(cx - 9, by, 18, H - by);
  g.fillStyle = '#5a5048'; g.fillRect(cx - 38, by - 14, 76, 14);
  g.fillStyle = '#7a6f64'; g.fillRect(cx - 38, by - 14, 76, 3);
  g.beginPath(); g.moveTo(cx - 38, by - 12); g.lineTo(cx - 58, by - 9); g.lineTo(cx - 38, by - 2); g.closePath(); g.fillStyle = '#4a423c'; g.fill();
  // 장비 실루엣
  g.save(); g.translate(cx, by - 15);
  const col = '#cfd6e2';
  g.fillStyle = col; g.fillRect(-18, -5, 36, 5);
  g.fillStyle = '#8a6a38'; g.fillRect(-22, -3, 5, 5);
  g.restore();
  // 망치 궤적
  const strikes = info.safe ? 3 : 5;
  const phase = p * strikes;
  const frac = phase - Math.floor(phase);
  const hitF = 0.62;
  const raise = frac < hitF ? Math.sin((frac / hitF) * Math.PI * 0.5) : 1 - (frac - hitF) / (1 - hitF);
  const ang = -Math.PI * 0.62 - raise * 0.9;
  g.save();
  g.translate(cx + 34, by - 18);
  g.rotate(ang);
  g.fillStyle = '#4a3420'; g.fillRect(-4, -46, 8, 50);
  g.fillStyle = '#7a7f8a'; g.fillRect(-15, -66, 30, 22);
  g.fillStyle = '#a8b0bc'; g.fillRect(-15, -66, 30, 4);
  g.restore();
  // 충격 순간 스파크
  const sinceHit = frac >= hitF ? (frac - hitF) / (1 - hitF) : 9;
  if (sinceHit < 0.6) {
    const a = 1 - sinceHit / 0.6;
    for (let i = 0; i < 12; i++) {
      const ang2 = -Math.PI / 2 + (hash2(i, Math.floor(phase), 7) - 0.5) * 2.6;
      const dist = 8 + sinceHit * 60 * (0.4 + hash2(i, 3, 9));
      const sx = cx + Math.cos(ang2) * dist, sy = by - 18 + Math.sin(ang2) * dist * 0.8 + sinceHit * 26;
      g.fillStyle = `rgba(255,${200 - i * 6},${90 + i * 8},${a})`;
      g.fillRect(sx - 1.5, sy - 1.5, 3.2, 3.2);
    }
    const fg = g.createRadialGradient(cx, by - 18, 0, cx, by - 18, 46);
    fg.addColorStop(0, `rgba(255,240,190,${0.8 * a})`); fg.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = fg; g.fillRect(cx - 50, by - 68, 100, 100);
  }
  // 푸른 빛 (위험 구간 긴장감)
  if (!info.safe) {
    const bg = g.createRadialGradient(cx, by - 15, 0, cx, by - 15, 30 + p * 60);
    bg.addColorStop(0, `rgba(120,175,255,${0.10 + p * 0.4})`); bg.addColorStop(1, 'rgba(120,175,255,0)');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
  }
}
function finishEnhance(item) {
  const res = doEnhance(item);
  smithState.animItem = null;
  smithState.result = res;
  if (res.ok) {
    if (res.success) {
      sfx('enh_ok'); vib([20, 40, 40]);
      goldFlash = Math.max(goldFlash, res.target >= 7 ? 0.9 : 0.5);
    } else {
      sfx('enh_destroy'); vib([90, 50, 120]);
      hurtVig = Math.max(hurtVig, 0.9);
    }
  }
  refreshModal();
}
function buildEnhanceResult(body) {
  const r = smithState.result;
  if (!r || !r.ok) { smithState.result = null; buildSmithBody(body); return; }
  const ok = r.success;
  const stage = el('div', 'enh-stage');
  const box = el('div', 'enh-result ' + (ok ? 'ok' : 'fail'));
  const h3 = el('h3', null, ok ? (r.target >= 7 ? '푸른 빛이 감돕니다!' : '강화 성공!') : '장비 증발…');
  box.appendChild(h3);
  let txt;
  if (ok) txt = r.target >= 7 ? `${r.baseName} +${r.target} — 강렬한 푸른 기운이 장비를 감쌉니다!` : `${r.baseName} +${r.target} 강화에 성공했습니다!`;
  else txt = `${r.baseName} +${r.target} 강화에 실패하여 장비가 재가 되어 사라졌습니다…`;
  const p = el('p', null, txt);
  box.appendChild(p);
  stage.appendChild(box);
  body.appendChild(stage);
  if (ok) {
    const tbl = el('table', 'enh-table');
    const tr = el('tr'); tr.appendChild(el('td', null, '현재 강화 효과'));
    tr.appendChild(el('td', 'rate-safe', enhCat(r.kind) === 'weapon' ? `공격력 +${r.target * 2}` : `방어력 +${r.target} · 최대HP +${r.target * 4}`));
    tbl.appendChild(tr); body.appendChild(tbl);
  }
  const row = el('div', 'enh-done-row');
  const item = r.item && findEquipByUid(r.item.uid);
  if (ok && item && (S.scrolls[enhCat(item.kind)] || 0) > 0 && item.enh < MAX_ENH) {
    const again = el('button', 'btn gold', '계속 강화');
    again.addEventListener('click', () => { smithState.result = null; smithState.selUid = item.uid; refreshModal(); });
    row.appendChild(again);
  }
  const done = el('button', 'btn', '확인');
  done.addEventListener('click', () => { smithState.result = null; refreshModal(); });
  row.appendChild(done);
  body.appendChild(row);
}

/* ---------- 경비병 ---------- */
function openGuard() {
  audioRef(); sfx('ui');
  showModal('경비병', (body) => {
    const box = el('div', 'guard-box');
    const lines = [
      '「회색 마을은 안전지대일세. 회복의 샘터 곁에 서 있으면 생기가 차오르지.」',
      '조작: 왼쪽 아래 조이스틱으로 이동, 땅을 탭하면 그곳으로 걸어가지. 몬스터를 탭하면 대상을 고정하고, 공격 버튼(또는 Space·J)으로 베어 주게. 회피(Shift·K)는 무적 판정이야.',
      '훈련장의 허수아비는 레벨과 상관없이 언제든 경험치를 주지. 검을 익히기에 좋아.',
      '북문 포탈로 안개 초원(초원 필드)으로 나가면, 그 안의 포탈로 해골 묘실 1층과 검은 성터 2층이 이어진다네. 2층에는 「성터의 군주」가 잠들어 있지.',
      '서쪽 관문 포탈은 잿빛 황무지, 동쪽 관문 포탈은 얼어붙은 협곡으로 이어진다네. 황무지 너머에는 용암 동굴, 협곡 너머에는 심연의 신전이 있지. 용암 동굴에는 「화염 군주 이그니스」, 심연의 신전에는 「심연의 제왕」이 군림하고 있으니 조심하게.',
      '「지역 이동」 목록 맨 아래의 군주의 투기장은 일반 몬스터 없이 보스만 되살아나는 전용 투기장이라네. 고블린 족장·오크 대장군·성터의 군주·서리 군주·화염 군주·심연의 제왕 6종이 자리를 지키고, 어느 보스든 처치할 때마다 신화 등급 장비가 최소 하나씩은 반드시 나오지.',
      '오른쪽 미니맵이나 「지역 이동」 버튼을 누르면 어느 지역이든 한 번에 이동할 수 있지. 변신 주문서는 Lv.1 해골 병사부터 Lv.300 성터의 신왕까지 15단계로 열리고 1시간(60분) 동안 유지된다네.',
      '무기는 +6까지 안전하지만 +7부터 실패하면 장비가 사라진다네. 대장장이에게 신중히 맡기게.'
    ];
    for (const s of lines) { const p = el('p', null, s); p.style.marginBottom = '8px'; box.appendChild(p); }
    body.appendChild(box);
    const b = el('button', 'btn', '알겠습니다');
    b.style.width = '100%';
    b.addEventListener('click', closeModal);
    body.appendChild(b);
  });
}
function audioRef() { if (typeof audioInit === 'function') audioInit(); }

/* ---------- 지역 이동 모달 (9개 지역 레벨 제한 없이 한 번에 즉시 이동) ---------- */
function openRegionModal() {
  if (typeof modalIsOpen === 'function' && modalIsOpen()) return;
  audioInit(); sfx('ui');
  showModal('지역 이동', buildRegionBody);
}
function buildRegionBody(body) {
  body.appendChild(el('div', 'help-text region-help', '9개 지역을 레벨 제한 없이 한 번에 이동할 수 있습니다. 지역을 탭하면 즉시 이동합니다.'));
  const grid = el('div', 'region-grid');
  for (const zid of ZONE_MENU_ORDER) {
    const z = ZONES[zid];
    if (!z) continue;
    const cur = !!(zone && zone.id === zid);
    const card = el('button', 'region-card' + (cur ? ' current' : ''));
    card.type = 'button'; card.dataset.zone = zid;
    card.appendChild(el('span', 'region-ico ' + z.theme));
    const meta = el('span', 'region-meta');
    meta.appendChild(el('b', 'region-name', z.name));
    meta.appendChild(el('span', 'region-sub', z.sub));
    card.appendChild(meta);
    card.appendChild(el('span', 'region-go' + (cur ? ' cur' : ''), cur ? '현재' : '이동'));
    card.addEventListener('click', () => {
      sfx('ui');
      if (zone && zone.id === zid) { closeModal(); return; }
      const from = zone ? zone.id : null;
      closeModal();
      travel(zid, { from });
    });
    grid.appendChild(card);
  }
  body.appendChild(grid);
  body.appendChild(el('div', 'help-text', '지역을 이동해도 레벨·장비·골드·진행 상황은 그대로 유지됩니다.'));
}

/* ---------- 변신 선택 모달 (변신 주문서 · Lv.1~300 15단계 해금 · 지속 1시간) ---------- */
function fmtClock(sec) { sec = Math.max(0, Math.ceil(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
function transformBonusText(tf) {
  const p = [];
  if (tf.atkPct) p.push('공격 +' + Math.round(tf.atkPct * 100) + '%');
  p.push('공속 +' + Math.round((tf.atkSpd - 1) * 100) + '%');
  p.push('이속 +' + Math.round((tf.moveSpd - 1) * 100) + '%');
  if (tf.def) p.push('방어 +' + tf.def);
  if (tf.crit) p.push('치명타 +' + Math.round(tf.crit * 100) + '%');
  if (tf.mpReg) p.push('MP회복 +' + tf.mpReg);
  if (tf.hpPct) p.push('최대HP +' + Math.round(tf.hpPct * 100) + '%');
  if (tf.mpPct) p.push('최대MP +' + Math.round(tf.mpPct * 100) + '%');
  if (tf.skillCost) p.push('스킬 MP -' + Math.round((1 - tf.skillCost) * 100) + '%');
  return p.join(' · ');
}
function drawTransformPreview(cv, tf, unlocked, active) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  const gr = g.createRadialGradient(W / 2, H * 0.72, 2, W / 2, H * 0.72, W * 0.7);
  gr.addColorStop(0, active ? 'rgba(230,180,90,0.4)' : (unlocked ? 'rgba(140,110,180,0.35)' : 'rgba(70,60,60,0.3)'));
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const spr = getSprite(tf.sprite, false);
  const s = Math.min((W - 8) / spr._w, (H - 8) / spr._h);
  g.imageSmoothingEnabled = false;
  if (!unlocked) g.globalAlpha = 0.42;
  g.drawImage(spr, W / 2 - spr._w * s / 2, H - spr._h * s - 2, spr._w * s, spr._h * s);
  g.globalAlpha = 1;
}
let tfModalGuardUntil = 0;   // 모달을 연 직후 같은 탭의 뒤따르는 클릭·연타를 무시 (400ms)
let tfCardLockUntil = 0;     // 변신 카드 클릭 중복 방지 (400ms) — 주문서는 정확히 1장만 소비
function openTransformModal() {
  if (P.dead) return;
  if (typeof modalIsOpen === 'function' && modalIsOpen()) return;
  const now = uiNowMs();
  if (now < tfModalGuardUntil) return; // 직전 탭으로 막 열린 직후의 중복 열기 무시
  tfModalGuardUntil = now + 400;
  tfCardLockUntil = now + 400;
  audioInit(); sfx('ui');
  showModal('변신 — 모습 선택', buildTransformBody);
}
function buildTransformBody(body) {
  const cur = (typeof activeTransform === 'function') ? activeTransform() : null;
  const scCnt = S.scrolls.transform || 0;
  const unlockedN = (typeof unlockedTransformCount === 'function') ? unlockedTransformCount(S.level) : 0;
  const nextTf = (typeof nextTransformOf === 'function') ? nextTransformOf(S.level) : null;
  const top = el('div', 'tf-top');
  top.appendChild(el('span', null, `변신 주문서 ${scCnt}장 · 현재 Lv.${S.level} · 해금 ${unlockedN}/${TRANSFORM_ORDER.length}`));
  body.appendChild(top);
  const nextHint = el('div', 'tf-next-hint' + (nextTf ? '' : ' done'), nextTf ? `다음 해금: Lv.${nextTf.lv} ${nextTf.name} (${nextTf.lv - S.level}레벨 남음)` : 'Lv.300 최종 변신까지 모두 해금했습니다.');
  body.appendChild(nextHint);
  const msgEl = el('div', 'tf-msg'); msgEl.id = 'tfMsg';
  body.appendChild(msgEl);
  if (cur) {
    const ab = el('div', 'tf-active-box');
    ab.appendChild(el('b', null, `변신 중: ${cur.name}`));
    ab.appendChild(el('span', null, `남은 시간 ${fmtClock(P.buffs.transform)} · ${transformBonusText(cur)}`));
    const rel = el('button', 'btn ghost tf-release', '변신 풀기');
    rel.type = 'button'; rel.id = 'btnTransformRelease';
    rel.addEventListener('click', () => { clearTransform(); refreshModal(); });
    ab.appendChild(rel);
    body.appendChild(ab);
  }
  body.appendChild(el('div', 'sec-title', `변신 목록 — 15단계 (내 레벨 Lv.${S.level} 기준 해금 ${unlockedN}개)`));
  const grid = el('div', 'tf-grid');
  for (const key of TRANSFORM_ORDER) {
    const tf = TRANSFORMS[key];
    const tier = (typeof TRANSFORM_TIERS !== 'undefined' && TRANSFORM_TIERS[tf.tier]) ? TRANSFORM_TIERS[tf.tier] : { name: '일반', color: '#d8cdb8' };
    const unlocked = S.level >= tf.lv;
    const active = !!cur && cur.key === key;
    const isNext = !!nextTf && nextTf.key === key;
    const card = el('button', 'tf-card' + (unlocked ? '' : ' locked') + (active ? ' active' : '') + (isNext ? ' next' : ''));
    card.type = 'button';
    card.dataset.tf = key;
    card.dataset.lv = String(tf.lv);
    card.dataset.tier = tf.tier || 'normal';
    if (!unlocked) card.disabled = true;
    const cv = document.createElement('canvas');
    cv.className = 'tf-sprite' + (unlocked ? '' : ' locked');
    cv.width = 56; cv.height = 64;
    drawTransformPreview(cv, tf, unlocked, active);
    card.appendChild(cv);
    const meta = el('span', 'tf-meta');
    const nmRow = el('span', 'tf-name-row');
    nmRow.appendChild(el('b', 'tf-name', tf.name));
    const tierEl = el('span', 'tf-tier', tier.name); tierEl.style.color = tier.color; tierEl.style.borderColor = tier.color;
    nmRow.appendChild(tierEl);
    nmRow.appendChild(el('span', 'tf-lv ' + (unlocked ? 'open' : 'lock'), unlocked ? `Lv.${tf.lv} 해금` : `Lv.${tf.lv} 필요`));
    meta.appendChild(nmRow);
    meta.appendChild(el('span', 'tf-bonus', transformBonusText(tf)));
    meta.appendChild(el('span', 'tf-desc', tf.desc));
    const stateTxt = active ? '변신 중' : (unlocked ? (scCnt > 0 ? '이 모습으로 변신' : '변신 주문서 없음') : `Lv.${tf.lv} 잠금 · ${tf.lv - S.level}레벨 남음`);
    meta.appendChild(el('span', 'tf-state ' + (active ? 'on' : (unlocked ? 'ready' : 'lock')), stateTxt));
    card.appendChild(meta);
    if (unlocked) {
      card.addEventListener('click', (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        const now = uiNowMs();
        if (now < tfCardLockUntil) return; // 모달이 막 열린 직후의 유령 클릭·빠른 연타는 무시 (정확히 1회만)
        tfCardLockUntil = now + 400;
        const res = applyTransform(key);
        if (res && res.ok) { sfx('ui'); closeModal(); }
        else if (res && res.reason === 'busy') { return; }
        else if (res && res.reason === 'no_scroll') { msgEl.textContent = '변신 주문서가 부족합니다. 잡화상인에게서 구매하거나 몬스터·보스 드롭으로 얻으세요.'; msgEl.className = 'tf-msg err'; }
        else { msgEl.textContent = '지금은 변신할 수 없습니다.'; msgEl.className = 'tf-msg err'; }
      });
    }
    grid.appendChild(card);
  }
  body.appendChild(grid);
  body.appendChild(el('div', 'help-text', '변신 주문서 1장을 사용하면 선택한 모습으로 1시간(60분) 동안 변신합니다. 변신 중 다른 모습을 고르거나 다시 사용하면 60분으로 새로 채워집니다. 변신 보너스(공격력·공격속도·이동속도·방어(AC)·치명타·최대HP·최대MP·MP 회복·스킬 MP 소모)는 바로 반영됩니다.'));
}

/* ---------- 새 게임 (직업 선택 + 이름 입력 화면으로) ---------- */
function resetToTitleForNewGame() {
  // 1) 현재 슬롯의 저장값만 비우기 — 다른 슬롯 캐릭터와 슬롯 메타는 그대로 유지한다
  try {
    const del = [];
    const slotPre = (activeSlot >= 2) ? ('dark_ruin_rpg_s' + activeSlot + '_') : null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (slotPre) { if (k.indexOf(slotPre) === 0) del.push(k); continue; } // 슬롯 2~4: 그 슬롯 접두어 키만
      if (k.indexOf('dark_ruin_rpg_') !== 0) continue;
      if (isSlotMetaKey(k)) continue; // 슬롯 메타·다른 슬롯 키는 보존
      del.push(k);
    }
    del.forEach(k => localStorage.removeItem(k));
    if (typeof clearSaveMirror === 'function') clearSaveMirror();
    if (typeof SLOTS_META !== 'undefined') {
      const m = getSlotMeta(activeSlot, true);
      m.huntOn = false; m.zone = ''; m.lastTs = Date.now(); m.hpPct = 100;
      resetSlotSess(m, Date.now());
      saveSlotsMetaNow();
      slotActiveTrack = null;
    }
  } catch (e) { }
  // 2) 진행 중이던 게임/예약 저장/오버레이 정리
  running = false;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  try { if (typeof closeChat === 'function') closeChat(); } catch (e) { }
  try { if (typeof closeModal === 'function') closeModal(); } catch (e) { }
  const death = $('deathOverlay'); if (death) death.classList.add('hidden');
  const fade = $('fade'); if (fade) fade.classList.remove('on');
  travelLock = false;
  // 3) 메모리 상태 초기화 (새 캐릭터)
  S.cls = null; S.level = 1; S.exp = 0; S.gold = 0; S.map = 'town';
  S.potions = { red: 0, orange: 0, blue: 0, haste: 0, meat: 0, move_haste: 0, atk_haste: 0 };
  S.scrolls = { weapon: 0, armor: 0, teleport: 0, return: 0, transform: 0 };
  S.weapon = null; S.armor = null; S.shirt = null; S.gloves = null; S.cloak = null; S.ring1 = null; S.ring2 = null; S.amulet = null; S.inventory = [];
  S.stats = null; S.statPoints = 0; S.satiety = 100; S.alignment = 0;
  S.bossKills = 0; S.bestZone = 0; S.sound = true; S.kills = 0;
  S.autoSell = 'off'; autoSellConfirm = null;
  if (typeof updateAutoSellButton === 'function') updateAutoSellButton(true);
  if (typeof AUTO !== 'undefined') { AUTO.on = false; AUTO.target = null; AUTO.moving = false; AUTO.manualT = 0; AUTO.stuckT = 0; AUTO.slideT = 0; AUTO.waitLogged = false; }
  if (typeof uiUpdateAutoButton === 'function') uiUpdateAutoButton(true);
  P.cls = 'knight'; P.dead = false; P.hp = 1; P.mp = 1; P.fx = 15; P.fy = 15;
  P.vx = 0; P.vy = 0; P.atkT = 0; P.chain = 0; P.comboT = 0; P.attackAnim = null;
  P.dodgeT = 0; P.potionCd = 0; P.hurtFlash = 0; P.target = null; P.moveDest = null; P.path = null;
  P.moving = false; P.volley = null; P.skillCd = [0, 0, 0]; P.transformKey = null;
  P.buffs = { haste: 0, transform: 0, moveHaste: 0, atkHaste: 0 };
  MON = []; LOOT = []; PROJ = []; TEL = []; FX = []; PARTS = []; FLOATS = [];
  LOGS.length = 0;
  if (typeof uiRenderLog === 'function') uiRenderLog();
  const chips = $('buffChips'); if (chips) chips.textContent = '';
  lastBuffText = ''; lastInteractKey = null; currentInteract = null;
  if (typeof ON !== 'undefined') {
    ON.chatHistoryLoaded = false; ON.lastChatId = 0; ON.unread = 0; ON.chatOpen = false; ON.socialOpen = false; ON.peers = [];
  }
  const chatLog = $('chatLog'); if (chatLog) chatLog.textContent = '';
  if (typeof updateChatBadge === 'function') updateChatBadge();
  // 4) 직업 선택 + 이름 입력 화면으로
  selectedCls = null;
  document.querySelectorAll('.class-card').forEach(c => c.classList.remove('selected'));
  const desc = $('clsDesc'); if (desc) desc.textContent = '직업을 선택하세요.';
  const startBtn = $('btnStart'); if (startBtn) startBtn.disabled = true;
  const ni = $('startNameInput');
  if (ni) { ni.value = '모험가'; ni.removeAttribute('aria-invalid'); }
  const nm = $('startNameMsg'); if (nm) { nm.textContent = ''; nm.className = 'start-name-msg'; }
  const gs = $('gameScreen'); if (gs) gs.classList.remove('active');
  const cs = $('classScreen'); if (cs) cs.classList.add('active');
  initTitleScreen();
  if (typeof AUDIO !== 'undefined' && AUDIO.master) AUDIO.master.gain.value = S.sound ? 0.5 : 0;
  updateSoundBtn();
  if (typeof sfx === 'function') { try { sfx('ui'); } catch (e) { } }
}
function openNewGameConfirm() {
  audioInit(); sfx('ui');
  showModal('새 게임', (body) => {
    const box = el('div', 'newgame-confirm');
    box.appendChild(el('p', 'newgame-text', `현재 슬롯(${activeSlot})의 캐릭터만 초기화하고 직업 선택(Lv.1 새 캐릭터)부터 다시 시작할까요? 다른 슬롯 캐릭터는 그대로 유지됩니다.`));
    box.appendChild(el('p', 'newgame-note', '※ 공유 링크에서 새 게임을 해도 원래 주인의 저장 데이터는 바뀌지 않아요.'));
    const row = el('div', 'detail-actions newgame-actions');
    const cancel = el('button', 'btn ghost', '취소');
    cancel.type = 'button'; cancel.id = 'btnNewGameCancel';
    cancel.addEventListener('click', () => { closeModal(); });
    const ok = el('button', 'btn danger', '새 게임 시작');
    ok.type = 'button'; ok.id = 'btnNewGameOk';
    ok.addEventListener('click', () => { resetToTitleForNewGame(); });
    row.appendChild(cancel); row.appendChild(ok);
    box.appendChild(row);
    body.appendChild(box);
  });
}

/* ---------- 오프라인 사냥 정산 모달 ---------- */
let offlineResult = null;
function uiShowOfflineSettle(res) {
  offlineResult = res;
  // 활성 슬롯 정산이 없어도 동시 육성 중이던 다른 슬롯의 정산이 있으면 모달을 보여준다
  if (!res && !(typeof SLOT_OFFLINE_RESULTS !== 'undefined' && SLOT_OFFLINE_RESULTS.length)) return;
  showModal('오프라인 사냥 정산', buildOfflineSettleBody);
  // AudioContext 초기화·효과음은 모달을 띄운 뒤로 미뤄 모달 표시를 막지 않는다
  setTimeout(() => { try { audioInit(); sfx('levelup'); vib([15, 30, 40]); } catch (e) { } }, 0);
}
function buildSlotOfflineSection(body) {
  const list = (typeof SLOT_OFFLINE_RESULTS !== 'undefined') ? SLOT_OFFLINE_RESULTS : [];
  if (!list.length) return;
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sec = el('div', 'offline-box slot-offline-box');
  sec.id = 'slotOfflineSettle';
  const head = el('div', 'offline-head');
  head.appendChild(el('b', null, `다른 슬롯 동시 육성 정산 (${list.length}명)`));
  head.appendChild(el('div', 'offline-note', '앱이 닫혀 있던 동안 동시 육성 ON이던 슬롯들이 각각 자동으로 사냥을 이어갔습니다.'));
  sec.appendChild(head);
  const wrap = el('div', 'slot-offline-list');
  for (const r of list) {
    const row = el('div', 'slot-offline-row');
    row.dataset.slot = String(r.slot);
    const t = el('div', 'slot-offline-title');
    t.appendChild(el('b', null, `슬롯 ${r.slot} 「${r.nick}」`));
    t.appendChild(el('span', null, ` ${r.clsName} Lv.${r.lvFrom}${r.lvTo > r.lvFrom ? ` → Lv.${r.lvTo}` : ` (Lv.${r.lvTo})`}`));
    row.appendChild(t);
    row.appendChild(el('div', 'slot-offline-line', `「${r.zoneName}」 ${r.durationText} · ${fmt(r.kills)}마리 처치`));
    row.appendChild(el('div', 'slot-offline-line', `+${fmt(r.exp)} 경험치 · +${fmt(r.gold)}G` + (r.keptEquip ? ` · 장비 ${fmt(r.keptEquip)}개 보관` : '') + (r.soldCount ? ` · 자동 판매 ${fmt(r.soldCount)}개 (+${fmt(r.soldGold)}G)` : '')));
    if (r.lvTo > r.lvFrom) row.appendChild(el('div', 'slot-offline-line', `레벨 업! 스탯 포인트 +${fmt(r.statPoints)}`));
    if (r.notable && r.notable.length) {
      const nl = el('div', 'offline-notable');
      for (const it of r.notable.slice(0, 5)) { const line = el('div', 'offline-item', `[${RARITY[it.rar].name}] ${it.name}`); line.style.color = it.color; nl.appendChild(line); }
      row.appendChild(nl);
    }
    wrap.appendChild(row);
  }
  sec.appendChild(wrap);
  body.appendChild(sec);
}
function buildOfflineSettleBody(body) {
  const r = offlineResult;
  if (!r) {
    const only = el('div', 'offline-box');
    only.appendChild(el('div', 'offline-head', '메인 슬롯은 오프라인 자동 사냥 상태가 아니었고, 다른 동시 육성 슬롯의 정산만 도착했습니다.'));
    body.appendChild(only);
    buildSlotOfflineSection(body);
    const row0 = el('div', 'detail-actions offline-actions');
    const ok0 = el('button', 'btn gold', '확인 · 받기'); ok0.id = 'btnOfflineOk'; ok0.type = 'button';
    ok0.addEventListener('click', () => { offlineResult = null; if (typeof SLOT_OFFLINE_RESULTS !== 'undefined') SLOT_OFFLINE_RESULTS.length = 0; closeModal(); if (typeof sfx === 'function') sfx('coin'); });
    row0.appendChild(ok0); body.appendChild(row0);
    return;
  }
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const box = el('div', 'offline-box');
  box.id = 'offlineSettle';
  const head = el('div', 'offline-head');
  head.appendChild(el('b', null, `「${r.zoneName}」에서 ${r.durationText} 동안 자동 사냥`));
  head.appendChild(el('div', 'offline-note', r.capped
    ? `앱이 닫혀 있던 시간을 기준으로 자동 정산되었습니다. (최대 24시간 상한 적용 · 실제 경과 ${offlineFormatDuration(r.rawElapsedSec)})`
    : '앱이 닫혀 있던 시간을 기준으로 자동 정산되었습니다.'));
  box.appendChild(head);
  const grid = el('div', 'offline-grid');
  const cell = (k, v, cls) => { const c = el('div', 'offline-cell' + (cls ? ' ' + cls : '')); c.appendChild(el('span', 'offline-k', k)); c.appendChild(el('b', 'offline-v', v)); return c; };
  const lvUp = r.lvTo > r.lvFrom;
  grid.appendChild(cell('경과 시간', r.durationText));
  grid.appendChild(cell('추정 처치 수', `${fmt(r.kills)}마리`));
  grid.appendChild(cell('획득 경험치', `+${fmt(r.exp)}${lvUp ? ` · Lv.${r.lvFrom} → Lv.${r.lvTo}!` : ''}`, lvUp ? '' : 'wide'));
  if (lvUp) grid.appendChild(cell('스탯 포인트', `+${fmt(r.statPoints)}`));
  grid.appendChild(cell(r.autoSellGold > 0 ? '획득 골드 (사냥 + 장비 자동 판매)' : '획득 골드', `+${fmt(r.gold)}G`, 'wide'));
  box.appendChild(grid);
  const potNames = { red: '빨간 물약', orange: '주황 물약', blue: '파란 물약', haste: '가속 물약', meat: '고기', move_haste: '이동 가속 물약', atk_haste: '공격 가속 물약' };
  const scNames = { weapon: '무기 강화 주문서', armor: '방어구 강화 주문서', teleport: '순간이동 주문서', return: '귀환 주문서', transform: '변신 주문서' };
  const potParts = Object.keys(potNames).filter(k => (r.potions[k] || 0) > 0).map(k => `${potNames[k]} ${fmt(r.potions[k])}`);
  const scParts = Object.keys(scNames).filter(k => (r.scrolls[k] || 0) > 0).map(k => `${scNames[k]} ${fmt(r.scrolls[k])}`);
  const sub = el('div', 'offline-sub');
  sub.appendChild(el('div', 'offline-sec', '물약 · 주문서'));
  sub.appendChild(el('div', 'offline-line', potParts.length ? '물약 — ' + potParts.join(' · ') : '획득한 물약 없음'));
  sub.appendChild(el('div', 'offline-line', scParts.length ? '주문서 — ' + scParts.join(' · ') : '획득한 주문서 없음'));
  box.appendChild(sub);
  const eqSec = el('div', 'offline-sub');
  eqSec.appendChild(el('div', 'offline-sec', `장비 ${fmt(r.totalEquip)}개 획득`));
  if (!r.totalEquip) eqSec.appendChild(el('div', 'offline-line', '획득한 장비 없음'));
  else {
    const chips = el('div', 'offline-chips');
    for (const rk of RARITY_ORDER) {
      const n = r.equipCounts[rk] || 0; if (!n) continue;
      const c = el('span', 'offline-chip', `${RARITY[rk].name} ${fmt(n)}`);
      c.style.color = RARITY[rk].color; c.style.borderColor = RARITY[rk].color;
      chips.appendChild(c);
    }
    eqSec.appendChild(chips);
    const keptN = r.keptEquip || 0;
    const keepNames = ['mythic', 'legendary', 'epic'].filter(k => r.keptCounts && r.keptCounts[k] > 0).map(k => `${RARITY[k].name} ${fmt(r.keptCounts[k])}`);
    eqSec.appendChild(el('div', 'offline-line offline-keep', keptN > 0
      ? `가방 보관: 상위 ${fmt(keptN)}개 (${keepNames.join(' · ')})`
      : '가방 보관: 없음'));
    if (r.autoSellLowCount > 0) {
      const l = el('div', 'offline-line offline-autosell', `저등급 장비 ${fmt(r.autoSellLowCount)}개 자동 판매 (+${fmt(r.autoSellLowGold)}G)`);
      l.style.color = '#ffd166';
      eqSec.appendChild(l);
    }
    if (r.autoSellHighCount > 0) {
      const l = el('div', 'offline-line offline-autosell', `보관 한도(최대 ${fmt(r.keepMax || 100)}개) 초과 장비 ${fmt(r.autoSellHighCount)}개 자동 판매 (+${fmt(r.autoSellHighGold)}G)`);
      l.style.color = '#ffd166';
      eqSec.appendChild(l);
    }
    if (r.autoSellTierCount > 0) {
      const modeName = (r.autoSellTierMode && typeof autoSellModeLabel === 'function') ? autoSellModeLabel(r.autoSellTierMode) : '신화 이하';
      const l = el('div', 'offline-line offline-autosell', `자동 팔기(${modeName}) 장비 ${fmt(r.autoSellTierCount)}개 판매 (+${fmt(r.autoSellTierGold)}G)`);
      l.style.color = '#ffd166';
      eqSec.appendChild(l);
    }
    if (r.autoSellCount > 0) eqSec.appendChild(el('div', 'offline-line', `장비 자동 판매 합계 ${fmt(r.autoSellCount)}개 · +${fmt(r.autoSellGold)}G`));
  }
  if (r.notable && r.notable.length) {
    const order = { mythic: 0, legendary: 1, epic: 2 };
    const sorted = r.notable.slice().sort((a, b) => order[a.rar] - order[b.rar]);
    const show = sorted.slice(0, 12);
    const list = el('div', 'offline-notable');
    for (const it of show) { const line = el('div', 'offline-item', `[${RARITY[it.rar].name}] ${it.name}`); line.style.color = it.color; list.appendChild(line); }
    if (sorted.length > show.length) list.appendChild(el('div', 'offline-line', `외 ${fmt(sorted.length - show.length)}개`));
    eqSec.appendChild(list);
  }
  box.appendChild(eqSec);
  box.appendChild(el('div', 'offline-foot', (r.keptEquip > 0) ? '확인을 누르면 정산한 장비를 가방에 넣고 자동 사냥을 이어서 시작합니다.' : '확인을 누르면 자동 사냥을 이어서 시작합니다.'));
  const row = el('div', 'detail-actions offline-actions');
  const ok = el('button', 'btn gold', '확인 · 받기');
  ok.id = 'btnOfflineOk'; ok.type = 'button';
  ok.addEventListener('click', () => { offlineResult = null; if (typeof SLOT_OFFLINE_RESULTS !== 'undefined') SLOT_OFFLINE_RESULTS.length = 0; closeModal(); if (typeof sfx === 'function') sfx('coin'); });
  row.appendChild(ok);
  box.appendChild(row);
  body.appendChild(box);
  buildSlotOfflineSection(body);
}

/* ---------- 마법인형 (골드 소환 · 동행) ---------- */
let dollLastDraw = null;
function openDolls() {
  audioInit(); sfx('ui');
  showModal('마법인형', buildDollsBody);
}
function buildDollsBody(body) {
  const ds = (typeof ensureDollState === 'function') ? ensureDollState() : (S.dolls || { owned: {}, active: null });
  const top = el('div', 'shop-gold');
  top.appendChild(el('i', 'coin')); top.appendChild(el('span', null, `보유 골드 ${fmtComma(S.gold)}`));
  body.appendChild(top);

  const box = el('div', 'bulk-box');
  box.appendChild(el('div', 'bulk-info', '마법인형 소환 (게임 골드 전용) — 현금·유료 결제 없음'));
  box.appendChild(el('div', 'bulk-info', '인형은 한 마리만 소환(동행)할 수 있고, 동행 중인 인형의 옵션이 전투·경험치·골드 획득과 오프라인 자동 사냥 정산에 적용됩니다.'));
  if (dollLastDraw && dollLastDraw.length) {
    const resBox = el('div', 'doll-draw-result');
    resBox.id = 'dollDrawResult';
    for (const d of dollLastDraw) {
      const row = el('div', 'doll-result-row');
      const nm = el('b', 'doll-name ' + rarityClass(d.rar), d.name); nm.style.color = RARITY[d.rar].color; row.appendChild(nm);
      row.appendChild(el('span', 'doll-rar', ` · ${RARITY[d.rar].name} · ${dollLine(d)}`));
      resBox.appendChild(row);
    }
    box.appendChild(resBox);
  }
  const acts = el('div', 'bulk-actions');
  const b1 = el('button', 'btn gold', `1회 소환 (${fmtComma(DOLL_COST)}G)`);
  b1.id = 'btnDollDraw1'; b1.type = 'button'; b1.disabled = S.gold < DOLL_COST;
  b1.addEventListener('click', () => {
    const r = drawDolls(1);
    if (r.ok) { dollLastDraw = r.results; refreshModal(); requestAnimationFrame(() => { try { const e2 = $('dollDrawResult'); if (e2) e2.scrollIntoView({ block: 'nearest' }); } catch (e) { } }); }
  });
  const b10 = el('button', 'btn gold', `10회 소환 (${fmtComma(DOLL_COST10)}G)`);
  b10.id = 'btnDollDraw10'; b10.type = 'button'; b10.disabled = S.gold < DOLL_COST10;
  b10.addEventListener('click', () => { const r = drawDolls(10); if (r.ok) { dollLastDraw = r.results; refreshModal(); } });
  acts.appendChild(b1); acts.appendChild(b10);
  box.appendChild(acts);
  body.appendChild(box);

  // 확률표
  body.appendChild(el('div', 'sec-title', '등급별 확률표'));
  const ptbl = el('table', 'enh-table doll-rates');
  for (const r of RARITY_ORDER.slice().reverse()) {
    const tr = el('tr');
    const td1 = el('td'); const b = el('b', null, RARITY[r].name); b.style.color = RARITY[r].color; td1.appendChild(b); tr.appendChild(td1);
    const pool = DOLLS.filter(d => d.rar === r);
    const pct = Math.round(DOLL_RATES[r] * 10000) / 100;
    const each = Math.round((DOLL_RATES[r] / pool.length) * 1000000) / 10000;
    tr.appendChild(el('td', null, `${pct}% · ${pool.length}종 각 ${each}%`));
    ptbl.appendChild(tr);
  }
  body.appendChild(ptbl);
  body.appendChild(el('div', 'help-text', '1회 소환은 등급 확률에 따라 한 마리, 10회 소환은 독립적으로 10마리를 뽑습니다(10회 가격 할인 적용). 같은 인형은 중복 보유할 수 있으며, 일부 등급 안의 인형들은 같은 확률로 등장합니다.'));

  // 동행 중
  const act = activeDoll();
  body.appendChild(el('div', 'sec-title', '동행 중인 인형'));
  const abox = el('div', 'bulk-box');
  if (act) {
    const nm = el('b', 'doll-name ' + rarityClass(act.rar), act.name); nm.style.color = RARITY[act.rar].color;
    abox.appendChild(nm);
    abox.appendChild(el('div', 'opt-line', dollLine(act)));
    const ub = el('button', 'btn small', '동행 해제'); ub.type = 'button';
    ub.addEventListener('click', () => { unequipDoll(); refreshModal(); });
    abox.appendChild(ub);
  } else abox.appendChild(el('div', 'bulk-info', '아직 동행 중인 마법인형이 없습니다. 아래 보유 목록에서 「동행」을 눌러 소환하세요.'));
  body.appendChild(abox);

  // 보유 목록
  body.appendChild(el('div', 'sec-title', '보유 인형'));
  const ownedIds = RARITY_ORDER.slice().reverse().flatMap(r => DOLLS.filter(d => d.rar === r && ds.owned[d.id] > 0).map(d => d.id));
  if (!ownedIds.length) body.appendChild(el('div', 'muted', '보유한 마법인형이 없습니다. 골드로 소환해 보세요.'));
  const list = el('div', 'doll-list');
  for (const id of ownedIds) {
    const d = DOLL_MAP[id]; const cnt = ds.owned[id];
    const row = el('div', 'doll-row');
    const meta = el('div', 'doll-meta');
    const nm = el('b', 'doll-name ' + rarityClass(d.rar), d.name); nm.style.color = RARITY[d.rar].color;
    meta.appendChild(nm);
    meta.appendChild(el('span', 'doll-rar', `${RARITY[d.rar].name} · 보유 ×${fmtComma(cnt)}`));
    meta.appendChild(el('div', 'opt-line', dollLine(d)));
    row.appendChild(meta);
    const btns = el('div', 'doll-btns');
    if (ds.active === id) { const on = el('button', 'btn small gold', '동행 중'); on.disabled = true; btns.appendChild(on); }
    else { const eq = el('button', 'btn small gold', '동행'); eq.type = 'button'; eq.dataset.dollEquip = id; eq.addEventListener('click', () => { equipDoll(id); refreshModal(); }); btns.appendChild(eq); }
    if (cnt > 1) {
      const ex = el('button', 'btn small', `여분 ${cnt - 1}개 분해 (+${fmtComma((DOLL_SELL[d.rar] || 0) * (cnt - 1))}G)`);
      ex.type = 'button'; ex.dataset.dollDismantle = id;
      ex.addEventListener('click', () => { dismantleDollExtras(id); refreshModal(); });
      btns.appendChild(ex);
    }
    row.appendChild(btns);
    list.appendChild(row);
  }
  body.appendChild(list);
}

/* ---------- 초기화 ---------- */
function uiBoot() {
  try { if (typeof initSlots === 'function') initSlots(); } catch (e) { }
  $('modalClose').addEventListener('click', closeModal);
  $('modalBackdrop').addEventListener('click', () => { if (uiNowMs() - modalOpenedAt < 300) return; closeModal(); });
  $('btnRevive').addEventListener('click', () => { sfx('ui'); reviveInTown(); });
  $('btnBag').addEventListener('click', () => openBag());
  $('btnStats').addEventListener('click', () => openStats());
  const dollBtn = $('btnDoll'); if (dollBtn) dollBtn.addEventListener('click', () => openDolls());
  const autoBtn = $('btnAuto');
  if (autoBtn) autoBtn.addEventListener('click', () => { audioInit(); toggleAuto(); });
  const autoSellBtn = $('btnAutoSell'); if (autoSellBtn) autoSellBtn.addEventListener('click', () => openAutoSellModal());
  const cp = $('charPanel');
  if (cp) {
    const openRename = () => { if (typeof openRenameModal === 'function') openRenameModal(); };
    cp.addEventListener('click', openRename);
    cp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') { ev.preventDefault(); ev.stopPropagation(); openRename(); }
    });
  }
  $('btnSound').addEventListener('click', () => { audioInit(); sfxSetOn(!S.sound); updateSoundBtn(); if (S.sound) sfx('ui'); });
  const pwrBtn = $('btnPower'); if (pwrBtn) pwrBtn.addEventListener('click', () => { audioInit(); sfx('ui'); setPowerSave(!powerSaveOn()); });
  const openNewGame = () => { audioInit(); sfx('ui'); openNewGameConfirm(); };
  const ngHud = $('btnNewGame'); if (ngHud) ngHud.addEventListener('click', openNewGame);
  const ngTitle = $('btnNewGameTitle'); if (ngTitle) ngTitle.addEventListener('click', openNewGame);
  const ngDeath = $('btnNewGameDeath'); if (ngDeath) ngDeath.addEventListener('click', openNewGame);
  const regBtn = $('btnRegion'); if (regBtn) regBtn.addEventListener('click', openRegionModal);
  const mmWrap = $('minimapWrap');
  if (mmWrap) {
    mmWrap.style.cursor = 'pointer';
    mmWrap.setAttribute('role', 'button'); mmWrap.setAttribute('tabindex', '0'); mmWrap.setAttribute('aria-label', '지역 이동');
    mmWrap.setAttribute('title', '지역 이동');
    mmWrap.addEventListener('click', openRegionModal);
    mmWrap.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') { ev.preventDefault(); openRegionModal(); } });
  }
  $('interactBtn').addEventListener('click', () => { if (currentInteract) triggerInteract(currentInteract); });
  if (typeof onlineBoot === 'function') onlineBoot();

  resizeCanvas();
  setupInput();
  if (typeof ResizeObserver !== 'undefined') {
    const hud = $('classicHud');
    if (hud) { try { new ResizeObserver(() => updateHudHeight()).observe(hud); } catch (e) { } }
  }
  updateHudHeight();
  window.addEventListener('resize', () => { updateHudHeight(); });

  const hasSave = loadAll();
  if (hasSave) {
    // 자동 팔기 ON이면 앱을 열 때 이미 쌓여 있는 기준 등급 이하 미장착 장비를 정리한다.
    try { if (typeof autoSellEnabled === 'function' && autoSellEnabled()) autoSellSweep('boot'); } catch (e) { }
    // 오프라인 자동 사냥 정산용 마지막 상태는 시작 직전에 읽어 둔다 (loadZone의 saveAll이 덮어쓰기 전)
    const offlinePend = (typeof offlineReadPending === 'function') ? offlineReadPending() : null;
    const willSettle = !!(offlinePend && offlinePend.autoOn && offlinePend.zoneId && offlinePend.zoneId !== 'town'
      && ZONES[offlinePend.zoneId] && !ZONES[offlinePend.zoneId].safe);
    // 첫 프레임을 그리기 전까지 loadZone의 saveAll이 offline_zone/offline_ts를 덮어쓰지 않도록 잠근다
    if (willSettle) offlinePendingGuard = true;
    // 이어하기: 저장된 지역에서 시작
    enterGameScreen();
    // 30초 이상 자동 사냥 상태로 닫혀 있었으면 오프라인 정산 + AUTO ON 복원
    // → 첫 프레임(rAF)을 먼저 그린 뒤 실행해 '게임 시작' 화면이 바로 뜨도록 한다
    requestAnimationFrame(() => {
      setTimeout(() => {
        let ores = null;
        try {
          if (typeof slotBootCatchup === 'function') { try { slotBootCatchup(); } catch (e) { } }
          if (typeof offlineOnBoot === 'function') ores = offlineOnBoot(offlinePend);
          else offlinePendingGuard = false;
          if (!ores && typeof slotShowPendingOffline === 'function') slotShowPendingOffline();
        } catch (e) { offlinePendingGuard = false; }
        try { if (typeof uiBindSlotControls === 'function') uiBindSlotControls(); } catch (e) { }
      }, 0);
    });
  } else {
    initTitleScreen();
    try { if (typeof uiBindSlotControls === 'function') uiBindSlotControls(); } catch (e) { }
  }
  startLoop();
}
document.addEventListener('DOMContentLoaded', () => { try { uiBoot(); } catch (e) { /* 오류가 나도 화면은 유지 */ } });
