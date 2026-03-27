---
tags:
  - type/skill
  - domain/verification
  - load/trigger
name: 감사 워크플로우
description: |
  사용자가 "감사 wf", "승격 리뷰", "시스템 점검", "hook 검증", "hook 테스트",
  "정기 감사", "hook 구현" 등을 요청할 때 동작하는 스킬.
  3+1 분할 구조: hook 검증 / 승격 감사 / 시스템 정리 / 전체 감사.
---

(root: 하네스 자동 매칭 "감사 wf/승격 리뷰/시스템 점검/hook 검증")

## 목적

Claudian 역할을 수행하는 감사 전담 워크플로우.
3개 부분 감사로 분할하여 토큰 절약 + 독립 실행 지원.

## 트리거 → 실행 매핑

**핵심 원칙**: 트리거에 해당하는 파일만 Read하여 토큰 낭비 최소화.

| 트리거 | Read 대상 | 내용 | 수행주기 |
|--------|----------|------|---------|
| `hook 검증` / `hook 테스트` | `audit-hook-verify.md` | 발동+행동 검증, 성능, 테스트 방법론 | hook 변경 시 + 격주 |
| `승격 리뷰` | `audit-promotion.md` | Phase 0.5 + Log 감사 + 전파 + 메모리/품질 | 주 1회 (5건+) |
| `시스템 점검` | `audit-system.md` | 연결 검증 + stale 정리 + 보고 + 자기강화 | 격주 1회 |
| `정기 감사` / `감사 wf` | 아래 3개 순차 | 전체 실행 | 월 1회 (10건+) |
| `hook 구현` | `hook-guard-review.md` | 미구현 항목 구현 + 즉시 검증 | 필요 시 |

**파일 위치**: 모두 `~/.claude/docs/verification/` 하위
- `audit-hook-verify.md` — Hook 검증 (발동 + 행동)
- `audit-promotion.md` — 승격 감사
- `audit-system.md` — 시스템 정리
- `promotion-audit.md` — 마스터 (포인터 + 전체 흐름)

---

## 실행 절차

### `hook 검증` / `hook 테스트`

```
1. Read `~/.claude/docs/verification/audit-hook-verify.md`
2. A절(발동 검증) 실행: 커버리지, 상태점검, E2E, V1~V6 인프라
3. B절(행동 검증) 실행: 준수율 3계층, 오탐, H24, 방지책, 서브에이전트
4. C절(성능) 실행
5. 보고 템플릿에 따라 결과 출력
```

### `승격 리뷰`

```
1. Read `~/.claude/docs/verification/audit-promotion.md`
2. Phase 0.5: 이전 개선 검증
3. Phase 1: Promotion Log 감사 (1-1~1-4)
4. Phase 2: 상위 전파 (2-1~2-3)
5. Phase 3M: 메모리 + 품질 (인덱스, 2계층, 태그, 고아, 실행가능성)
6. 보고 템플릿에 따라 결과 출력
```

### `시스템 점검`

```
1. Read `~/.claude/docs/verification/audit-system.md`
2. Phase 3C: 연결 검증 (전파이력, CLAUDE.md, rules/, docs/)
3. Phase 3C-5: 전역 규칙 종합 감사 → Read `~/.claude/docs/verification/comprehensive-rule-audit.md` → 7-Phase(66항목) 순차 점검
4. Phase 5: Stale 정리
5. Phase 6: 보고
6. Phase 6.5~6.7: 자기강화 + 이력 축적
```

### `정기 감사` / `감사 wf` (전체)

```
1. Read `~/.claude/docs/verification/audit-promotion.md` → 실행
2. Read `~/.claude/docs/verification/audit-hook-verify.md` → 실행
3. Read `~/.claude/docs/verification/audit-system.md` → 실행
   (Phase 6에서 3개 결과 통합 보고)
```

### `hook 구현`

```
1. Read `~/.claude/docs/operations/hook-guard-review.md`
2. 미구현(PLANNED) 항목 식별 → 중요도순 구현
3. 각 hook 구현 후 즉시 테스트 (3회+ PASS)
4. hook-guard-review.md 상태 갱신
```

---

## 사전 조건

- `~/.claude/memory/promotion-log.md` 존재
- Obsidian 프로젝트 또는 볼트 디렉토리에서 실행

## 구현 원칙 (hook 구현 시)

- 단일 스크립트 유지 (promotion-signal.js에 모드 추가)
- bash fast-path: PreToolUse는 `test -f && grep -q` → node 필요 시만
- Claudian skip: guard/inject에 감사 프로젝트 + 볼트 체크 유지
- 교차프로젝트 격리: source_project 태그 유지
- timeout: 시그널 수집 5초, analyze 10초

## 공통 참조

- `~/.claude/hooks/promotion-signal.js` — 단일 hook 스크립트
- `~/.claude/docs/operations/hook-guard-review.md` — Hook 중앙 레지스트리
- `~/.claude/docs/verification/comprehensive-rule-audit.md` — 전역 규칙 종합 감사 (7-Phase 66항목)
- `~/.claude/memory/promotion-log.md` — Promotion Log 데이터
- `~/.claude/memory/tools/claude-code-hooks.md` — hook 구조/제약 노하우
