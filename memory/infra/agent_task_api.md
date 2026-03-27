---
tags:
  - type/memory
  - domain/infra
  - load/on-demand
date: 2026-03-25
---

(root: agent-task-register.md → "API 스펙 상세 시")

## Agent API

PC Agent가 전원 제어 + 작업 큐 + 세션 관리를 담당한다. 어떤 프로젝트에서든 localhost:9876에 curl로 호출 가능.
웹앱 Schedule 탭에서 사용자가 작업 상태(예정/실행중/완료) 확인 가능.

### 상세 규칙 파일
`~/.claude/docs/domain/agent-task-api.md` — 인증, 즉시 액션, 태스크 큐, 세션 관리, 사용 예시 전부 포함

### 빠른 참조
- 인증: `AGENT_SECRET=$(grep '^AGENT_SECRET=' D:/projects/button/agent/.env | cut -d= -f2)`
- 엔드포인트: `POST http://localhost:9876/run`
- 즉시 액션: `sleep`, `hibernate`, `shutdown`, `display_off`, `hibernate-cancel`
- 태스크: `task-add`, `task-list`, `task-cancel`, `task-log`
- 세션: `proj`, `protect-session`, `unprotect-session`, `kill-session`
- Built-in 태스크: `windows-update`, `disk-cleanup`, `defrag`, `restart`
- `onComplete`: `sleep` / `hibernate` / `shutdown` / `null`
