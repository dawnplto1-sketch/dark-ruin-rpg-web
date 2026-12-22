# 검은 성터 연대기 — 독립 웹 버전

피클(Pickle) 앱 없이 **누구나 링크만 누르면 자기 캐릭터로 바로 시작**하는 독립 웹 버전입니다.
한 대의 서버(Flask)가 게임 페이지와 온라인 기능(마을 채팅 · 공동 레이드 · 랭킹 · 실시간 접속자)을 모두 제공합니다.

- 링크를 처음 연 사람은 **직업 선택 + 캐릭터 이름 입력** 화면부터 시작합니다. (남의 저장값이 보이지 않음)
- 각 브라우저는 자기만의 플레이어 ID(UUID)를 `localStorage`에 자동 저장해, 캐릭터 저장과 채팅/랭킹/레이드가 사람마다 따로 동작합니다.
- 저장 데이터는 서버 폴더 안 `data/dark_ruin.db` (SQLite)에 쌓입니다.

---

## ① 내 PC에서 바로 실행하기

1. [Python 3.10 이상](https://www.python.org/downloads/)을 설치합니다. (설치 시 **Add Python to PATH** 체크)
2. 이 폴더에서 터미널(명령 프롬프트 / PowerShell / 터미널)을 열고 아래 두 줄을 차례대로 입력합니다.

```bash
pip install -r requirements.txt
python app.py
```

3. 브라우저에서 **http://localhost:8000** 을 엽니다.
   - 끝! 이제 링크를 그대로 켜 주면 자기만의 새 캐릭터로 시작합니다.
   - 포트를 바꾸고 싶으면: `PORT=9000 python app.py` (Windows PowerShell: `$env:PORT=9000; python app.py`)

> 같은 PC에서 두 사람이 각자 해 보려면 **시크릿 창/다른 브라우저**로 열면 됩니다. 브라우저마다 플레이어 ID와 저장값이 따로 생깁니다.

---

## ② Render에 무료로 올려 카톡 공유 주소 만들기 (3단계)

Render는 무료로 Flask 웹 서버를 돌려주는 곳입니다. 아래 3단계만 하면 `https://....onrender.com` 주소가 나옵니다.

1. **이 폴더를 GitHub에 올리기**
   - GitHub에서 새 저장소(Repository)를 만듭니다. (Public 또는 Private 아무거나)
   - 이 폴더 안의 파일(`app.py`, `index.html`, `style.css`, `*.js`, `requirements.txt`, `Procfile`, `Dockerfile`, `README.md`)을 저장소에 올립니다. (Add file → Upload files로 끌어다 놓아도 됩니다.)

2. **Render에 Web Service 만들기**
   - [render.com](https://render.com) 가입 → **New +** → **Web Service** → 방금 만든 GitHub 저장소를 고릅니다.
   - 설정은 아래처럼 두면 `Procfile`과 `requirements.txt`를 자동으로 읽습니다.
     - **Runtime**: Python
     - **Build Command**: `pip install -r requirements.txt`
     - **Start Command**: `gunicorn app:app --bind 0.0.0.0:$PORT --workers 1 --threads 8`
     - **Instance Type**: Free
   - **Create Web Service** 를 누르고 1~2분 기다립니다.

3. **주소를 카톡으로 공유하기**
   - 배포가 끝나면 Render 화면 위쪽의 **https://내서비스이름.onrender.com** 주소를 복사해 카톡으로 보내면 끝입니다.
   - 친구가 링크를 누르면 바로 직업 선택 + 이름 입력 화면이 나오고, 친구 이름으로 새 캐릭터가 시작됩니다.

### Render 무료 플랜 참고
- 15분 정도 아무도 접속하지 않으면 서버가 잠들고, 첫 접속 때 깨는 데 30~60초 걸릴 수 있습니다. (잠시 후 새로고침하면 열림)
- 무료 플랜은 서버를 다시 배포·재시작하면 파일이 초기화되어 **서버 DB(채팅/랭킹/레이드 기록)** 가 비워질 수 있습니다. **각자의 캐릭터 저장은 자기 브라우저(`localStorage`)에 남아 있어 다시 접속해도 유지됩니다.**
- 채팅·랭킹 기록을 오래 보관하고 싶다면 Render의 유료 Disk(또는 Fly.io / Railway의 볼륨)를 붙이고 환경변수 `DATA_DIR`을 그 경로로 지정하세요.

---

## ③ Docker로 실행하기 (선택)

```bash
docker build -t dark-ruin-rpg-web .
docker run -p 8000:8000 -v "$(pwd)/data:/app/data" dark-ruin-rpg-web
```

- `PORT` (기본 8000), `DATA_DIR` (기본 `./data`) 환경변수를 지원합니다.

---

## 게임 안에서 할 수 있는 것

- **새 게임**: 화면 오른쪽 **새 게임** 버튼(또는 능력치 창 · 시작 화면 · 사망 화면의 새 게임 버튼) → 확인 후 직업 선택 + 이름 입력 화면으로 이동
- **캐릭터 이름 바꾸기**: 좌상단 이름(`모험가 Lv.1`)을 탭하거나 **능력치** 창의 이름 칸에서 1~12자로 변경 (온라인이면 랭킹·접속자 표시에도 바로 반영)
- **물약 퀵슬롯**: `F1` 빨간 / `F2` 주황 / `F3` 파란 / `F4` 가속(이동+공격) / `F5` 변신 / `F6` 순간이동 / `F7` 귀환 / `F8` 고기 / **`F9` 이동 가속 물약(60초, 이동 +35%)** / **`F10` 공격 가속 물약(60초, 공격 +35%)**
  - 두 가속 물약은 잡화상인 상점(각 90골드)과 몬스터·보스 드롭에서 얻고, 가방의 **사용** 버튼이나 퀵슬롯 탭/단축키로 마실 수 있습니다. 둘 다 동시에 켜지고, 다시 마시면 60초로 리필됩니다.
- **온라인**: 마을 채팅, 성터의 군주 공동 레이드, TOP 20 랭킹, 같은 지역의 다른 모험가 실시간 표시

---

## 파일 구성

| 파일 | 설명 |
| --- | --- |
| `app.py` | Flask 서버 (페이지 제공 + 채팅/레이드/랭킹/접속자 API) |
| `index.html` | 게임 화면 |
| `style.css` | 스타일 |
| `data.js` / `game.js` / `render.js` / `ui.js` / `online.js` | 게임 데이터·로직·그래픽·UI·온라인 |
| `requirements.txt` | 필요한 파이썬 패키지 (`flask`, `gunicorn`) |
| `Procfile` | Render/Heroku 등에서 쓰는 실행 명령 |
| `Dockerfile` | 도커 이미지 빌드용 |
