---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
date: 2026-03-26
---

(root: CLAUDE.md → Claudian "승격 리뷰/시스템 점검" · file-standards.md → 태그 유지보수)

# Claudian 정기 감사 워크플로우 — 마스터

## 역할 정의

Claudian은 **시스템 유지보수 전담**이다.
Agent가 하지 못하는 것 — 로그 감사, 승격, 전파, 연결 검증, 정리 — 을 Claudian이 수행한다.

```
Agent 영역: 작업 수행 → 시그널 축적 → hook이 기록 강제
Claudian 영역: 기록 감사 → 승격 → 전파 → 시스템 정합성 → 정리
```

---

## 감사 wf 구조 (3+1)

토큰 절약을 위해 3개 부분 감사로 분할. 해당 트리거 시 **해당 파일만** Read한다.

| 트리거 | 감사 wf | Read 대상 | 내용 |
|--------|---------|----------|------|
| `hook 검증` | Hook 검증 | `audit-hook-verify.md` | 발동 검증 + 행동 검증 + 성능 + 테스트 방법론 |
| `승격 리뷰` | 승격 감사 | `audit-promotion.md` | Phase 0.5 + Promotion Log + 전파 + 메모리 + 품질 |
| `시스템 점검` | 시스템 정리 | `audit-system.md` | 연결 검증 + stale 정리 + 보고 + 자기강화 |
| `정기 감사` / `감사 wf` | **전체 감사** | 아래 순서로 3개 순차 Read | 전체 실행 |

### 전체 감사 실행 순서

```
1. Read audit-promotion.md → Phase 0.5 + 1 + 2 + 3M 실행
2. Read audit-hook-verify.md → A(발동) + B(행동) + C(성능) 실행
3. Read audit-system.md → 3C(연결) + 5(정리) + 6(보고) + 6.5~6.7(자기강화) 실행
```

**원칙**: 각 부분 감사는 독립 실행 가능. 전체 감사 시에만 순차 실행.

---

## 트리거 조건

| 조건 | 행동 |
|------|------|
| 월 1회 또는 promotion-log 항목 10건+ 누적 | `정기 감사` — 전체 실행 |
| 사용자가 "승격 리뷰" 요청 | `승격 리뷰` — audit-promotion.md만 |
| 사용자가 "시스템 점검" 요청 | `시스템 점검` — audit-system.md만 |
| 사용자가 "hook 검증" / "hook 테스트" 요청 | `hook 검증` — audit-hook-verify.md만 |
| hook/guard 변경 직후 | `hook 검증` — E2E 회귀 부분만 |

---

## 전체 흐름 요약

```
승격 감사 (audit-promotion.md):
  Phase 0.5: 이전 개선 검증
  Phase 1: Promotion Log 감사 (1-1~1-4)
  Phase 2: 상위 전파 (2-1~2-3)
  Phase 3M: 메모리 + 품질 (인덱스, 2계층, 태그, 고아, 실행가능성)
    ↓
Hook 검증 (audit-hook-verify.md):
  A: 발동 검증 (커버리지, 상태점검, E2E, V1~V6 인프라)
  B: 행동 검증 (준수율3계층, 오탐, H24, 방지책, 준수율, 서브에이전트)
  C: 성능 감사
    ↓
시스템 정리 (audit-system.md):
  Phase 3C: 연결 검증 (전파이력, CLAUDE.md, rules/, docs/)
  Phase 5: Stale 정리 (pending, signals, flags)
  Phase 6: 보고
  Phase 6.5: 자기강화감사
  Phase 6.6: 루프 완성도
  Phase 6.7: 이력 축적 + 메트릭
```

---

## 분할 수행주기

| 트리거 | Phase 범위 | 수행주기 |
|--------|-----------|---------|
| `승격 리뷰` | 승격 감사 | **주 1회** (5건+ 누적 시 즉시) |
| `hook 검증` | Hook 검증 | **hook 변경 시** + 격주 정기 |
| `시스템 점검` | 시스템 정리 | **격주 1회** |
| `정기 감사` | 전체 | **월 1회** (10건+) |

### 추천 월간 스케줄

```
주 1: 승격 리뷰
주 2: hook 검증 + 시스템 점검
주 3: 승격 리뷰
주 4: 정기 감사 전체 (또는 시스템 점검 + 자기강화)
* hook 테스트: hook 변경 시 수시
```

---

## 공통 참조

- `~/.claude/hooks/promotion-signal.js` — 단일 hook 스크립트
- `~/.claude/docs/operations/hook-guard-review.md` — Hook 중앙 레지스트리
- `~/.claude/memory/promotion-log.md` — Promotion Log 데이터
- `~/.claude/memory/tools/claude-code-hooks.md` — hook 구조/제약 노하우
- `~/.claude/rules/file-standards.md` — 파일 생성/수정 규칙
