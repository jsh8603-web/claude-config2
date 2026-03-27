---
tags:
  - type/rule
  - domain/automation
  - load/on-demand
---

(root: CLAUDE.md → Hook/Guard "remote 감지 시")

# Remote Session — 모바일 및 원격 접속 규칙

SSH, TMUX, 특히 **psmux**를 통해 원격 또는 모바일 기기에서 접속했을 때 적용되는 특수 운영 절차이다. GUI 환경이 제한된 상황에서도 시스템의 무결성과 계획 중심 작업을 보장하기 위한 목적을 가진다.

## §1. remote 환경 자동 감지 (Trigger)

SessionStart 시점에 다음 환경변수 중 하나라도 존재하면 원격 세션으로 확정 판정하고 `.remote-session` 플래그를 생성한다.
- `TMUX`
- `PSMUX_SESSION`
- `PSMUX_TARGET_SESSION`

## §2. 계획 수립 및 소통 프로토콜 (Actionable Protocol)

원격 세션(psmux)에서는 Claude Code의 그래픽 UI(`EnterPlanMode`)가 정상적으로 렌더링되지 않으므로, 다음의 **3단계 필수 대화 프로토콜**을 반드시 준수해야 한다.

1. **대화 우선 계획 제안**: `EnterPlanMode` 도구를 호출하는 대신, 채팅창에 직접 텍스트로 계획을 제안한다. 계획은 반드시 다음 구조를 포함해야 한다.
   - **Phase 1: 설계/준비** (수정할 파일 목록 및 전략)
   - **Phase 2: 구현/실행** (핵심 변경 사항)
   - **Phase 3: 검증/테스트** (성공 판정 기준 및 테스트 스크립트 명칭)
2. **사용자 텍스트 승인**: 사용자에게 "위 계획대로 진행할까요?"라고 묻고, 텍스트 승인을 명시적으로 확인한다.
3. **`plan.md` 명문화 (전역 의무)**: 대화로 계획이 승인되면, 즉시 `plan.md` 파일을 생성하거나 업데이트하여 해당 내용을 기록한다. **대화로만 끝내고 `plan.md`를 생략하는 것은 전역 규칙 위반이다.**

## §3. 질문 및 선택지 UI 대체 (AskUserQuestion)

`AskUserQuestion` 도구 호출 시 UI 대신 다음의 텍스트 형식을 강제한다.
- **번호 선택지 방식**: 사용자에게 질문할 때 반드시 번호가 매겨진 명확한 선택지를 제공하여 모바일에서도 답변이 용이하도록 한다.
- **예시**:
  > "현재 구조에서 어떤 방향으로 수정할까요?
  > 1. 모듈화 우선 (기존 파일 분리)
  > 2. 기능 통합 우선 (단일 파일 유지)
  > 번호를 입력해 주세요."

## 자동 강제 Hook/Guard

| ID | Hook/Guard | 동작 | 상태 |
|----|-----------|------|------|
| H11 | Hook | remote 자동 감지 | TMUX/PSMUX 환경변수 감지 시 .remote-session 플래그 생성 | ✅ |
| H12 | Guard | EnterPlanMode 차단 | remote 세션에서 GUI 호출 차단 → 위 §2 대화 프로토콜 안내 | ✅ |
| H13 | Guard | AskUserQuestion 차단 | remote 세션에서 GUI 호출 차단 → 위 §3 번호 선택지 안내 | ✅ |
