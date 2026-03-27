---
tags:
  - type/skill
  - domain/coding
  - load/trigger
name: 트리거 목록
description: |
  사용자가 "트리거 목록", "트리거 뭐 있어", "명령어 목록", "뭘 할 수 있어",
  "도움말", "기능 목록" 등을 요청할 때 동작하는 스킬.
  전역에서 사용 가능한 모든 트리거와 자동 감지 스킬을 안내한다.
---

(root: 사용자 "트리거 목록"/"뭘 할 수 있어" 요청)

아래 목록을 그대로 출력한다. 추가 설명이나 수정 없이 표만 출력.

## 워크플로우 스킬 (키워드 트리거)

| 트리거 | 스킬 | 기능 |
|--------|------|------|
| `코딩 wf` / `수정 wf` | enhanced-coding-wf | Opus 오케스트레이터 + Guardian + simplify |
| `계획 wf` | enhanced-planning-wf | Agent Team 설계 검증 + audit + 의존성 그룹화 |
| `감사 wf` / `승격 리뷰` / `시스템 점검` | audit-wf | Promotion Log 감사 + 승격 + Hook 테스트 |
| `애니메이션 wf` | animation-wf | 8팀 24에이전트 프로덕션 파이프라인 |
| `커밋` | — (docs) | Git 커밋 + 푸시 절차 |
| `md 정리` | — (docs) | 마크다운 문서 정리 |

## 자동 감지 스킬 (자연어로 호출)

| 요청 예시 | 스킬 | 기능 |
|----------|------|------|
| "E2E 테스트 만들어줘" | test-pipeline | 3단계 테스트 자동 생성 |
| "이 코드 리뷰해줘" | code-review-team | 보안/성능/품질 3관점 |
| "교차 검증해줘" | cross-verify | Gemini/Codex 멀티 모델 검증 |
| "메일 보내줘" | email-smtp | Gmail SMTP/API 발송 |
| "메일 가져와" | gmail-fetch | Gmail 조회 + 볼트 저장 |
| "드라이브 업로드" | gdrive-upload | Google Drive 업로드/조회/삭제 |
| "태스크 등록" / "나중에 X 해줘" | task-register | PC 태스크 등록 + 전원 제어 |
| "트리거 목록" / "뭘 할 수 있어" | triggers | 이 목록 표시 |

## 전문 서브에이전트 (`~/.claude/agents/`)

| 에이전트 | 역할 | 도구 |
|---------|------|------|
| `security-reviewer` | OWASP 기반 보안 검토 (50+ 체크항목) | 읽기 전용 |
| `performance-reviewer` | Node.js/React 성능 분석 (40+ 체크항목) | 읽기 전용 |
| `quality-reviewer` | 코드 품질/유지보수성 검토 (30+ 체크항목) | 읽기 전용 |
| `test-generator` | Playwright E2E 테스트 생성 전문가 | 읽기+쓰기 |
| `test-healer` | 테스트 실패 진단/수정 (3단계 분류) | 읽기+편집 |

스킬에서 자동 호출되거나, `@security-reviewer` 처럼 직접 호출 가능.

## 내장 명령어

| 명령어 | 기능 |
|--------|------|
| `simplify` | 3개 에이전트 병렬 코드 정리 (재사용성/품질/효율성) |
| `batch [작업]` | Git Worktree 기반 대규모 일괄 변경 |
| `/output-style teaching` | 비개발자용 설명 스타일 |
| `/output-style audit` | 감사/검증용 스타일 (근거+신뢰도) |
| `/output-style default` | 기본 스타일 복원 |

## PC 제어 / 태스크

| 트리거 | 스킬 | 기능 |
|--------|------|------|
| `태스크 등록` / `task-add` / `나중에 X 해줘` | task-register | PC 자동화 태스크 등록 + 전원 제어 |
