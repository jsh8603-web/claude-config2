---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
date: 2026-03-26
---

(root: CLAUDE.md → 감사 wf "시스템 정리")

# 시스템 정리 감사 — 연결 검증 + 정리 + 자기강화

시스템 연결 검증, stale 데이터 정리, 보고, 프로세스 자기강화를 수행한다.

> **마스터 문서**: `docs/verification/promotion-audit.md`
> **트리거**: `시스템 점검` (audit-wf 스킬)

---

## Phase 3C: 시스템 연결 감사

### 3C-1. 전파 이력 검증

promotion-log.md의 **전파 이력 테이블**을 Read. 각 행:

| 전파 대상 | 검증 방법 |
|-----------|----------|
| `rules/` 직접 | 파일 존재 + 규칙 내용 확인 (Read) |
| `rules/` 포인터 + `docs/` | rules/에 포인터 행 존재 (Grep) + docs/ 파일 존재 (Read) |
| `hook-guard-review.md` | H{N} 존재 (Read) + settings.json 등록 여부 (Read) |

검증 결과: 정상 → `✅`, 끊어짐 → 연결 수행 후 `✅`, hook 미구현 → `⏳` 유지

### 3C-2. CLAUDE.md 포인터 검증

```
1. Read CLAUDE.md
2. Auto Triggers 테이블의 각 참조 대상 파일 → Read로 존재 확인
3. 상황별 참조 테이블의 각 파일 → 존재 확인
4. 없는 파일 → 생성 또는 포인터 삭제
```

### 3C-3. rules/ 내 포인터 검증

```
1. Glob `~/.claude/rules/*.md`
2. 각 파일 Read → 포인터 패턴 추출
3. 포인터 대상 파일 존재 확인 (Read)
4. 없는 파일 → 생성 또는 포인터 삭제
```

### 3C-4. docs 간 상호 참조 검증

```
1. Glob `~/.claude/docs/**/*.md`
2. 각 파일 Read → 다른 docs/rules/hooks 참조 추출
3. 대상 파일 존재 확인
4. 끊어진 참조 → 수정
```

### 3C-5. 감사 자동 검증 (A1~A7)

`D:/projects/Obsidian/scripts/` 아래의 자동화된 검증 스크립트를 실행하여 시스템 무결성을 스냅샷 검증한다.

| ID | 스크립트 | 검증 대상 |
|---|---|---|
| A1 | `test-absolute-paths.sh` | 모든 MD 파일의 내부 링크가 절대 경로인지 확인 |
| A2 | `test-memory-2layer.sh` | 30줄 초과 메모리 파일의 요약/archive 계층화 준수 확인 |
| A3 | `test-index-pointers.sh` | 7개 주요 인덱스 파일의 포인터 유효성 확인 |
| A4 | `test-safety-guards.sh` | 필수 안전장치(S1/S2/S5) 등록 여부 확인 |
| A5 | `test-claudian-consistency.sh` | 주요 가드 모드의 Claudian skip 로직 구현 확인 |
| A6 | `test-soft-hard-sync.sh` | 소프트 규칙(MD)과 하드 가드(JS)의 동기화 상태 확인 |
| A7 | `test-error-retrospective.sh` | ERROR 기록의 실제 규칙 반영 여부 확인 |

검증 결과는 `comprehensive-rule-audit.md`에 기록하고, FAIL 발생 시 즉시 교정한다.

---

## Phase 5: Stale 데이터 정리

### 5-1. pending-promotion.txt

```
1. Read `~/.claude/pending-promotion.txt`
2. 파일 존재 + 내용이 있으면:
   - 현재 Claude Code 세션이 아니므로 이전 세션의 잔류물
   - 미처리 항목이 유효하면 → promotion-log.md에 기록 후 삭제
   - 무효하면 → 삭제
```

### 5-2. session-signals.jsonl

```
1. Read `~/.claude/session-signals.jsonl`
2. 내용이 있으면:
   - 이전 세션의 미분석 시그널
   - 내용 분석 → promotion-log에 기록할 항목이 있으면 기록
   - 파일 초기화 (빈 파일로 Write)
```

### 5-2a. 시그널 유실 빈도 분석 (I1)

```
1. aggregate 결과의 orphanSessions 확인
2. orphanSessions > 0이면:
   - 유실 비율 = orphanSessions / (orphanSessions + unlock) 으로 추정
   - 10%+ → 비정상 종료 원인 조사
3. Phase 5-2에서 잔존 시그널을 이미 처리했으므로, 여기서는 빈도만 기록
```

**연관 Hook**: I1 (SessionStart 시그널 잔존 감지)

### 5-3. 플래그 파일 정리

```
1. 아래 파일 존재 확인 → 존재하면 삭제:
   - `~/.claude/.remote-session`
   - `~/.claude/.code-quality-injected`
   - `~/.claude/.pipeline-injected`
   - `~/.claude/.checklist-prior-injected` (H8-b)
   - `~/.claude/.hook-doc-reminded` (I4)
   - `~/.claude/.changelog-pending` (F2)
   - `~/.claude/.memory-index-reminded` (Q2)
   - `~/.claude/.progress-injected`
   - `~/.claude/.session-restore-needed`
```

---

## Phase 6: 보고

모든 감사 완료 후 사용자에게 보고. 전체 감사 시 3개 부분 감사 결과를 통합:

```markdown
## Claudian 정기 감사 보고 — {날짜}

### Hook 검증 (별도 보고 참조 또는 인라인)
- {hook 검증 감사 요약}

### 승격 감사 (별도 보고 참조 또는 인라인)
- {승격 감사 요약}

### 시스템 연결
- 전파 이력: {N}건 검증 ({N} 정상 / {N} 수정)
- CLAUDE.md 포인터: {N}건 검증 ({N} 정상 / {N} 수정)
- rules/ 포인터: {N}건 검증 ({N} 정상 / {N} 수정)
- docs 상호참조: {N}건 검증 ({N} 정상 / {N} 수정)

### 정리
- 시그널 유실 (I1): orphanSessions {N}건
- 삭제 파일: {목록}

### 다음 조치 필요 항목
- {있으면 나열}
```

---

## Phase 6.5: 프로세스/규칙 자기진단 + 개선 (자기강화감사)

감사 도구 자체의 결함을 먼저 수정한다.

### 6.5-1. 이전 감사 비교 + 실행 카운터 (2회차+)

1. Read `memory/audit/audit-history.md` → 이전 감사 결과
2. **실행 카운터 확인**: audit-history.md 상단의 `실행 횟수: N` 읽고 +1
   - N이 3의 배수 → 6.5-2에서 심층 다관점 분석 수행
3. 이번 감사 결과와 비교:
   - **재발 문제**: 이전 조치 불충분 → 프로세스/규칙 결함
   - **신규 문제**: 감사 체크리스트 누락 가능성
   - **해소 문제**: 조치 효과 확인
4. **promotion-log ERROR 수정 효과 확인**: promotion-log.md의 `규칙 반영: ✅` 항목 중 이전 감사 이후 추가된 것을 읽고, 수정된 규칙/코드가 실제로 효과가 있는지 확인 (데이터/테스트로 검증). 효과 부족 시 §6.5-3a로 재분류

### 6.5-2. 프로세스 결함 진단

#### 경량 진단 (매회)

| 질문 | Yes → 조치 |
|------|-----------|
| agent 테스트/피드백으로 드러난 미발견 문제? | 해당 Phase에 검사 항목 추가 |
| 판단 기준이 애매했던 항목? | 판단 기준 명확화 |
| 과도하게 시간 걸린 Phase? | 자동화(hook) 또는 병렬화 |
| Hook 효과성 50% 미만? | hook 재설계 또는 guard 강화 |
| 강제성 규칙 중 hook/guard 미적용? | hook-guard-review.md에 후보 추가 |
| inject 3회 연속 무시된 hook? | guard deny로 승격 |
| 준수율 L1 70% 미만인 hook? | inject 메시지 강화 → guard 승격 |
| 준수율 L3 승격 판단 불가 항목? | R3/d 조건 강화 |

#### 심층 다관점 분석 (3회마다)

| # | 관점 | 점검 내용 | 개선 출력 |
|---|------|----------|----------|
| 1 | **자동화율** | 수동 판단 Phase 비율 | hook/script 자동화 후보 |
| 2 | **정확도** | guard 오탐/미탐, inject 무시율 | 조건 조정, 패턴 추가 |
| 3 | **커버리지** | 놓치는 영역 | Phase/항목 추가 |
| 4 | **소요시간** | Phase별 소요 vs 예산 | 병렬화, 샘플링 |
| 5 | **코드 품질** | promotion-signal.js 복잡도 | 리팩토링 P3 |
| 6 | **교차 감사** | Phase 간 불일치 | 교차 검증 규칙 추가 |
| 7 | **스크립트 안정성** | 테스트 flaky | 스크립트 수정 |
| 8 | **데이터 추적** | 시그널→메트릭 경로 유실 | 파이프라인 보강 |
| 9 | **config 효과** | settings.json 변경 효과 | 불필요 hook 제거 |
| 10 | **규칙-코드 동기화** | rules/ vs 실제 코드 | 규칙 갱신 또는 코드 수정 |

### 6.5-3. 즉시 개선 실행

**6.5-3a. 발견 사항 분류 (필수 선행)**

모든 발견 사항에 대해 `self-improvement-loop.md §1` 분류를 수행한다:
1. 정탐/오탐/미적용/정탐-한계 판정
2. 자동 해결 가능성 판정: "agent가 정상 작업하며 데이터가 누적되면 다음 감사 시 자동 해결되는가?"
   - **Yes** → pending 등록 + 다음 감사에서 확인
   - **No** → 이 세션에서 즉시 수정 + `.audit-fix-pending.json`에 등록 (guard가 감사 보고 작성을 차단)
     - 등록 형식:
       ```json
       {"findings":[{"id":"I-N","desc":"설명","target":"수정대상파일","fixed":false}]}
       ```
     - 수정 완료 시 해당 항목 `"fixed": true` 갱신
     - 모든 항목 `fixed: true` → `.audit-fix-pending.json` 파일 삭제 → 감사 보고 진행 가능
3. 사용자 피드백 없이도 감사 자체에서 정탐/오탐 판단을 수행한다 — 사용자 확인을 기다리지 않음

**6.5-3b. 결함 유형별 수정**

| 결함 유형 | 수정 대상 |
|-----------|----------|
| 검사 항목 누락 | 해당 감사 파일에 항목 추가 |
| 판단 기준 모호 | 감사 파일 또는 규칙 파일 |
| 자동화 가능 | hook-guard-review.md H{N+1} 추가 |
| Hook 비효과 | promotion-signal.js 로직 수정 |
| 규칙 실행불가 | 규칙 파일 |
| 정탐-수정 발견 (자동 해결 불가) | self-improvement-loop §2 즉시 수정 |

### 6.5-4. 개선 체크리스트 기록

`~/.claude/pending-audit-improvements.md`에 기록:
- ID: `IMP-{번호}`, 우선순위: P1/P2/P3
- `[ ]` → `[x]` (효과 확인) / `[!]` (효과 부족) / `[~]` (wontfix)

| 등급 | 조건 | 처리 |
|------|------|------|
| P1 | guard/hook 오동작, 데이터 유실, **자동 해결 불가 정탐** | 같은 세션 즉시 수정 (6.5-3a에서 이미 수정 완료여야 함) |
| P2 | 커버리지 누락, 정확도 저하, **자동 해결 가능 정탐** | 다음 감사 전까지 (데이터 누적 → 자동 확인) |
| P3 | UX 개선, 문서 보완 | 여유 시 |

**주의**: P1 항목은 pending 등록 시점에 이미 6.5-3a를 통해 수정 완료 상태여야 한다. pending에 P1이 미수정 상태로 남아있으면 자기강화감사 위반.

### 6.5-5. 자기강화 사례 축적

`memory/audit/audit-history.md`에 기록:
```markdown
### 사례 {번호}: {제목} ({날짜})
- **발견**: {어떤 Phase에서 무엇을 발견}
- **원인**: {왜 기존 감사에서 놓쳤는가}
- **조치**: {프로세스/hook/규칙 어디를 수정했는가}
- **검증**: {E2E 테스트 결과}
```

### 6.5-6. 과거 사례 정리 기준

| 조건 | 행동 |
|------|------|
| 완전 해소 (3회 미재발 + 자동 방지) | 요약 1줄로 압축 |
| 부분 해소 (간헐 재발) | 유지, 재발 시 횟수 갱신 |
| 미해소 (재발 지속) | 유지 + 우선순위 상향 |
| 폐기 (환경 변화) | ~~취소선~~ + 사유 |

---

## Phase 6.6: 루프 완성도 자가 평가

| 루프 | 경로 | 자동화 수준 |
|------|------|-----------|
| 기록 루프 | agent 작업 → 시그널 → analyze → guard → 기록 | 완전 자동 |
| 승격 루프 | 기록 축적 → 감사 → 승격 → 전파 → 연결 | 반자동 |
| 준수 루프 | 승격 규칙 → agent 로드 → 행동 교정 | 자동/반자동 |
| 개선 루프 | 감사 결과 → 진단 → 수정 → 체크리스트 | 반자동 |
| 검증 루프 | 체크리스트 → Phase 0.5 확인 → 재개선 | hook/guard 강제 |

각 루프의 가장 약한 고리 식별 → 구조적 문제는 체크리스트에 기록.

---

## Phase 6.7: 감사 이력 축적 + 메트릭 집계

1. `memory/audit/audit-history.md` → 이번 감사 결과 행 추가 + 실행 카운터 +1
2. `memory/audit/hook-effectiveness.md` → hook 메트릭 반영
3. `hook-metrics.jsonl` → `node promotion-signal.js aggregate` 집계 후 초기화

### 6.7b. 감사 소요시간 기록

```
1. audit-history.md에 소요 기록: 전체 소요 + Phase별 무거운 항목
2. 3회차+ 심층 시 추세 비교: 증가 Phase → 자동화 후보, 감소 → 효과 확인
3. 시간 예산 초과 시 → 분할 가이드 참조
```

## 자동 강제 Hook/Guard

| Hook/Guard | 동작 | 상태 |
|-----------|------|------|
| AFG 감사 정탐-수정 guard | §6.5-3a 미수정 정탐 존재 시 감사 보고(audit-history/hook-effectiveness) 쓰기 차단 | ✅ phase-gate.js (프로젝트 전용) |
| H26 승격 대상 파일 검증 | promotion-log 승격/전파 파일 실제 존재 검증 | ✅ test-promotion-targets.sh |
| H27 규칙-Hook 동기화 | rules/ hook 테이블 ↔ JS 크로스체크 | ✅ test-rule-hook-sync.sh |
| H28 감사 체크리스트 연계 | pending [x] + ERROR → 다음 감사 확인 기준 연계 검증 | ✅ test-audit-checklist-carry.sh |
| audit-inject.js | 감사 전용 UserPromptSubmit inject — H3/H6/pending을 전역 inject와 독립 처리 | ✅ Obsidian settings.local.json |
