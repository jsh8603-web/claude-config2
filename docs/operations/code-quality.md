---
tags:
  - type/doc
  - domain/coding
  - load/on-demand
date: 2026-03-25
---

(root: CLAUDE.md → Hook/Guard "코드 파일 Write/Edit 시")

# Code Quality — 코드 작성/수정 시 적용 규칙

**적용 조건**: 코드 파일(.ts, .js, .py, .mjs 등)을 Write/Edit할 때.
규칙 파일(.md), 설정(.json), 스크립트 1줄 수정은 제외.

## 구조 규칙

- 함수 50줄 이하 (초과 시 분리)
- 중첩 3단계 이하 (초과 시 early return 또는 함수 추출)
- 에러 처리: 시스템 경계에서만 (내부 코드는 신뢰 기반, 과잉 방어 대신 호출자 책임)
- "Replace don't deprecate" — 레거시 호환 래퍼 대신 직접 교체

## 조건부 실행

| 조건 | 행동 |
|------|------|
| 기능 구현 완료 후 변경 파일 5개+ | `simplify` 실행 (3개 서브에이전트 병렬 코드 정리) |
| 동일 패턴 파일 10개+ 일괄 변경 | `batch` 사용 (Git Worktree 병렬 + PR 자동) |
| 서브에이전트 3개+ 사용한 작업 완료 후 | `npx ccusage`로 토큰 비용 확인 |

## 자동 강제 Hook/Guard

| Hook/Guard | 동작 | 상태 |
|-----------|------|------|
| H4 코드 품질 inject | 코드 파일 Write/Edit 시 품질 규칙 리마인더 (세션 1회) | ✅ 구현 |
| H5 simplify/batch/ccusage | 5파일+ → SIMPLIFY, 10패턴+ → BATCH, Agent 3+ → CCUSAGE | ✅ 구현 |
| H15 ccusage 트리거 | Agent 사용 시그널 수집 → H5 연동 | ❌ 폐지 (H5에 통합) |
| H9 함수 길이/중첩 검사 | 함수 길이/중첩 자동 검사 | ❌ 폐지 (H4/H5로 대체) |
