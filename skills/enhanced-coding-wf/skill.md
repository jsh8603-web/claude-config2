---
tags:
  - type/skill
  - domain/coding
  - load/trigger
name: Enhanced 코딩 워크플로우
description: |
  사용자가 "코딩 wf", "수정 wf", "강화 워크플로우" 등을 요청할 때 동작하는 스킬.
  Opus 오케스트레이터 기반 멀티에이전트 파이프라인.
  의존성 그룹화, 리스크 기반 Guardian/Agent Team, Council 리뷰,
  힐러 자동 수정, simplify 코드 정리, batch 대규모 변경을 통합.
---

(root: CLAUDE.md → Auto Trigger "코딩 wf"/"수정 wf")

## 목적

Opus가 직접 오케스트레이션하면서 코드를 읽고 의미 기반 판단을 수행.
의존성 그룹화·리스크 기반 리뷰·힐러 자동 수정·simplify 정리를 통합한 코딩 워크플로우.

## 트리거

- `코딩 wf` → 이 스킬 사용 (plan.md 완료 전제, 즉시 실행)
- `수정 wf` → 이 스킬 사용 (코드베이스 탐색 + Planner 포함)
- `강화 워크플로우` → 이 스킬 사용

트리거 감지 시 EnterPlanMode 건너뛰고 즉시 실행.

## Excel/PBI — `D:/projects/excel/`

오케스트레이션 제외, Opus MCP 직접. 절차 → `~/.claude/docs/domain/excel-powerbi.md`

---

## Phase 0: 사전 확인

1. `plan.md` 존재 + 구현 상세 검증 완료 확인 (미완료 시 `계획 wf` 안내)
2. 규모 판정: S (1~2 모듈 → 직접), M (3~4 → 팀), L (5+ → 팀)
3. 결과 안내 → 사용자 승인 후 실행
   - **데스크톱**: AskUserQuestion 사용
   - **Remote**: 번호 매긴 텍스트 메시지로 출력 (`remote-session.md`)

---

## S 스케일 (독립 모듈 1~2개)

Opus가 직접 수행. 서브에이전트 없이 단독 작업.

### S-1: 구현

1. 코드베이스 탐색 + 구현 (Read → Edit/Write → Bash)
2. 웹앱/모바일앱: **Design Coder** 관점 포함 (UI 일관성, 디자인 시스템 준수)

> **다중 소스/모델 결합(앙상블/투표) 설계 시** → Read `~/.claude/docs/patterns/multi-solver-consensus.md` (가중 투표, position-level 스코어링, 적응 학습)
> **임시 자원(세션/프로세스/잠금) 영속화 설계 시** → Read `~/.claude/docs/patterns/persistent-state-gc.md` (영속 파일, heartbeat GC, Optimistic UI)
> **반복 작업의 시간/비용 예산 관리 설계 시** → Read `~/.claude/docs/patterns/time-budget.md` (필수+채우기 전략, 초과 관리, 토큰/건수 예산)

### S-2: Guardian (리스크 기반, 조건부)

> **Guardian 판정 시** → Read `~/.claude/docs/patterns/dynamic-guardian.md` (검출 방법, 관점 설계, 크로스파일 의존성 상세)

**3단계 리스크 판정** — 코드를 직접 읽고 판단:

| 판정 | 조건 | Guardian |
|------|------|---------|
| **즉시** | 인증/인가, 결제/개인정보, 외부 API key/OAuth, public API 시그니처 변경 | 1~2명 |
| **조건부** | 2개+ 컬렉션 쓰기 + 원자성/cascade/손실 리스크 | 1명 |
| **생략** | 단일 CRUD, UI 전용, 테스트/문서/설정만 | 스킵 → S-3 직행 |

**Guardian 실행 방식** (서브에이전트 활용):

| 조건 | 실행 방식 |
|------|----------|
| 리스크 "조건부" | `security-reviewer` 서브에이전트 1명 |
| 리스크 "즉시" | `security-reviewer` + `quality-reviewer` 병렬 (Council) |
| 사용자가 "리뷰 팀" 요청 | `code-review-team` 스킬 (3관점 전체) |

서브에이전트는 `~/.claude/agents/`에 정의된 전문 에이전트를 사용한다.

Guardian 결론 형식 (프롬프트에 필수):
```
수정필요: {파일:문제}, ... 또는 없음
의존성위험: {파일A:파일B:공유자원} 또는 없음
```

> **Guardian 피드백 존재 시** → Read `~/.claude/docs/patterns/reentry-logic.md` (재투입 유형, 상한, 프롬프트 설계)

피드백 → 직접 수정 (최대 2회, 3개+ 항목 또는 2회차 → Planner 재호출)

### S-3: 테스트

프로젝트 CLAUDE.md `## wf 빌드/테스트` 우선. 없으면 기본 절차(웹):
1. `npm run build` 빌드 확인
2. 변경 기능 대상 e2e/ 테스트 작성 (기존 패턴 참조)
3. `npx playwright test e2e/{파일}.spec.ts --reporter=list`
4. `결과: PASS {n}, FAIL {m}` 보고
5. 빌드만으로 Tester 대체 금지

> **테스트 실패 시** → Read `~/.claude/docs/patterns/reentry-logic.md` (유형 2: 테스트 재투입, 최대 3회, 에스컬레이션)

### S-4: 완료 정리

1. **simplify** 실행: 변경된 코드에 대해 자동 정리
2. 완료 보고 (변경 파일 수 + 테스트 결과 + simplify 개선 건수)

---

## M/L 스케일 (독립 모듈 3개+)

Opus가 직접 오케스트레이션. 서브에이전트를 스포닝하여 병렬 처리.

### 역할별 모델 배정

| 역할 | 모델 | M (3~4) | L (5+) |
|------|------|:-:|:-:|
| Planner (탐색+계획+배정) | opus | 1 | 1 |
| Coder (구현) | sonnet | 3 | 5 |
| Guardian (리뷰) | opus | 1~2 | 2 |
| Tester (테스트) | haiku | 2 | 3 |
| **합계** | | **7~8** | **11** |

### Phase 1: Planner (opus × 1, 수정 wf만)

코딩 wf는 plan.md에 이미 계획이 있으므로 Planner 생략 — 배정표 직접 작성.
수정 wf는 Planner(opus) 1명 스포닝 → 탐색 + 계획 + 배정표 생성.

**Planner 산출물 (필수)**:
1. 변경 대상 파일 목록 + 변경 내용 요약
2. **의존성 그룹화**: 같은 DB/상태 공유 모듈 → 같은 그룹(순차), 독립 모듈 → 다른 그룹(병렬)
3. Coder 모듈 배정표 (그룹 기반):
   ```
   | 모듈 | Coder | 의존성 그룹 | 병렬 가능 |
   |------|-------|-----------|----------|
   | Auth | Coder-1 | Group A | Yes (독립) |
   | UserProfile | Coder-1 | Group A | No (Auth 후 순차) |
   | Product | Coder-2 | Group B | Yes (독립) |
   ```
4. 위험 요소 식별
5. 웹앱/모바일앱: Coder 중 1명을 **Design Coder**로 지정

**대규모 일괄 변경 판정**:
- 모듈 10개+ AND 패턴 동일 → `batch` 사용 권장 (Git Worktree 병렬 + PR 자동)
- 그 외 → Coder 병렬 방식

### Phase 2: Coder (sonnet × N, 병렬)

min(모듈 수, 상한) Coder를 Hive 패턴으로 병렬 스포닝 (`run_in_background=true`).

**의존성 그룹 기반 배정**:
- 같은 그룹 내 모듈 → 동일 Coder가 순차 처리
- 다른 그룹 → 별도 Coder가 병렬 처리

> **다중 소스/모델 결합(앙상블/투표) 설계 시** → Read `~/.claude/docs/patterns/multi-solver-consensus.md` (가중 투표, position-level 스코어링, 적응 학습)
> **임시 자원(세션/프로세스/잠금) 영속화 설계 시** → Read `~/.claude/docs/patterns/persistent-state-gc.md` (영속 파일, heartbeat GC, Optimistic UI)
> **반복 작업의 시간/비용 예산 관리 설계 시** → Read `~/.claude/docs/patterns/time-budget.md` (필수+채우기 전략, 초과 관리, 토큰/건수 예산)

### Phase 3: Guardian (리스크 기반)

> **Guardian 판정 시** → Read `~/.claude/docs/patterns/dynamic-guardian.md` (3단계 리스크 판정 상세, 검출 키워드, 관점 설계, 크로스파일 의존성)

Opus가 Coder 결과물을 직접 읽고 **의미 기반 리스크 판정**:

| 판정 | 조건 | Guardian |
|------|------|---------|
| **즉시** | 인증/인가, 결제/개인정보, 외부 API key/OAuth, public API 시그니처 변경 | 1~2명 |
| **조건부** | 2개+ 컬렉션 쓰기 + 원자성/cascade/손실 리스크 | 1명 |
| **생략** | 단일 CRUD, UI 전용, 테스트/문서/설정만 | 스킵 → Phase 4 직행 |

**Guardian 실행 방식** (서브에이전트 활용):

| 조건 | 실행 방식 |
|------|----------|
| 리스크 "조건부" | `security-reviewer` 서브에이전트 1명 |
| 리스크 "즉시" + 모듈 3개 이하 | `security-reviewer` + `quality-reviewer` 병렬 (Council) |
| 리스크 "즉시" + 모듈 4개+ | `code-review-team` 스킬 3관점 (보안/성능/품질) |

서브에이전트 (`~/.claude/agents/`): `security-reviewer` (OWASP 50+), `performance-reviewer` (40+), `quality-reviewer` (30+)

**결론 형식 (프롬프트에 필수)**:
```
수정필요: {파일:문제}, ... 또는 없음
의존성위험: {파일A:파일B:공유자원} 또는 없음
```

> **Guardian 피드백 존재 시** → Read `~/.claude/docs/patterns/reentry-logic.md` (유형 1: 검증 재투입, 유형 3: 복잡 재투입)

- 피드백 → Coder 재투입 → 재검증 (최대 2회)
- `수정필요` 3개+ 또는 재투입 2회차 → **Planner(opus) 재호출**

### Phase 4: Tester (haiku × 2~3, 병렬)

프로젝트 CLAUDE.md `## wf 빌드/테스트` 우선. 없으면 기본 절차(웹):
1. `npm run build` 빌드 확인
2. 변경 기능 대상 e2e/ 테스트 작성
3. `npx playwright test e2e/{파일}.spec.ts --reporter=list`
4. `결과: PASS {n}, FAIL {m}` 보고
5. 빌드만으로 Tester 대체 금지

**힐러 자동 수정 루프** (`test-healer` 서브에이전트 활용):
1. 테스트 실패 시 `test-healer` 서브에이전트 스포닝
2. 힐러가 3단계 분류: Test Bug(테스트 수정) / Code Bug(소스 수정) / Environment(보고)
3. 분류에 따른 최소 수정 → 해당 파일만 재테스트

> **재테스트 실패 시** → Read `~/.claude/docs/patterns/reentry-logic.md` (유형 2: 테스트 재투입 최대 3회, 유형 3: 2회차 → Planner 재호출, 초과 → 사용자 확인)

### Phase 5: 완료 정리

1. **simplify** 실행: 변경된 코드에 대해 3개 서브에이전트 병렬 정리 (재사용성/품질/효율성)
2. **완료 보고**:
   ```
   ## 완료 보고
   - 변경 파일: N개
   - 테스트 결과: PASS X, FAIL 0
   - Guardian/Team 리뷰: Critical 0, Warning N
   - 힐러 수정: N건
   - simplify 적용: 개선 N건
   ```

---

## 부가 패턴

### Council (다중 관점 검증)
같은 대상을 다른 관점으로 병렬 검증. Guardian 2명 배정 시 적용.

### Watchdog (장시간 작업 모니터)
`TaskOutput(block=false)`로 진행 상태 비차단 폴링. 타임아웃 시 사용자 확인.

### Specialist (스킬 기반 즉시 배정)
프롬프트에 전문 스킬을 명시하여 도메인 전문가로 동작.

### Design Coder (웹앱/모바일앱)
Coder 중 1명을 Design Coder로 지정. UI/UX 전문 프롬프트 + 디자인 시스템 참조 포함.
