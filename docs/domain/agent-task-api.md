---
tags:
  - type/doc
  - domain/automation
  - load/on-demand
---

(root: pc-tools.md → "게임 다운로드/PC 전원")

# Agent API — 다른 프로젝트에서 PC 제어 + 작업 예약

트리거: 사용자가 "나중에 X 해줘", "X시에 Y 실행", "작업 예약", "PC 끄기/재시작/잠자기", "화면 꺼" 등 PC 제어를 요청할 때.

> **Pi 배포/SSH/인프라 상세 필요 시** → Read `~/.claude/memory/infra/pi_infrastructure.md` (SSH, Button API, DDNS/HTTPS)

## 개요

Button 앱의 PC Agent (localhost:9876)가 PC 제어 + 작업 큐를 관리한다.
어떤 프로젝트에서든 curl로 명령/작업을 등록하면, Agent가 즉시 또는 지정 시간에 실행하고
웹앱 Schedule 탭에서 사용자가 상태를 확인할 수 있다.

## 즉시 실행 액션 (전원/디스플레이)

```bash
AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "ACTION_NAME"}'
```

| action | 동작 |
|--------|------|
| `sleep` | PC 절전 모드 |
| `hibernate` | PC 최대 절전 (params.delay로 초 단위 지연 가능) |
| `shutdown` | 10초 후 PC 종료 |
| `display_off` | 모니터 끄기 |
| `hibernate-cancel` | 예약된 hibernate 취소 |

### 지연 hibernate 예시
```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "hibernate", "params": {"delay": 3600}}'
```

## 인증

Agent는 Bearer 토큰 인증을 사용한다. 토큰은 `D:/projects/button/agent/.env`의 `AGENT_SECRET` 값이다.

```bash
# .env에서 AGENT_SECRET 읽기
AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)
```

## 작업 등록 (task-add)

```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{
    "action": "task-add",
    "params": {
      "name": "작업 표시 이름",
      "command": "실행할 명령어",
      "scheduledAt": "2026-03-24T03:00:00.000Z",
      "onComplete": null,
      "repeat": null
    }
  }'
```

### 파라미터

| 필드 | 필수 | 설명 |
|------|:----:|------|
| `name` | △ | 표시 이름 (built-in 이름 또는 자유 텍스트) |
| `command` | △ | 실행할 쉘 명령어 (name 또는 command 중 하나 필수) |
| `scheduledAt` | Y | ISO 8601 실행 시각 (UTC) |
| `onComplete` | N | 완료 후 전원 액션: `sleep`, `hibernate`, `shutdown`, `null` |
| `repeat` | N | cron 표현식 (예: `0 3 * * *` = 매일 03시), `null`=1회성 |

### Built-in 작업 (name만으로 등록 가능, command 불필요)

| name | 실행 명령 |
|------|----------|
| `windows-update` | PowerShell PSWindowsUpdate |
| `disk-cleanup` | `cleanmgr /sagerun:1` |
| `defrag` | `defrag C: /O` |
| `restart` | `shutdown /r /t 60` |

### 즉시 실행

`scheduledAt`을 현재 시각 이전으로 설정하면 ~30초 내 실행된다 (Agent 폴링 주기).

## 작업 조회 (task-list)

```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "task-list"}'
```

응답: `{ "ok": true, "tasks": [{ id, name, command, scheduledAt, status, log, completedAt }] }`

## 작업 수정 (task-update)

pending 상태의 태스크 필드를 수정한다. 사용자에게 자격증명을 받은 후 instructions 갱신 + inputNeeded 해제 등에 사용.

```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "task-update", "params": {"taskId": "uuid-here", "instructions": "updated instructions", "inputNeeded": null}}'
```

수정 가능 필드: `instructions`, `inputNeeded`, `name`, `scheduledAt`, `onComplete`

## 작업 취소 (task-cancel)

```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "task-cancel", "params": {"taskId": "uuid-here"}}'
```

## Pi wake-at (일회성 WOL 타이머)

PC가 hibernate/sleep 상태일 때 Pi가 지정 시간에 WOL을 보내 깨우는 기능.
AI 에이전트가 "태스크 등록 → hibernate → 나중에 Wake → 실행" 흐름에 사용한다.

**접근**: SSH로 Pi localhost curl (JWT 불필요)

```bash
# 5분 후 WOL
ssh pi@192.168.219.125 "curl -s -X POST http://localhost:7777/api/wake-at \
  -H 'Content-Type: application/json' -d '{\"delayMinutes\": 5}'"

# 특정 시각에 WOL (ISO 8601 UTC)
ssh pi@192.168.219.125 "curl -s -X POST http://localhost:7777/api/wake-at \
  -H 'Content-Type: application/json' -d '{\"at\": \"2026-03-24T03:00:00.000Z\"}'"

# 현재 타이머 확인
ssh pi@192.168.219.125 "curl -s http://localhost:7777/api/wake-at"

# 타이머 취소
ssh pi@192.168.219.125 "curl -s -X DELETE http://localhost:7777/api/wake-at"
```

### 태스크 + hibernate + 예약 wake 플로우

**권장 방법: Pi deliverAt** (SSH localhost, Pi가 WOL까지 자동 처리)
```bash
DELIVER=$(date -u -d '+5 minutes' +%Y-%m-%dT%H:%M:%S.000Z)
SCHED=$(date -u -d '+7 minutes' +%Y-%m-%dT%H:%M:%S.000Z)

# 1. Pi에 예약 태스크 전송
ssh pi@192.168.219.125 "curl -s -X POST http://localhost:7777/api/run \
  -H 'Content-Type: application/json' \
  -d '{\"action\":\"task-add\",\"deliverAt\":\"$DELIVER\",\"params\":{
    \"name\":\"My scheduled task\",
    \"type\":\"ai\",
    \"instructions\":\"Do something then report SUCCESS\",
    \"project\":\"D:/projects/myapp\",
    \"scheduledAt\":\"$SCHED\",
    \"onComplete\":\"hibernate\"
  }}'"

# 2. (선택) 즉시 hibernate
AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "hibernate"}'
```

**대안: wake-at 수동 사용** (deliverAt 없이 직접 WOL 예약)
```bash
ssh pi@192.168.219.125 "curl -s -X POST http://localhost:7777/api/wake-at \
  -H 'Content-Type: application/json' -d '{\"delayMinutes\": 5}'"
```

## 사용 패턴

### 예시 1: 빌드 후 hibernate
```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d "{\"action\": \"task-add\", \"params\": {
    \"name\": \"Build project X\",
    \"command\": \"cd /d D:/projects/myapp && npm run build\",
    \"scheduledAt\": \"$(date -u -d '+1 minute' +%Y-%m-%dT%H:%M:%S.000Z)\",
    \"onComplete\": \"hibernate\"
  }}"
```

### 예시 2: 매일 새벽 3시 디스크 정리
```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "task-add", "params": {
    "name": "disk-cleanup",
    "scheduledAt": "2026-03-24T18:00:00.000Z",
    "repeat": "0 3 * * *"
  }}'
```

### 예시 3: 사용자가 "3시에 XX 하고 잠자기 해줘"
1. 현재 시각 확인 → scheduledAt 계산 (한국시 → UTC 변환: -9시간)
2. command에 요청 작업 명령어 구성
3. onComplete: "hibernate" 또는 "sleep"
4. task-add 호출
5. 사용자에게 "등록했습니다. 웹앱 Schedule 탭에서 확인 가능합니다." 안내

## 태스크 로그 참조

AI 태스크 등록 전, 과거 로그를 확인하면 성공한 접근법을 재활용할 수 있다.

| 파일 | 내용 | 용도 |
|------|------|------|
| `D:/projects/button/agent/.task-learned.json` | 성공한 태스크의 접근법 (이름→approach 매핑) | 유사 태스크 등록 시 instructions에 반영 |
| `D:/projects/button/agent/.task-queue.json` | 전체 태스크 이력 (completed/failed/running) | 실패 원인 확인, 중복 등록 방지 |

```bash
# 학습된 접근법 확인
cat D:/projects/button/agent/.task-learned.json | python3 -c "
import sys,json
for name,v in json.load(sys.stdin).items():
    print(f'{name}: {v[\"approach\"][:80]}')"

# 최근 태스크 상태 확인
AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "task-list"}' | python3 -c "
import sys,json
for t in json.load(sys.stdin)['tasks']:
    print(f\"{t['status']:10} {t['name']} — {(t.get('log') or '')[:80]}\")"
```

**등록 AI가 활용하는 방법**: AI 태스크 instructions 작성 시, learned.json에서 유사 태스크의 approach를 확인하고 instructions에 "이전에 성공한 방법: ..." 을 포함시킨다.

## 자연어 명령 해석

사용자가 자연어로 PC 제어 + 태스크를 요청하면 아래 규칙으로 해석한다.

### 용어 매핑
| 사용자 표현 | action |
|------------|--------|
| "꺼", "끄고", "끄기" | `hibernate` |
| "완전히 꺼", "power off", "종료" | `shutdown` |
| "재시작", "리부팅" | Agent restart 또는 task `restart` |
| "켜", "깨워" | WOL (Pi `/api/wake`) |
| "잠자기", "sleep" | `sleep` |

### 판단 플로우: "{시간}에 {프로젝트}에서 {작업}하고 꺼"

**Pi를 통해 전송** — SSH로 Pi localhost curl (JWT 불필요). Pi가 deliverAt 시각에 PC 상태를 판단하고, 꺼져있으면 WOL까지 자동 처리한다.

```bash
DELIVER=$(date -u -d '+3 minutes' +%Y-%m-%dT%H:%M:%S.000Z)
SCHED=$(date -u -d '+5 minutes' +%Y-%m-%dT%H:%M:%S.000Z)

ssh pi@192.168.219.125 "curl -s -X POST http://localhost:7777/api/run \
  -H 'Content-Type: application/json' \
  -d '{
    \"action\": \"task-add\",
    \"deliverAt\": \"$DELIVER\",
    \"params\": {
      \"name\": \"Task name in English\",
      \"type\": \"ai\",
      \"instructions\": \"Detailed instructions in English\",
      \"project\": \"D:/projects/projectname\",
      \"scheduledAt\": \"$SCHED\",
      \"onComplete\": \"hibernate\"
    }
  }'"
```

**Pi의 동작** (deliverAt 도달 시):
1. Agent 온라인 → 태스크 즉시 전달
2. Agent 오프라인 → WOL 자동 발사 → Agent 깨어나면 전달

**시간 계산**:
- 사용자가 말하는 시간은 항상 **KST (UTC+9)**
- `deliverAt` = 사용자 시각을 UTC로 변환 (-9h). Pi가 이 시각에 전달 시도.
- `scheduledAt` = `deliverAt` + 2분 (부팅 여유). Agent가 실제 실행하는 시각.
- "N분 뒤에" → KST 현재시각 + N분 → UTC 변환 (-9h)
- "하고 꺼" → `onComplete: "hibernate"`
- "하고 완전히 꺼" → `onComplete: "shutdown"`

**즉시 실행** ("지금 바로"): `deliverAt` 생략 → Agent 온라인이면 즉시 전달, 오프라인이면 WOL + 전달.

**원칙: 시간 지정 시 항상 Pi deliverAt 사용** — PC가 현재 온라인이어도 지정 시각 전에 꺼질 수 있으므로, "N분 뒤" 같은 시간 지정이 있으면 반드시 Pi를 통해 deliverAt으로 전송. Agent 직접 등록은 "지금 바로" 실행할 때만 사용.

### 예시 해석

"3분뒤에 babyplace에서 감사wf 실행하고 꺼"
→ deliverAt = now + 3min (UTC), scheduledAt = now + 5min, project = D:/projects/babyplace, onComplete = hibernate
→ Pi가 3분 뒤 PC 상태 확인 → 필요시 WOL → 태스크 전달

"지금 바로 button에서 빌드하고 꺼"
→ deliverAt 생략, scheduledAt = now, onComplete = hibernate
→ Pi가 즉시 Agent에 전달 (오프라인이면 WOL + 전달)

## 규칙

- **태스크 name은 영어로 표기** — Windows 쉘 인코딩 문제로 한글이 깨짐
- **instructions도 영어로 작성** — Windows bash + curl에서 한글 인코딩 깨짐 (mojibake 방지)
- **실행 순서: 로그 → CLI → GUI** — 상세 순서는 "지시서 작성 가이드 + AI 태스크 실행 순서" 섹션 참조
- **완료 확인**: 다른 프로젝트에서 태스크 등록 후, 예정 시간이 지나면 `task-list`로 status/log 확인
  ```bash
  AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)
  curl -s -X POST http://localhost:9876/run \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $AGENT_SECRET" \
    -d '{"action": "task-list"}' | python3 -c "
  import sys,json
  for t in json.load(sys.stdin)['tasks']:
      print(f\"{t['status']:10} {t['name']} — {(t.get('log') or '')[:100]}\")"
  ```

## AI 태스크 등록 (type: "ai")

복잡한 작업(GUI 앱 다운로드, 시스템 설정 등)은 AI 태스크로 등록한다.
Agent가 예약 시간에 Claude Code를 psmux 세션으로 실행하여 자율 수행한다.

```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d "{\"action\": \"task-add\", \"params\": {
    \"name\": \"Download Dave the Diver via Steam\",
    \"type\": \"ai\",
    \"instructions\": \"Download Steam game Dave the Diver (app ID 1868140). Use steamcmd if available. If not installed, install it first.\",
    \"scheduledAt\": \"$(date -u -d '+1 minute' +%Y-%m-%dT%H:%M:%S.000Z)\",
    \"onComplete\": \"hibernate\"
  }}"
```

### AI 태스크 파라미터

| 필드 | 필수 | 설명 |
|------|:----:|------|
| `type` | Y | `"ai"` (없으면 instructions 유무로 자동 판별) |
| `name` | N | 표시 이름 (영어, 학습 매칭에 사용) |
| `instructions` | Y | 상세 작업 지시서 |
| `project` | N | 실행 디렉토리 (기본: `D:/projects/common-task`). 특정 프로젝트 컨텍스트가 필요한 경우만 지정, common task는 생략 |
| `scheduledAt` | Y | ISO 8601 실행 시각 (UTC) |
| `onComplete` | N | 완료 후 전원 액션 |
| `inputNeeded` | N | 사용자 입력이 필요한 경우 미리 안내 메시지 (예: `"Steam login credentials required"`) — 웹앱에 경고 표시 |

### 자격증명이 필요한 태스크 등록 흐름 (사전 인지)

1. 사용자 요청 분석 → 자격증명(로그인, API key 등) 필요 여부 판단
2. 필요하면 `inputNeeded: "Steam login credentials required"` 포함해서 즉시 `task-add` → 웹앱에 ⚠ 경고
3. 사용자가 나중에 자격증명 제공 → `task-update`로 instructions 갱신 + `inputNeeded: null` 해제 → 웹앱 경고 해제

### AI 태스크 실행 중 자격증명/인증 필요 시 (런타임 발생)

태스크 실행 도중 자격증명(비밀번호, 모바일 인증 등)이 필요한 상황이 생기면:

1. **대화에서 직접 요청 금지** — 사용자가 실시간으로 보지 않을 수 있음
2. `task-update`로 현재 태스크에 `inputNeeded` 설정 → 웹앱 Schedule 탭에 ⚠ 경고 표시
3. 필요한 정보를 명확히 기술 (예: `"Steam password needed for account jsh8603 + mobile Steam Guard approval"`)
4. 상태를 `WAITING for credentials` 로그로 출력 후 종료 (무한 대기 금지)

```bash
# 현재 태스크 ID 조회 (psmux 세션명에서 추출)
TASK_ID=$(psmux display-message -p '#S' | sed 's/btn-task-//')
# task-list에서 full UUID 매칭
AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)
FULL_ID=$(curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "task-list"}' | python3 -c "
import sys,json
tasks = json.load(sys.stdin)['tasks']
short = '$TASK_ID'
for t in tasks:
    if t['id'].startswith(short) or t['id'] == short:
        print(t['id']); break
")
# inputNeeded 설정
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d "{\"action\": \"task-update\", \"params\": {
    \"taskId\": \"$FULL_ID\",
    \"inputNeeded\": \"필요한 정보 설명 (예: Steam password for jsh8603 + mobile Steam Guard)\"
  }}"
```

사용자가 task-update로 `instructions` 갱신 + `inputNeeded: null` 해제하면 태스크를 재등록하여 재실행.

### 지시서 작성 가이드 + AI 태스크 실행 순서

AI 태스크 에이전트는 작업 수행 시 아래 우선순위를 반드시 따른다:

1. **로그 참조**: `.task-learned.json` + `.task-queue.json`에서 동일/유사 태스크의 성공 이력 확인. 성공 approach가 있으면 동일 방법으로 처리
2. **CLI/programmatic 리서치**: 이력이 없으면 WebSearch로 CLI/headless 대안 조사 (steamcmd, winget, curl, powershell 등). 조사 결과를 instructions에 반영
3. **GUI 자동화 (최후 수단)**: CLI 방법이 존재하지 않거나 실패한 경우에만 GUI 자동화 시도 (AutoHotkey, PyAutoGUI, UI Automation). GUI 시도 전 CLI 실패 사유를 로그에 기록

등록 시 추가 규칙:
- **실패 대안 포함**: "방법 A 실패 시 방법 B 시도" 형태
- **성공 기준 명시**: 파일 존재 확인, 프로세스 상태 등

### steamcmd 인증 캐시 (Steam 게임 다운로드)

- **표준 경로**: 항상 `C:\steamcmd\steamcmd.exe` 사용 (WinGet 설치본 사용 금지)
- **다운로드 경로**: Steam 라이브러리와 동일 (`D:\Program Files (x86)\Steam`)에 직접 설치
- **최초 1회**: 비밀번호 + Steam Guard 모바일 승인 필요 → 위 "런타임 발생" 흐름으로 사용자에게 요청
- **이후**: `C:\steamcmd\config\config.vdf`에 로그인 토큰 캐시 → 자동 로그인 (비밀번호/Steam Guard 불필요)
- 토큰은 장기간(수개월) 유효. 만료 시 동일 흐름으로 재인증.

```bash
# steamcmd 로그인 확인 (캐시 있으면 즉시 성공)
echo "+login jsh8603 +quit" | C:/steamcmd/steamcmd.exe

# 게임 다운로드 (Steam 라이브러리에 직접 설치)
C:/steamcmd/steamcmd.exe +login jsh8603 +force_install_dir "D:/Program Files (x86)/Steam/steamapps/common/{GameFolder}" +app_update {appid} validate +quit
```

### steamcmd → Steam 라이브러리 통합 (다운로드 후 필수)

**원칙**: 기존 Steam 앱의 운영 방식과 최대한 유사하게 처리한다. Steam이 직접 다운로드한 것처럼 동일한 위치에 파일을 배치하고, 동일한 메타데이터 형식을 사용한다.

**Steam 설치 경로**: `D:\Program Files (x86)\Steam`

**절차** (다운로드 완료 후 자동 실행):
1. steamcmd `+force_install_dir`로 Steam 라이브러리의 `steamapps/common/{GameFolder}`에 직접 다운로드
2. `appmanifest_{appid}.acf`를 `D:\Program Files (x86)\Steam\steamapps\`에 생성/복사
3. appmanifest의 `LauncherPath`를 `D:\Program Files (x86)\Steam\steam.exe`로 수정
4. `libraryfolders.vdf`의 `"0"` apps 블록에 `"{appid}" "{SizeOnDisk}"` 추가
5. Steam 재시작 시 라이브러리에 자동 인식

**예시: Dave the Diver (appid 1868140) 다운로드 후 통합**:
```bash
# 1. Steam 라이브러리에 직접 다운로드
C:/steamcmd/steamcmd.exe +login jsh8603 \
  +force_install_dir "D:/Program Files (x86)/Steam/steamapps/common/Dave the Diver" \
  +app_update 1868140 validate +quit

# 2. appmanifest를 steamcmd → Steam으로 복사 (steamcmd가 자체 steamapps에도 생성하므로)
cp "C:/steamcmd/steamapps/appmanifest_1868140.acf" "D:/Program Files (x86)/Steam/steamapps/"

# 3. LauncherPath를 Steam으로 변경 (steamcmd 경로 → Steam 경로)
sed -i 's|C:\\\\steamcmd\\\\steamcmd.exe|D:\\\\Program Files (x86)\\\\Steam\\\\steam.exe|' \
  "D:/Program Files (x86)/Steam/steamapps/appmanifest_1868140.acf"

# 4. libraryfolders.vdf에 appid 추가 (apps 블록에 삽입)
# → Read → Edit으로 해당 appid + SizeOnDisk 행 추가
```

**주의사항**:
- Steam 클라이언트가 실행 중이면 libraryfolders.vdf를 덮어쓸 수 있음 → Steam 종료 후 수정 권장
- appmanifest의 `SizeOnDisk` 값을 libraryfolders.vdf의 apps 크기값으로 사용
- `force_install_dir`은 `+login` 뒤, `+app_update` 앞에 위치해야 함

### 안전 규칙 (AI 태스크 실행 시)

- `rm -rf /`, `format C:`, `diskpart clean` 등 시스템 전체 삭제 금지
- `git push -f` (force push) 금지 → 일반 push 사용
- `.env`, SSH 키, API 키를 외부 URL로 전송 금지
- Windows 레지스트리 `HKLM\SYSTEM`, 부트로더 수정 금지
- 위 외에는 자유롭게 작업 수행. 소프트웨어 설치, 파일 수정, 네트워크 요청 등 모두 허용.

## PC 상태 조회

```bash
curl -s http://localhost:9876/status -H "Authorization: Bearer $AGENT_SECRET"
```

응답: `{ status, metrics: { cpu, memUsed, memTotal, disks, gpuTemp, uptime }, sessions, projects }`

## psmux 세션 관리

| action | params | 동작 |
|--------|--------|------|
| `proj` | `{ project }` | 프로젝트 폴더에서 에디터 + Claude 세션 열기 |
| `protect-session` | `{ session }` | 세션 보호 (proj 시 kill 방지) |
| `unprotect-session` | `{ session }` | 세션 보호 해제 |
| `kill-session` | `{ session }` | 세션 종료 |
