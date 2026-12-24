# -*- coding: utf-8 -*-
"""검은 성터 연대기 — 독립 실행형 웹 서버 (페이지 제공 + 온라인 채팅 / 공동 레이드 / 랭킹 / 접속자 presence)"""
import os
import re
import time
import sqlite3
import hashlib
from flask import Flask, jsonify, request, send_from_directory, abort

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ZONES = {"town", "meadow", "dungeon1", "dungeon2", "wasteland", "frostfield", "lavacave", "abyss", "bossarena"}
TRANSFORMS = {"skeleton", "orc", "darkarcher", "darkknight", "darkmage", "flameknight", "ruinlord"}
CLASSES = {"knight", "elf", "mage", "darkelf", "lord", "dragoon"}
MAX_HIT = 4000  # 1회 타격 상한 (비정상 과다 딜 방지 · Lv.300 확장 반영)
MAX_LEVEL = 300

RAID_BOSSES = [
    ("성터의 군주", 54000),
    ("타락한 성기사", 63000),
    ("심연의 대주교", 72000),
    ("검은 용의 그림자", 84000),
]


def data_dir():
    d = os.environ.get("DATA_DIR") or os.path.join(BASE_DIR, "data")
    try:
        os.makedirs(d, exist_ok=True)
    except OSError:
        pass
    return d


def get_db():
    conn = sqlite3.connect(os.path.join(data_dir(), "dark_ruin.db"), timeout=6.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL")
    except sqlite3.Error:
        pass
    return conn


def uid():
    """일반 브라우저는 X-Player-Id(브라우저가 만든 UUID), 피클 등은 X-User 헤더로 구분한다."""
    pid = (request.headers.get("X-Player-Id") or "").strip()
    if pid:
        pid = re.sub(r"[^A-Za-z0-9_.:-]", "", pid)[:60]
        if pid:
            return ("player:" + pid)[:64]
    xuser = (request.headers.get("X-User") or "").strip()
    if xuser:
        return ("user:" + xuser)[:64]
    # 헤더가 전혀 없는 아주 오래된 클라이언트: IP+User-Agent 기반 임시 식별
    raw = (request.headers.get("User-Agent", "") + "|" + (request.remote_addr or ""))
    return "anon:" + hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]


def poly_key_out(v):
    if v is None:
        return ""
    if isinstance(v, int):
        return "darkknight" if v else ""
    s = str(v).strip()
    if s in TRANSFORMS:
        return s
    if s in ("1", "True", "true"):
        return "darkknight"
    return ""


def has_batchim(word):
    ch = word[-1] if word else ""
    if not ch or not ("가" <= ch <= "힣"):
        return False
    return (ord(ch) - 0xAC00) % 28 > 0


def clean(s, maxlen):
    if s is None:
        return ""
    s = str(s)
    s = re.sub(r"[\x00-\x1f\x7f]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s[:maxlen]


def to_int(v, lo, hi, default=0):
    try:
        n = int(round(float(v)))
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, n))


def to_float(v, lo, hi, default=0.0):
    try:
        n = float(v)
    except (TypeError, ValueError):
        return default
    if n != n:  # NaN
        return default
    return max(lo, min(hi, n))


def ensure_schema(conn):
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS chat (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id TEXT,
          nick TEXT,
          text TEXT,
          kind TEXT DEFAULT 'user',
          ts REAL
        );
        CREATE TABLE IF NOT EXISTS raid (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          season INTEGER,
          name TEXT,
          max_hp INTEGER,
          hp INTEGER,
          started_at REAL,
          killed_at REAL,
          killer TEXT
        );
        CREATE TABLE IF NOT EXISTS raid_hits (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          raid_id INTEGER,
          user_id TEXT,
          nick TEXT,
          cls TEXT,
          lv INTEGER,
          dmg INTEGER,
          ts REAL
        );
        CREATE TABLE IF NOT EXISTS profiles (
          user_id TEXT PRIMARY KEY,
          nick TEXT,
          cls TEXT,
          lv INTEGER,
          enchant INTEGER,
          boss_kills INTEGER,
          align INTEGER,
          updated_at REAL
        );
        CREATE TABLE IF NOT EXISTS presence (
          user_id TEXT PRIMARY KEY,
          nick TEXT,
          cls TEXT,
          zone TEXT,
          x REAL,
          y REAL,
          lv INTEGER,
          align INTEGER,
          enchant INTEGER,
          poly TEXT,
          hp_pct INTEGER,
          updated_at REAL
        );
        CREATE INDEX IF NOT EXISTS idx_chat_id ON chat(id);
        CREATE INDEX IF NOT EXISTS idx_hits_raid ON raid_hits(raid_id);
        CREATE INDEX IF NOT EXISTS idx_presence_zone ON presence(zone, updated_at);
        """
    )
    row = conn.execute("SELECT id FROM raid ORDER BY id DESC LIMIT 1").fetchone()
    if row is None:
        name, hp = RAID_BOSSES[0]
        conn.execute(
            "INSERT INTO raid(season, name, max_hp, hp, started_at) VALUES(1, ?, ?, ?, ?)",
            (name, hp, hp, time.time()),
        )
    conn.commit()


def current_raid(conn):
    return conn.execute("SELECT * FROM raid ORDER BY id DESC LIMIT 1").fetchone()


def raid_summary(conn, raid, my_uid):
    if raid is None:
        return None
    rows = conn.execute(
        """SELECT user_id, nick, cls, MAX(lv) AS lv, SUM(dmg) AS dmg, MAX(ts) AS ts
           FROM raid_hits WHERE raid_id=? GROUP BY user_id ORDER BY dmg DESC LIMIT 8""",
        (raid["id"],),
    ).fetchall()
    contributors = [
        {"nick": r["nick"] or "모험가", "cls": r["cls"] or "knight", "lv": r["lv"] or 1, "dmg": int(r["dmg"] or 0)}
        for r in rows
    ]
    mine = conn.execute(
        "SELECT COALESCE(SUM(dmg),0) AS d FROM raid_hits WHERE raid_id=? AND user_id=?",
        (raid["id"], my_uid),
    ).fetchone()
    return {
        "id": raid["id"],
        "season": raid["season"],
        "name": raid["name"],
        "hp": int(raid["hp"]),
        "max_hp": int(raid["max_hp"]),
        "alive": raid["killed_at"] is None,
        "killer": raid["killer"] or "",
        "contributors": contributors,
        "my_dmg": int(mine["d"] or 0) if mine else 0,
    }


def add_system_chat(conn, nick, text):
    conn.execute(
        "INSERT INTO chat(user_id, nick, text, kind, ts) VALUES(?,?,?,?,?)",
        ("system", nick, text[:200], "system", time.time()),
    )


# ---------------------------------------------------------------- load (고정값만!)
@app.get("/api/load")
def api_load():
    # 절대 시간/채팅/HP 같은 변동값을 넣지 않는다 (새로고침 팝업 반복 방지)
    return jsonify(ok=True, mode="classic_rpg_v1", title="검은 성터 연대기")


# ---------------------------------------------------------------- 마을 채팅
@app.get("/api/chat")
def chat_get():
    since = request.args.get("since")
    try:
        since = int(since) if since is not None and since != "" else 0
    except ValueError:
        since = 0
    conn = get_db()
    try:
        ensure_schema(conn)
        if since > 0:
            rows = conn.execute(
                "SELECT id, nick, text, kind, ts FROM chat WHERE id > ? ORDER BY id ASC LIMIT 120",
                (since,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, nick, text, kind, ts FROM chat ORDER BY id DESC LIMIT 50"
            ).fetchall()[::-1]
        latest = conn.execute("SELECT COALESCE(MAX(id),0) AS m FROM chat").fetchone()["m"]
        msgs = [
            {
                "id": int(r["id"]),
                "nick": r["nick"] or "",
                "text": r["text"] or "",
                "kind": r["kind"] or "user",
                "ts": int(r["ts"] or 0),
            }
            for r in rows
        ]
        return jsonify(ok=True, messages=msgs, latest=int(latest))
    finally:
        conn.close()


@app.post("/api/chat")
def chat_post():
    data = request.get_json(silent=True) or {}
    u = uid()
    nick = clean(data.get("nick"), 16) or "모험가"
    text = clean(data.get("text"), 400)
    if not text:
        return jsonify(ok=False, error="빈 메시지는 보낼 수 없습니다."), 400
    if len(text) > 120:
        return jsonify(ok=False, error="메시지는 120자까지 보낼 수 있습니다."), 400
    conn = get_db()
    try:
        ensure_schema(conn)
        now = time.time()
        last = conn.execute(
            "SELECT ts FROM chat WHERE user_id=? AND kind='user' ORDER BY id DESC LIMIT 1", (u,)
        ).fetchone()
        if last is not None and now - float(last["ts"] or 0) < 1.8:
            return jsonify(ok=False, error="너무 빠릅니다. 잠시 후 다시 보내세요."), 429
        cnt = conn.execute(
            "SELECT COUNT(*) AS c FROM chat WHERE user_id=? AND kind='user' AND ts > ?", (u, now - 60)
        ).fetchone()["c"]
        if cnt >= 20:
            return jsonify(ok=False, error="잠시 쉬어 가세요. 1분에 20개까지 보낼 수 있습니다."), 429
        cur = conn.execute(
            "INSERT INTO chat(user_id, nick, text, kind, ts) VALUES(?,?,?,?,?)",
            (u, nick, text, "user", now),
        )
        conn.commit()
        return jsonify(ok=True, id=int(cur.lastrowid))
    finally:
        conn.close()


@app.post("/api/system")
def system_post():
    """강화 성공/실패(+6 이상), 레벨업, 보스 처치 같은 시스템 알림을 채팅 로그에 기록."""
    data = request.get_json(silent=True) or {}
    u = uid()
    nick = clean(data.get("nick"), 16) or "모험가"
    t = data.get("type")
    text = None
    if t == "levelup":
        lv = to_int(data.get("lv"), 2, MAX_LEVEL, 2)
        text = "%s님이 Lv.%d에 도달했습니다! 축하합니다!" % (nick, lv)
    elif t == "enh_success":
        enh = to_int(data.get("enh"), 6, 9, 6)
        item = clean(data.get("item"), 28) or "장비"
        text = "%s님이 %s +%d 강화에 성공했습니다!" % (nick, item, enh)
        if enh >= 7:
            text += " 푸른 빛이 감돕니다!"
    elif t == "enh_fail":
        enh = to_int(data.get("enh"), 6, 9, 6)
        item = clean(data.get("item"), 28) or "장비"
        text = "%s님의 %s이(가) +%d 강화에 실패하여 증발했습니다…" % (nick, item, enh)
    elif t == "boss_kill":
        boss = clean(data.get("boss"), 28) or "성터의 군주"
        if boss == "성터의 군주":
            text = "%s님이 성터의 군주를 처치했습니다!" % nick
        else:
            text = "%s님이 %s%s 처치했습니다!" % (nick, boss, "을" if has_batchim(boss) else "를")
    elif t == "rare_drop":
        rar = str(data.get("rar") or "")
        item = clean(data.get("item"), 28) or "장비"
        rlabel = {"epic": "영웅", "legendary": "전설", "mythic": "신화"}.get(rar)
        if not rlabel:
            return jsonify(ok=False, error="알 수 없는 등급"), 400
        if rar == "mythic":
            text = "%s님이 [신화] %s 획득! 전설을 뛰어넘은 대박이 터졌습니다!" % (nick, item)
        elif rar == "legendary":
            text = "%s님이 [전설] %s 획득! 강력한 전설 장비가 나왔습니다!" % (nick, item)
        else:
            text = "%s님이 [영웅] %s 획득!" % (nick, item)
    else:
        return jsonify(ok=False, error="알 수 없는 이벤트"), 400
    conn = get_db()
    try:
        ensure_schema(conn)
        now = time.time()
        last = conn.execute(
            "SELECT ts FROM chat WHERE user_id=? AND kind='system' ORDER BY id DESC LIMIT 1", (u,)
        ).fetchone()
        if last is not None and now - float(last["ts"] or 0) < 1.2:
            return jsonify(ok=True, skipped=True)
        add_system_chat(conn, nick, text)
        conn.commit()
        return jsonify(ok=True)
    finally:
        conn.close()


# ---------------------------------------------------------------- 공동 레이드 보스
@app.get("/api/raid")
def raid_get():
    u = uid()
    conn = get_db()
    try:
        ensure_schema(conn)
        raid = current_raid(conn)
        kills = conn.execute(
            "SELECT season, name, killer, killed_at FROM raid WHERE killed_at IS NOT NULL ORDER BY id DESC LIMIT 5"
        ).fetchall()
        return jsonify(
            ok=True,
            raid=raid_summary(conn, raid, u),
            recent_kills=[
                {"season": k["season"], "name": k["name"], "killer": k["killer"] or "모험가", "ts": int(k["killed_at"] or 0)}
                for k in kills
            ],
        )
    finally:
        conn.close()


@app.post("/api/raid/hit")
def raid_hit():
    data = request.get_json(silent=True) or {}
    u = uid()
    nick = clean(data.get("nick"), 16) or "모험가"
    cls = data.get("cls") if data.get("cls") in CLASSES else "knight"
    lv = to_int(data.get("lv"), 1, MAX_LEVEL, 1)
    try:
        raw_dmg = float(data.get("dmg"))
    except (TypeError, ValueError):
        return jsonify(ok=False, error="데미지 값이 올바르지 않습니다."), 400
    if raw_dmg != raw_dmg or raw_dmg <= 0:
        return jsonify(ok=False, error="데미지 값이 올바르지 않습니다."), 400
    dmg = max(1, min(MAX_HIT, int(round(raw_dmg))))
    conn = get_db()
    try:
        ensure_schema(conn)
        conn.isolation_level = None
        conn.execute("BEGIN IMMEDIATE")
        try:
            now = time.time()
            raid = current_raid(conn)
            if raid is None or raid["killed_at"] is not None:
                conn.execute("ROLLBACK")
                return jsonify(ok=False, error="진행 중인 레이드가 없습니다."), 409
            new_hp = max(0, int(raid["hp"]) - dmg)
            killed = False
            dead_info = None
            conn.execute(
                "INSERT INTO raid_hits(raid_id, user_id, nick, cls, lv, dmg, ts) VALUES(?,?,?,?,?,?,?)",
                (raid["id"], u, nick, cls, lv, dmg, now),
            )
            if new_hp <= 0:
                killed = True
                conn.execute(
                    "UPDATE raid SET hp=0, killed_at=?, killer=? WHERE id=?",
                    (now, nick, raid["id"]),
                )
                dead_info = {
                    "id": raid["id"],
                    "season": raid["season"],
                    "name": raid["name"],
                    "killer": nick,
                    "reward": True,
                    "reward_gold": 600 + int(raid["season"]) * 300,
                }
                add_system_chat(
                    conn,
                    nick,
                    "%s님이 %s(을)를 쓰러뜨렸습니다! (시즌 %d)" % (nick, raid["name"], raid["season"]),
                )
                ns = int(raid["season"]) + 1
                bname, bhp = RAID_BOSSES[(ns - 1) % len(RAID_BOSSES)]
                bhp = bhp + max(0, ns - len(RAID_BOSSES)) * 12000
                conn.execute(
                    "INSERT INTO raid(season, name, max_hp, hp, started_at) VALUES(?,?,?,?,?)",
                    (ns, bname, bhp, bhp, now),
                )
            else:
                conn.execute("UPDATE raid SET hp=? WHERE id=?", (new_hp, raid["id"]))
            conn.execute("COMMIT")
        except Exception:
            try:
                conn.execute("ROLLBACK")
            except sqlite3.Error:
                pass
            raise
        new_raid = current_raid(conn)
        return jsonify(
            ok=True,
            applied=dmg,
            capped=dmg < int(round(raw_dmg)),
            killed=killed,
            dead_raid=dead_info,
            raid=raid_summary(conn, new_raid, u),
        )
    finally:
        conn.close()


# ---------------------------------------------------------------- 랭킹 / 프로필
@app.post("/api/profile")
def profile_post():
    data = request.get_json(silent=True) or {}
    u = uid()
    nick = clean(data.get("nick"), 16) or "모험가"
    cls = data.get("cls") if data.get("cls") in CLASSES else "knight"
    lv = to_int(data.get("lv"), 1, MAX_LEVEL, 1)
    enchant = to_int(data.get("enchant"), 0, 9, 0)
    boss_kills = to_int(data.get("boss_kills"), 0, 100000, 0)
    align = to_int(data.get("align"), -30000, 30000, 0)
    # 더 높은 레벨로만 덮어쓰도록 기존 행과 비교 (다른 기기에서 낮은 값이 지우지 않게)
    conn = get_db()
    try:
        ensure_schema(conn)
        conn.execute(
            """INSERT INTO profiles(user_id, nick, cls, lv, enchant, boss_kills, align, updated_at)
               VALUES(?,?,?,?,?,?,?,?)
               ON CONFLICT(user_id) DO UPDATE SET
                 nick=excluded.nick,
                 cls=excluded.cls,
                 lv=MAX(profiles.lv, excluded.lv),
                 enchant=MAX(profiles.enchant, excluded.enchant),
                 boss_kills=MAX(profiles.boss_kills, excluded.boss_kills),
                 align=excluded.align,
                 updated_at=excluded.updated_at""",
            (u, nick, cls, lv, enchant, boss_kills, align, time.time()),
        )
        conn.commit()
        return jsonify(ok=True)
    finally:
        conn.close()


@app.get("/api/rank")
def rank_get():
    u = uid()
    conn = get_db()
    try:
        ensure_schema(conn)
        rows = conn.execute(
            """SELECT user_id, nick, cls, lv, enchant, boss_kills, align FROM profiles
               ORDER BY lv DESC, enchant DESC, boss_kills DESC, updated_at ASC LIMIT 20"""
        ).fetchall()
        top = []
        me = None
        for i, r in enumerate(rows):
            item = {
                "rank": i + 1,
                "nick": r["nick"] or "모험가",
                "cls": r["cls"] or "knight",
                "lv": int(r["lv"] or 1),
                "enchant": int(r["enchant"] or 0),
                "boss_kills": int(r["boss_kills"] or 0),
                "align": int(r["align"] or 0),
                "me": r["user_id"] == u,
            }
            top.append(item)
            if r["user_id"] == u:
                me = item
        if me is None:
            m = conn.execute(
                "SELECT nick, cls, lv, enchant, boss_kills, align FROM profiles WHERE user_id=?", (u,)
            ).fetchone()
            if m is not None:
                me = {
                    "rank": None, "nick": m["nick"] or "모험가", "cls": m["cls"] or "knight",
                    "lv": int(m["lv"] or 1), "enchant": int(m["enchant"] or 0),
                    "boss_kills": int(m["boss_kills"] or 0), "align": int(m["align"] or 0), "me": True,
                }
        return jsonify(ok=True, top=top, me=me)
    finally:
        conn.close()


# ---------------------------------------------------------------- 접속자 presence
@app.post("/api/presence")
def presence_post():
    data = request.get_json(silent=True) or {}
    u = uid()
    z = data.get("zone")
    if z not in ZONES:
        return jsonify(ok=False, error="알 수 없는 지역"), 400
    nick = clean(data.get("nick"), 16) or "모험가"
    cls = data.get("cls") if data.get("cls") in CLASSES else "knight"
    x = to_float(data.get("x"), -5.0, 90.0, 0.0)
    y = to_float(data.get("y"), -5.0, 90.0, 0.0)
    lv = to_int(data.get("lv"), 1, MAX_LEVEL, 1)
    align = to_int(data.get("align"), -30000, 30000, 0)
    enchant = to_int(data.get("enchant"), 0, 9, 0)
    poly_raw = data.get("poly")
    if isinstance(poly_raw, str):
        poly = poly_raw if poly_raw in TRANSFORMS else ""
    elif poly_raw:
        poly = "darkknight"  # 구버전 클라이언트(1) 호환
    else:
        poly = ""
    hp_pct = to_int(data.get("hp_pct"), 0, 100, 100)
    now = time.time()
    conn = get_db()
    try:
        ensure_schema(conn)
        conn.execute(
            """INSERT INTO presence(user_id, nick, cls, zone, x, y, lv, align, enchant, poly, hp_pct, updated_at)
               VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
               ON CONFLICT(user_id) DO UPDATE SET
                 nick=excluded.nick, cls=excluded.cls, zone=excluded.zone, x=excluded.x, y=excluded.y,
                 lv=excluded.lv, align=excluded.align, enchant=excluded.enchant, poly=excluded.poly,
                 hp_pct=excluded.hp_pct, updated_at=excluded.updated_at""",
            (u, nick, cls, z, x, y, lv, align, enchant, poly, hp_pct, now),
        )
        conn.execute("DELETE FROM presence WHERE updated_at < ?", (now - 300,))
        conn.commit()
        return jsonify(ok=True)
    finally:
        conn.close()


@app.get("/api/presence")
def presence_get():
    z = request.args.get("zone")
    if z not in ZONES:
        return jsonify(ok=False, error="알 수 없는 지역"), 400
    u = uid()
    cutoff = time.time() - 20.0
    conn = get_db()
    try:
        ensure_schema(conn)
        rows = conn.execute(
            """SELECT nick, cls, zone, x, y, lv, align, enchant, poly, hp_pct FROM presence
               WHERE zone=? AND user_id != ? AND updated_at >= ?
               ORDER BY updated_at DESC LIMIT 30""",
            (z, u, cutoff),
        ).fetchall()
        players = [
            {
                "nick": r["nick"] or "모험가",
                "cls": r["cls"] or "knight",
                "zone": r["zone"],
                "x": round(float(r["x"] or 0), 2),
                "y": round(float(r["y"] or 0), 2),
                "lv": int(r["lv"] or 1),
                "align": int(r["align"] or 0),
                "enchant": int(r["enchant"] or 0),
                "poly": poly_key_out(r["poly"]),
                "hp_pct": int(r["hp_pct"] or 0),
            }
            for r in rows
        ]
        return jsonify(ok=True, players=players, zone=z)
    finally:
        conn.close()


# ---------------------------------------------------------------- 정적 페이지
ALLOWED_STATIC = {
    "index.html", "style.css", "data.js", "render.js", "online.js", "game.js", "slots.js", "ui.js",
}


@app.get("/")
def index_page():
    return send_from_directory(BASE_DIR, "index.html")


@app.get("/favicon.ico")
def favicon():
    return ("", 204)


@app.get("/<path:filename>")
def static_files(filename):
    if filename not in ALLOWED_STATIC:
        abort(404)
    return send_from_directory(BASE_DIR, filename)


@app.after_request
def no_cache(resp):
    if request.path.startswith("/api/"):
        resp.headers["Cache-Control"] = "no-store"
    return resp


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    print("검은 성터 연대기 웹 서버: http://localhost:%d  (데이터: %s)" % (port, data_dir()))
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)
