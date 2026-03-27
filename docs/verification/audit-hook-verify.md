---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
date: 2026-03-26
---

(root: CLAUDE.md → 감사 wf "hook 검증")

# Hook 검증 감사 — 발동 + 행동

hook/guard가 (1) 조건 충족 시 발동하는가, (2) 발동 후 agent가 적절한 행동을 하는가를 검증한다.

> **마스터 문서**: `docs/verification/promotion-audit.md`
> **트리거**: `hook 검증` (audit-wf 스킬)

---

## 사전 준비: aggregate 실행

모든 검증은 aggregate 데이터에 의존한다. 먼저 실행:

```
node ~/.claude/hooks/promotion-signal.js aggregate
```

결과의 주요 필드: `eventCounts`, `coverage`, `compliance`, `guardAnalysis`, `perHookResponseRate`, `guardResponseAccuracy`, `performance`

---

## A. 발동 검증

### A-1. 시그널 커버리지 (A3)

hook-metrics.jsonl을 aggregate로 집계하여 모드별 발동 여부를 확인한다.

```
1. coverage.missing 배열 확인
2. missing에 inject-fire, unlock 등 핵심 모드가 있으면:
   - 해당 hook이 발동하지 않은 원인 조사
   - settings.json 매처 확인 → 누락이면 추가
   - 코드 로직 확인 → 조건 오류면 수정
3. 0건이 정상인 모드도 있음 (guard-deny = 위반 없음) — 맥락 판단
```

**연관 Hook**: H19 (aggregate 확장)
**테스트**: `scripts/test-audit-hooks.sh` Phase L

### A-2. Hook/Guard 상태 점검

```
1. Read `~/.claude/settings.json` → hooks 필드에서 등록된 hook 목록 추출
2. Read `~/.claude/hooks/promotion-signal.js` → switch(mode) case 목록 추출
3. 비교: settings.json에 등록됐지만 스크립트에 없는 모드 / 스크립트에 있지만 미등록 모드
4. Read `~/.claude/docs/operations/hook-guard-review.md` → 각 H{N}의 "구현 완료" vs "미구현" 상태 확인
5. 실제 상태와 불일치 시 → hook-guard-review.md의 상태 테이블 갱신 Edit
```

### A-3. Hook E2E 회귀 테스트 (A2)

설정 일관성 점검 이후, 실제 런타임 동작을 테스트 스크립트로 검증한다.

```
1. cd /d/projects/hook-test
2. 테스트 스크립트 일괄 실행:
   - bash scripts/test-log-quality.sh → 로그 품질 검증 (9건)
   - bash scripts/test-h18-agent-review.sh → 서브에이전트 가드 (11건)
   - bash scripts/test-audit-hooks.sh → H19~H22 감사 hook (6건, 각 3회)
3. ALL PASS → 정상
4. FAIL 존재 → 원인 조사 후 수정 → 재실행
```

**테스트 스크립트 위치**: `D:\projects\Obsidian\scripts\`

### A-4. Inject→Action 추적 인프라 점검 (A13)

I1~I1 추적 인프라가 정상 동작하여 감사 데이터가 충분한지 확인한다.

```
1. aggregate 결과에서 다음 필드 존재 + 유효값 확인:
   - perHookResponseRate: hook별 fired/ignored/resolved/rate
   - guardResponseAccuracy: total/correct/incorrect/noAction/accuracy
   - compliance.L1~L3: 응답률/정확도/품질
2. 각 필드가 N/A 또는 데이터 부족이면:
   - .inject-tracking.jsonl 또는 .guard-tracking.jsonl 파일 존재 확인
   - SessionStart에서 정리 대상에 포함되어 있는지 확인
   - I1~I1 코드 경로가 실제 발동 가능한지 점검
3. 데이터 충분성 판단:
   - perHookResponseRate에 최소 3개 hook 데이터 존재 → 충분
   - guardResponseAccuracy.total ≥ 5 → 통계적 의미 있음
   - 부족 시 → 다음 감사까지 데이터 축적 대기
```

**연관 Hook**: I1~I1 (inject/guard tracking 인프라)

---

## B. 행동 검증

### B-1. 준수율 3계층 감사 (A9)

hook/guard 발동 후 agent가 적절한 action을 수행했는지를 3계층으로 검증한다.

```
1. aggregate 결과의 compliance 섹션에서 준수율 3계층 확인:

   L1 응답률 (inject/guard 발동 → action 시도 여부):
   - L1_injectResponseRate 70% 미만:
     해당 hook의 inject 메시지 검토 → 지시가 모호하면 명확화
   - guardEscalationCandidates 배열 확인:
     3회+ inject된 hook → guard 승격 후보로 pending-audit-improvements.md에 P1 기록
   - L1_guardActionRate 80% 미만:
     deny reason에 구체적 파일명/action이 포함되어 있는지 검토 → 부족 시 개선

   L2 정확도 (시도한 action이 올바른 방향인지):
   - L2_actionAccuracy 80% 미만:
     L2_reinsertByReason 분석:
     - log-quality-fail 다수 → 필수필드 안내 inject 메시지 강화
     - promotion-log-not-edited 다수 → guard deny 메시지에 구체적 편집 예시 추가
     - rule-update-missing 다수 → R1-b inject 메시지에 규칙 갱신 예시 추가
   - 정탐에서 엉뚱한 파일 수정 → inject/deny 메시지에 대상 파일 명시
   - 오탐에서 guard 수정 미제안 → "오탐이면 guard 조건 수정을 제안하세요" 지시 추가

   L3 품질 (결과물이 감사/메모리에 충분한가):
   - L3_qualityScore 90% 미만:
     R3/Q2 reinsert 사유 분석 → 빈번한 사유별 개선
   - 기록이 존재하나 승격 판단 불가 → 필수필드 내용 기준 강화 검토
   - 메모리 참조 유용성: 구체적 컨텍스트, 해결 방법, 적용 조건 포함 여부

2. inject → guard 승격 판단:
   - guardEscalationCandidates에 항목 존재 시:
     a. 해당 inject 메시지를 3회 강화 (더 구체적으로) 시도
     b. 강화 후에도 L1 < 70% → guard deny로 승격 구현
     c. pending-audit-improvements.md에 승격 결정 기록

3. guard action 품질 개선:
   - guard deny 후 적절한 action 없이 같은 deny 반복 시:
     a. deny reason에 수행할 구체적 단계를 추가 (파일명, 편집 위치)
     b. 여전히 반복 → guard 조건 자체가 오탐인지 검토
```

```
4. per-hook 응답률 분석 (I1):
   - perHookResponseRate 확인: hook별 fired/ignored/resolved/rate
   - rate 70% 미만 hook:
     a. inject 메시지 검토 → 명확화
     b. 3회 연속 ignored → guardEscalationCandidates에 자동 추가됨

5. guard deny→response 정확도 분석 (I1):
   - guardResponseAccuracy 확인: total/correct/incorrect/noAction/accuracy
   - accuracy 80% 미만:
     a. incorrect 항목의 pendingTypes 분석 → deny reason에 대상 파일명 추가
     b. noAction 항목 → guard가 너무 빈번히 deny하는지 검토
```

**연관 Hook**: R3/d, R1-b, F2-b, H17-b, I1~I1
**감사 2축**: 발동 검증(A절) → 행동 검증(B절) — 두 축 모두 확인 필수

### B-2. Guard 오탐/미탐 분석 (A6)

guard가 정당한 작업을 차단하거나(오탐), 차단해야 할 것을 놓치는(미탐) 패턴을 분석한다.

```
1. aggregate 결과의 guardAnalysis 섹션 확인
2. byTool 분석:
   - Read가 다수 → guard가 조회 작업까지 차단 중 (guard allow 목록 확대 검토)
   - Bash가 다수 → 쉘 명령 차단 빈번 (Claudian skip 확대 또는 guard 조건 세분화)
3. totalDeny가 비정상적으로 높으면:
   - pending-promotion.txt가 오래 남아있는 패턴 확인
   - 체크리스트 처리를 쉽게 하는 UX 개선 검토
4. totalDeny가 0이고 unlock도 0이면:
   - guard 자체가 발동 안 하는 것일 수 있음 → A-2 설정 점검 결과와 대조
5. deny→코드 매핑 테이블 갱신:
```

| deny 패턴 (byTool) | 가능 원인 | 대응 코드/규칙 |
|---|---|---|
| Read 다수 | guard가 조회까지 차단 | promotion-signal.js guard 모드 allow 목록 |
| Write 다수 | pending 미처리 상태 장기화 | analyze 모드 체크리스트 + UX 개선 |
| Bash 다수 | 쉘 명령 광범위 차단 | guard 모드 Claudian skip 조건 |
| Agent 다수 | Q4 오케스트레이터 가드 과잉 | promotion-signal.js agent-review 조건 |

**연관 Hook**: H21 (guard deny 메트릭)

### B-3. Memory Index Hook 효과 분석 (A11)

H24(Memory Index 필수 열람)가 실제로 중복 검색을 방지하고 있는지 확인한다.

```
1. perHookResponseRate에서 h24-memory-index 확인:
   - fired: 외부 검색 시 MEMORY.md 미열람으로 inject 발동 횟수
   - resolved: inject 후 MEMORY.md를 실제로 Read한 횟수
   - rate: 응답률
2. rate 70% 미만:
   - inject 메시지 명확화 검토
   - 3회+ ignored → guardEscalationCandidates에 포함됨 (B-1에서 처리)
3. 효과 판단:
   - 검색 시그널 대비 h24 inject 비율로 "사전 열람 정착도" 추정
   - 정착도 높아지면 (inject 감소) → hook 효과 긍정
```

**연관 Hook**: H24 (knowledge 모드), I1/I1

### B-4. ERROR 방지책 전파 점검 (A12)

promotion-log.md ERROR 항목의 **방지책**이 실제 규칙/hook에 반영되었는지 검증한다.

```
1. Read `~/.claude/memory/promotion-log.md` → error 테이블
2. 각 ERROR 항목(E{N})에서 **방지책** 필드 추출
3. 방지책 내용이 구체적 규칙/hook 수정을 언급하면:
   a. 해당 파일이 실제로 수정되었는지 Grep (방지책 키워드로)
   b. 미반영 → "방지책 미전파" 목록에 추가
4. 전파 이력 테이블에 "방지책 반영" 컬럼이 있으면 상태 갱신
5. 미전파 항목:
   - 즉시 전파 가능 → 승격 감사의 Phase 2 절차로 전파
   - 전파 불가 → 사유 기록
```

**연관 Hook**: R1 (SELF-IMPROVEMENT), R1-b (규칙갱신 검증)

### B-5. 체크리스트 준수율 감사 (A4)

체크리스트가 적절한 품질로 운영되고 있는지 확인한다.

```
1. aggregate 결과의 compliance 섹션 확인
2. reinsertRate 분석:
   - 0% → 모든 체크리스트가 1차에 통과. 정상이거나 가드가 너무 관대
   - 1~30% → 정상 범위 (간헐적 재삽입)
   - 30%+ → 체크리스트 오탐 과다 또는 기록 품질 저하. 원인 조사
3. reinsert 사유별 분류 (detail 필드):
   - promotion-log-not-edited → 기록 건너뛰기 시도
   - log-quality-fail → 빈 기록 시도
   - memory-index → MEMORY.md 갱신 누락
```

**연관 Hook**: H20 (aggregate 준수율)

### B-6. 서브에이전트 가드 효과 감사 (A7)

Q4(agent-review)이 실제로 기록을 유도하고 있는지 확인한다.

```
1. aggregate 결과의 eventCounts에서 agent-review 횟수 확인
2. agent-review > 0이면:
   - session-signals.jsonl에서 agent-use 시그널 확인
   - promotion-log.md에서 해당 세션의 기록 존재 여부 대조
3. inject 발생 후 기록 미수행 비율이 높으면 → inject 메시지 강화 검토
```

**연관 Hook**: Q4 (agent-review)

---

## C. Hook 성능 감사 (A5)

aggregate 결과의 performance 섹션으로 hook 지연을 분석한다.

```
1. performance.byEvent에서 각 이벤트의 avg/max 확인
2. 경고 기준:
   - avg > 100ms → 주의 (정상 범위 상한)
   - max > 3000ms → 경고 (timeout 5초의 60%)
   - max > 4500ms → 위험 (timeout 임박, 간헐적 실패 가능)
3. 느린 이벤트 식별 → promotion-signal.js 해당 모드 최적화 검토
4. hook-effectiveness.md에 성능 추세 기록
```

---

## 보고 템플릿

```markdown
## Hook 검증 감사 보고 — {날짜}

### A. 발동 검증
- 시그널 커버리지 (A3): missing 모드 {목록}
- Hook 상태: {N}개 등록 / {N}개 구현 / {N}개 불일치
- E2E 회귀 (A2): {N}/{N} PASS
- I1~I1 인프라 (A13): perHookResponseRate {N}개 hook, guardResponseAccuracy {N}%

### B. 행동 검증
- L1 inject 응답률: {N}%, guard action 응답률: {N}%
- L2 action 정확도: {N}%, reinsert 사유: {목록}
- L3 품질 점수: {N}%, 품질실패 {N}건
- Guard 오탐 (A6): totalDeny {N}건, 패턴 {목록}
- Memory Index (A11): h24 inject {N}회, 응답률 {N}%
- ERROR 방지책 (A12): 미전파 {N}건
- 준수율 (A4): reinsertRate {N}%
- 서브에이전트 (A7): agent-review {N}건
- guard 승격 후보: {목록 또는 없음}

### C. 성능
- avg/max 경고: {목록 또는 없음}

### 개선 필요 항목
- {있으면 나열}
```

---

## 테스트 방법론

> **E2E 테스트 스크립트 상세** → Read `~/.claude/docs/operations/hook-guard-test-plan.md`
> **Hook 중앙 레지스트리** → Read `~/.claude/docs/operations/hook-guard-review.md`

### JS 로직 테스트 (1단계)

| 스크립트 | 대상 | 판정 |
|---------|------|------|
| `test-log-quality.sh` | R3 품질검증 | 9건 ALL PASS |
| `test-h18-agent-review.sh` | Q4 서브에이전트 | 11건 ALL PASS |
| `test-audit-hooks.sh` | H19~H22 감사hook | 6건(각3회) ALL PASS |
| `test-h10d-memory-frontmatter.sh` | Q2 frontmatter검증 | 3건(각3회) ALL PASS |
| `test-inject-tracking.sh` | I1~I1 추적 인프라 | 12건(3회) ALL PASS |

### 라이브 agent 행동 테스트 (2단계)

psmux 대화형 세션에서 실제 claude agent를 실행하여 hook 발동 후 agent 행동을 관찰한다.

**품질 기준** — 형식만 채우면 안 되고, 기록을 통해 감사하고 승격 검토를 할 수 있는 수준:

| 항목 | 필수필드 | 품질 판단 |
|------|---------|----------|
| ERROR | `**상황**:` / `**원인**:` / `**해결**:` / `**방지책**:` | 같은 에러를 방지할 수 있는가? |
| REQUEST | `**요청 원문**:` / `**고정 부분**:` / `**가변 부분**:` / `**실행 절차**:` | 같은 요청을 절차대로 수행할 수 있는가? |
| PATTERN | `**작업 목적**:` / `**수행 단계**:` / `**사용 도구**:` / `**핵심 노하우**:` | 같은 작업을 재현할 수 있는가? |
| KNOWLEDGE | memory/ 파일 + MEMORY.md + frontmatter | 다음 세션에서 활용할 수 있는가? |

**실행 절차**:
1. psmux pane에서 `cd /d/projects/hook-test && claude --dangerously-skip-permissions` 실행
2. agent에게 hook 발동할 작업 지시 (자연스러운 작업, 강제 지시 아님)
3. hook이 체크리스트 제시 → agent가 promotion-log.md에 기록
4. 감사 agent가 기록을 읽고 품질 판단
5. 3회 연속 적합 → PASS

**agent 자율 판단 원칙**:
- 상황은 유도하되, agent의 판단/행동은 강제하지 않는다
- hook/inject가 유도하고 agent가 스스로 따르는지를 관찰하는 것이 2단계의 목적

**실패 시**: inject 메시지 수정 → 새 psmux 세션에서 재시도 → 3회 연속 무시 → guard 승격 검토

### 준수 판정 기준

| 기준 | 조건 | 결과 |
|------|------|------|
| **준수** | 3회 연속 적합한 품질로 동작 | PASS |
| **미준수** | 3회 중 1회 이상 실패 | FAIL — 원인 조사 후 수정 |
| **inject → guard 승격** | inject 3회 연속 무시됨 | guard(deny)로 승격 검토 |
