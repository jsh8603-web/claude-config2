---
tags:
  - type/skill
  - domain/automation
  - load/trigger
name: 태스크 등록
description: |
  사용자가 "태스크 등록", "task-add", "나중에 X 해줘", "X시에 Y",
  "~하고 꺼", "~분 뒤에", PC 제어, 전원 끄기/켜기 등을 요청할 때 동작하는 스킬.
  Agent API를 통해 PC 자동화 태스크를 등록하고 전원을 제어한다.
---

(root: 하네스 자동 매칭 "태스크 등록"/"나중에 X 해줘")

# 태스크 등록 가이드

트리거: "나중에 X 해줘", "X시에 Y", "~하고 꺼", "~분 뒤에", task-add 등

> **API 스펙 상세(인증/엔드포인트/세션) 필요 시** → Read `~/.claude/memory/infra/agent_task_api.md`

## 인증

```bash
AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)
```

## 즉시 실행 액션 (전원/디스플레이)

```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "ACTION_NAME"}'
```

| action | 동작 |
|--------|------|
| `sleep` | PC 절전 |
| `hibernate` | PC 최대 절전 (params.delay로 초 단위 지연 가능) |
| `shutdown` | 10초 후 종료 |
| `display_off` | 모니터 끄기 |
| `hibernate-cancel` | 예약 hibernate 취소 |

## 작업 등록 (task-add)

### 일반 태스크

| 필드 | 필수 | 설명 |
|------|:----:|------|
| `name` | △ | 표시 이름 (영어 필수). name 또는 command 중 하나 필수 |
| `command` | △ | 실행할 쉘 명령어 |
| `scheduledAt` | Y | ISO 8601 실행 시각 (UTC) |
| `onComplete` | N | 완료 후: `sleep`, `hibernate`, `shutdown`, `null` |
| `repeat` | N | cron 표현식 (예: `0 3 * * *`), `null`=1회성 |

Built-in: `windows-update`, `disk-cleanup`, `defrag`, `restart` (name만으로 등록)

### AI 태스크 (type: "ai")

| 필드 | 필수 | 설명 |
|------|:----:|------|
| `type` | Y | `"ai"` |
| `name` | N | 표시 이름 (영어 필수, 학습 매칭 사용) |
| `instructions` | Y | 상세 지시서 (영어 필수) |
| `project` | N | 실행 디렉토리. 특정 프로젝트 필요 시만 지정, 기본: `D:/projects/common-task` |
| `scheduledAt` | Y | ISO 8601 (UTC) |
| `onComplete` | N | 완료 후 전원 액션 |
| `inputNeeded` | N | 사용자 입력 필요 시 안내 메시지 → 웹앱에 ⚠ 표시 |

## 시간 계산 (KST → UTC)

- 사용자 시간 = 항상 **KST (UTC+9)**
- `deliverAt` = KST → UTC 변환 (-9h). Pi가 이 시각에 Agent에 전달
- `scheduledAt` = `deliverAt` + 2분 (부팅 여유)
- "N분 뒤에" → KST 현재시각 + N분 → UTC 변환

## 자연어 해석

| 사용자 표현 | action / 값 |
|------------|-------------|
| "꺼", "끄고" | `hibernate` (onComplete) |
| "완전히 꺼", "종료" | `shutdown` |
| "잠자기", "sleep" | `sleep` |
| "켜", "깨워" | WOL (Pi `/api/wake`) |
| "~하고 꺼", "~끝나면 꺼" | 주어가 가리키는 작업 완료 후 hibernate. 주어가 현재 대화 작업이면 즉시 hibernate, 등록하는 태스크면 `onComplete: "hibernate"` |

## Pi deliverAt 플로우 (시간 지정 시 필수)

시간 지정이 있으면 **반드시 Pi를 통해 deliverAt으로 전송**. PC가 꺼져있어도 Pi가 WOL까지 자동 처리.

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

"지금 바로" → deliverAt 생략 → Agent 직접 등록 가능.

## inputNeeded 사전 판단

등록 전 자격증명(로그인, API key) 필요 여부 판단:
- 필요 → `inputNeeded: "Steam login credentials required"` 포함
- 사용자가 나중에 제공 → `task-update`로 instructions 갱신 + `inputNeeded: null`

## 등록 전 필수 체크리스트

instructions 작성 전에 반드시 순서대로 수행. 건너뛰기 금지.
**각 STEP 완료 시 사용자에게 사고 과정과 판단 결과를 보고한다.** 묵묵히 진행 금지.

보고 형식:
- STEP 1: "학습 이력 확인 → [매칭됨: {name} — {approach}] / [매칭 없음 — STEP 2 진행]"
- STEP 2: "리서치 결과 → 도구: {X}, 제약: {Y}, 실행 경로: {Z}, 대안: {W}"
- STEP 3: "instructions 작성 완료 → [핵심 내용 요약]"

### STEP 1: 학습 이력 확인
```bash
cat D:/projects/button/agent/.task-learned.json | python3 -c "
import sys,json
for name,v in json.load(sys.stdin).items():
    print(f'{name}: {v[\"approach\"][:80]}')"
```
- 매칭 있음 + 사용자 요구와 일치 → approach를 instructions에 반영 → STEP 3으로
- 매칭 있음 + 사용자 요구와 불일치 → **learned 무시, STEP 2 필수** (사용자 지시 > learned/log)
- 매칭 없음 → STEP 2 필수

### STEP 2: 사전 리서치 (학습 이력 없을 때 또는 사용자 요구가 다를 때 필수)
다음 중 하나라도 해당하면 리서치 필수:
- 처음 하는 유형의 태스크
- 유사 태스크 이력이 있지만 **사용자의 요구사항이 다른 경우** (예: 이전엔 최저화질, 지금은 최고화질)
- 이전 대화에서 조회한 정보가 있더라도, **요구사항이 달라지면 이전 리서치는 무효** — 새 요구에 맞는 리서치를 다시 수행

리서치는 등록 전에 실현 가능성을 검증한다.

확인 항목:
- **도구 존재**: 필요한 CLI/라이브러리가 설치되어 있는가? (`pc-tools.md` 참조)
- **제약 조건**: 파일 크기 제한, API 제한, 인코딩, 인증 등
- **실행 경로**: 구체적으로 어떤 명령/스크립트로 수행하는가?
- **실패 시 대안**: 1차 방법 실패 시 fallback이 있는가?

예시 (YouTube 다운로드 → 메일 발송):
- yt-dlp로 다운로드 가능한가? 영상 크기는?
- Gmail 첨부 실질 18MB 제한 (Base64 인코딩 오버헤드) → 초과 시 아래 이메일 첨부 원칙 적용
- nodemailer + Gmail SMTP 사용 가능 (전역 CLAUDE.md에 credentials)

### 이메일 첨부 파일 크기 원칙
- Gmail 실질 첨부 한도: **~18MB** (25MB 명목, Base64 33-37% 오버헤드)
- **18MB 이하**: 직접 첨부
- **18MB 초과 (기본)**: Google Drive에 업로드 → 공유 링크를 이메일 본문에 포함 (`skills/gdrive-upload/skill.md` 참조)
- 사용자가 대화에서 별도로 분할 발송 등 다른 방식을 요청하면 그에 따름

리서치 결과를 instructions에 포함한다.

### STEP 3: instructions 작성
- **name/instructions 모두 영어** (Windows 쉘 인코딩 깨짐 방지)
- **실행 순서 명시**: "1) 로그 확인 → 2) CLI 시도 → 3) GUI fallback"
- **실패 대안 포함**: "방법 A 실패 시 방법 B 시도"
- **성공 기준 명시**: 파일 존재, 프로세스 상태 등
- **리서치 결과 반영**: STEP 2에서 확인한 제약/경로를 구체적으로 포함

## hibernate 규칙

등록 후 또는 작업 후 hibernate 할 때는 **반드시 30초 지연** 실행:
```bash
curl -s -X POST http://localhost:9876/run \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $AGENT_SECRET" \
  -d '{"action": "hibernate", "params": {"delay": 30}}'
```
이유: 즉시 hibernate 시 Claude 응답 출력이 완료되기 전에 PC가 꺼짐.

## 태스크 수정 시 웹앱 동기화

태스크 속성을 변경하면 웹앱 표시도 반드시 일치시킨다.
- `hibernate-cancel` 실행 시 → 해당 태스크의 `onComplete`도 `null`로 `task-update` (웹앱에 "then hibernate" 잔류 방지)
- `onComplete` 변경, `scheduledAt` 변경 등 → `task-update` API로 반영
- 원칙: **Agent 상태와 웹앱 표시는 항상 동일해야 함**

## 등록 완료 안내

등록 후 사용자에게: "등록했습니다. 웹앱 Schedule 탭에서 확인 가능합니다."
예정 시간 보고는 **KST**로.
