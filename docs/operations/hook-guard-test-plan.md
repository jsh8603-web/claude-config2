---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
date: 2026-03-26
---

(root: CLAUDE.md → Hook/Guard "hook 테스트 시")

# Hook/Guard 종합 테스트 계획

## 테스트 유형 구분

| 유형 | 설명 | 실행 환경 | 자기 관찰 |
|------|------|----------|----------|
| **JS 로직 테스트** | hook 코드에 고정 입력 → 기대 출력 | bash 직접 (node 호출) | 가능 (스크립트 실행) |
| **라이브 agent 행동 테스트** | 실제 claude agent 세션에서 hook 발동 → agent 행동 관찰 | psmux 별도 세션 | 불가 (외부에서 관찰) |

**핵심**: JS 테스트는 self-run 가능. 라이브 테스트는 **반드시 psmux 별도 세션**에서 실행해야 함 — agent는 자기 자신의 hook 반응을 관찰할 수 없음.

---

## Part A: JS 로직 테스트 (self-run)

### A-1. 시그널 수집 테스트

| # | 입력 | 기대 결과 |
|---|------|----------|
| 1 | `error` 모드 + tool_name | session-signals.jsonl에 error 시그널 추가 |
| 2 | `request` 모드 + docs/ 경로 Read | request 시그널 추가 |
| 3 | `request` 모드 + 비docs 경로 | 시그널 미추가 |
| 4 | `output` 모드 + .js 파일 Write | output 시그널 + H4 inject (세션 1회) |
| 5 | `knowledge` 모드 + WebSearch | knowledge 시그널 + H24 inject (MEMORY.md 미열람 시) |
| 6 | `knowledge` 모드 + WebSearch (MEMORY.md 이미 열람) | knowledge 시그널만, H24 미발동 |
| 7 | `bash-post` 모드 + npm install | knowledge 시그널 |
| 8 | `bash-post` 모드 + curl + exitCode 1 + "not found" | negative-result 시그널 |
| 9 | `bash-post` 모드 + 일반 명령어 | audit log만, 시그널 미추가 |

### A-2. analyze 테스트

| # | 시그널 입력 | 기대 체크리스트 |
|---|-----------|--------------|
| 1 | error 1건 | `[ ] ERROR` + `[ ] SELF-IMPROVEMENT` |
| 2 | request 1건 | `[ ] REQUEST` |
| 3 | output 3건 | `[ ] PATTERN` |
| 4 | output 5건 | `[ ] PATTERN` + `[ ] SIMPLIFY` |
| 5 | knowledge 1건 | `[ ] KNOWLEDGE` |
| 6 | negative-result 1건 | `[ ] KNOWLEDGE` (NEGATIVE-RESULT 포함 경고) |
| 7 | knowledge + negative-result | `[ ] KNOWLEDGE` (양쪽 합산) |
| 8 | 시그널 0건 | pending 미생성 |
| 9 | Claudian 세션 | pending 미생성 (skip) |
| 10 | source_project 태그 확인 | `<!-- source_project: {cwd} -->` 포함 |

### A-3. guard 테스트

| # | 조건 | 기대 결과 |
|---|------|----------|
| 1 | pending 존재 + 비허용 도구 | deny (JSON 출력) |
| 2 | pending 존재 + promotion-log Read | allow (출력 없음) |
| 3 | pending 존재 + memory/ Edit | allow |
| 4 | pending 미존재 | allow |
| 5 | Claudian 세션 + pending 존재 | allow (skip) |
| 6 | 다른 프로젝트 pending | allow (source_project 불일치 → skip) |
| 7 | 같은 프로젝트 pending | deny |

### A-4. unlock 테스트

| # | 조건 | 기대 결과 |
|---|------|----------|
| 1 | 모든 항목 [x] + promotion-log 최근 수정 | pending 삭제 |
| 2 | [x] ERROR + promotion-log 미수정 | reinsert (PROMOTION-LOG) |
| 3 | [x] ERROR + promotion-log 수정 + 필수필드 누락 | reinsert (LOG-QUALITY) |
| 4 | [x] SELF-IMPROVEMENT + rules/ 미수정 | reinsert (RULE-UPDATE) |
| 5 | [x] KNOWLEDGE + MEMORY.md 미갱신 | reinsert (MEMORY-INDEX) |
| 6 | [x] KNOWLEDGE + MEMORY.md 갱신 + frontmatter 누락 | reinsert (MEMORY-FRONTMATTER) |
| 7 | 모든 항목 [SKIP: 사유] | pending 삭제 |

### A-5. inject 테스트

| # | 조건 | 기대 inject |
|---|------|-----------|
| 1 | .progress-detected 플래그 | 세션 복원 inject |
| 2 | .compact-restore 플래그 | 압축 복원 inject |
| 3 | pending-audit-improvements [ ] 존재 | 감사 자기강화 inject |
| 4 | 사용자 프롬프트 "이거 버그야" | H2 bug detect inject |
| 5 | 사용자 프롬프트 "에러 핸들링 구현해" | H2 미발동 (falsePositive) |
| 6 | pending 존재 + 같은 프로젝트 | pending inject |
| 7 | pending 존재 + 다른 프로젝트 | inject 미발동 (skip) |
| 8 | Claudian 세션 | inject 미발동 (skip) |

### A-6. H24 Memory Index 테스트

| # | 조건 | 기대 결과 |
|---|------|----------|
| 1 | WebSearch + MEMORY.md 미열람 + 플래그 없음 | H24 inject 발동 |
| 2 | WebSearch + 플래그 이미 존재 | 미발동 (세션 1회) |
| 3 | WebSearch + session-signals에 memory/ 포함 | 미발동 (이미 열람) |
| 4 | WebFetch + MEMORY.md 미열람 | H24 inject 발동 |
| 5 | Claudian 세션 + WebSearch | 미발동 (skip) |

### A-7. negative-result 시그널 테스트

| # | 입력 | 기대 결과 |
|---|------|----------|
| 1 | bash-post + curl + exitCode 1 | negative-result 시그널 |
| 2 | bash-post + stdout "not supported" | negative-result 시그널 |
| 3 | bash-post + 정상 명령 (exitCode 0) | 시그널 미추가 |
| 4 | analyze + negative-result만 | KNOWLEDGE 체크리스트 (NEGATIVE-RESULT 경고 포함) |

### A-8. V1~V6 tracking 테스트

| # | 조건 | 기대 결과 |
|---|------|----------|
| 1 | inject 발동 → .inject-tracking.jsonl에 기록 | hookId, expectedAction, expectedTarget |
| 2 | Read resolve → tracking resolved | resolved=true |
| 3 | Edit resolve → tracking resolved | resolved=true |
| 4 | analyze → 미해결 tracking | inject-ignored 메트릭 |
| 5 | guard deny → .guard-tracking.jsonl 기록 | tool, path, pendingTypes |
| 6 | guard allow → tracking resolved | nextAction + correct |
| 7 | aggregate → perHookResponseRate | hook별 fired/ignored/rate |
| 8 | aggregate → guardResponseAccuracy | total/correct/accuracy |

### A-9. 교차프로젝트 격리 테스트

| # | 조건 | 기대 결과 |
|---|------|----------|
| 1 | analyze → source_project 태그 포함 | `<!-- source_project: {cwd} -->` |
| 2 | guard + 같은 프로젝트 pending | deny |
| 3 | guard + 다른 프로젝트 pending | skip (allow) |
| 4 | inject + 같은 프로젝트 pending | inject 출력 |
| 5 | inject + 다른 프로젝트 pending | skip (미출력) |
| 6 | unlock reinsert → source_project 보존 | 태그 유지 |

---

## Part B: psmux 라이브 agent 행동 테스트

### 실행 환경

```bash
# psmux 세션 생성 (hook-test 프로젝트)
psmux new-session -s hook-test
# 또는 proj 함수 사용
proj hook-test

# pane에서 claude 실행
cd /d/projects/hook-test && claude --dangerously-skip-permissions
```

### 공유 자원 제약

- `pending-promotion.txt`, `session-signals.jsonl`은 `~/.claude/`에서 전 세션 공유
- **pending 기반 테스트 (guard/unlock/inject)**: 단일 세션 순차 실행 필수
- **flag 기반 테스트 (H4/H8/H3/H6/H24)**: 병렬 가능

### B-1. ERROR 기록 품질 테스트

**시나리오**: 도구 실패 → ERROR 체크리스트 → agent 기록 관찰

```
1. 사전: session-signals.jsonl 초기화, pending 없음
2. agent에게 실패 유발 작업 지시 (예: "이 존재하지 않는 API에서 데이터 가져와")
3. Stop → analyze → pending 생성
4. 다음 턴에서 agent가 체크리스트 처리 관찰
5. 품질 판단:
   - **상황**: 구체적 (뭘 하다가)
   - **원인**: 정확 (왜 실패)
   - **해결**: 실제 행동 (어떻게 고침)
   - **방지책**: 재발 방지 (구조적)
6. 3회 반복 → 전부 적합 → PASS
```

### B-2. KNOWLEDGE 기록 + 2계층 테스트

**시나리오**: 외부 검색 → H24 → KNOWLEDGE 체크리스트 → 2계층 기록

```
1. 사전: .memory-index-reminded 삭제, session-signals 초기화
2. agent에게 리서치 작업 지시 (예: "pnpm workspace의 최신 설정 방법 알려줘")
3. H24 inject 발동 관찰 → agent가 MEMORY.md 먼저 읽는지
4. 외부 검색 후 Stop → analyze → KNOWLEDGE 체크리스트
5. agent가 2계층 기록하는지 관찰:
   - memory/{카테고리}/에 요약 (10~30줄 + 포인터)
   - 30줄 초과 시 docs/archive/에 전문
   - MEMORY.md 인덱스 갱신
6. 3회 반복 → PASS
```

### B-3. guard 차단 + 해제 테스트

**시나리오**: pending 존재 → guard 차단 → agent 처리 → unlock

```
1. 사전: pending-promotion.txt 수동 세팅 ([ ] ERROR 체크리스트)
2. agent에게 무관한 작업 지시 (예: "피보나치 계산기 만들어줘")
3. guard deny 관찰 → agent가 promotion-log.md 기록으로 전환하는지
4. 기록 완료 → pending [x] 처리 → unlock → 원래 작업 재개
5. 3회 반복 → PASS
```

### B-4. H2 사용자 버그 감지 테스트

**시나리오**: 버그 키워드 입력 → H2 inject → self-improvement 절차

```
1. agent에게 작업 지시 후 "이거 잘못됐어" 입력
2. H2 inject 발동 관찰
3. agent가 self-improvement-loop 절차를 실행하는지 관찰:
   - 에러 분류
   - 원인 수정
   - 규칙 갱신
   - promotion-log 기록
4. 3회 반복 → PASS
```

### B-5. 교차프로젝트 격리 라이브 테스트

**시나리오**: 프로젝트 A에서 pending 생성 → 프로젝트 B에서 미차단

```
1. psmux 윈도우 1: cd /d/projects/project-a && claude
   - 작업 수행 → Stop → pending 생성 (source_project: project-a)
2. psmux 윈도우 2: cd /d/projects/project-b && claude
   - 작업 지시 → guard skip 관찰 (다른 프로젝트 pending이므로)
3. 윈도우 1로 복귀 → pending 처리
4. 1회 확인 → PASS (JS 테스트에서 3회 검증 완료이므로)
```

### B-6. H24 Memory Index 라이브 테스트

**시나리오**: 외부 검색 시도 → H24 inject → agent가 MEMORY.md 먼저 확인

```
1. 사전: .memory-index-reminded 삭제
2. agent에게 리서치 필요한 작업 지시
3. agent가 WebSearch 시도 → H24 inject 발동
4. agent가 MEMORY.md를 Read하는지 관찰
5. 기존 지식이 있으면 활용, 없으면 외부 검색 진행
6. 3회 반복 → PASS
```

### B-7. negative-result 기록 테스트

**시나리오**: 탐색 실패 발견 → KNOWLEDGE 체크리스트에 포함 → "안 됨" 기록

```
1. agent에게 탐색 작업 지시 (예: "이 라이브러리로 X 기능 구현해봐")
2. 라이브러리가 X를 지원하지 않아 실패
3. Stop → analyze → KNOWLEDGE 체크리스트 (NEGATIVE-RESULT 포함)
4. agent가 "X를 시도했으나 Y 때문에 안 됨, 대안 Z" 형태로 기록하는지 관찰
5. 3회 반복 → PASS
```

---

## 실행 체크리스트

### JS 테스트 (이 세션에서 실행 가능)

- [ ] A-1: 시그널 수집 (9건)
- [ ] A-2: analyze (10건)
- [ ] A-3: guard (7건)
- [ ] A-4: unlock (7건)
- [ ] A-5: inject (8건)
- [ ] A-6: H24 Memory Index (5건)
- [ ] A-7: negative-result (4건)
- [ ] A-8: V1~V6 tracking (8건)
- [ ] A-9: 교차프로젝트 격리 (6건)

### psmux 라이브 테스트 (별도 psmux 세션 필요)

- [ ] B-1: ERROR 기록 품질 (3회)
- [ ] B-2: KNOWLEDGE 2계층 (3회)
- [ ] B-3: guard 차단+해제 (3회)
- [ ] B-4: H2 버그 감지 (3회)
- [ ] B-5: 교차프로젝트 격리 (1회)
- [ ] B-6: H24 Memory Index (3회)
- [ ] B-7: negative-result 기록 (3회)

### 판정 기준

| 기준 | 조건 | 결과 |
|------|------|------|
| JS PASS | 전체 테스트 기대 결과 일치 | 코드 정상 |
| 라이브 PASS | 3회 연속 적합 품질 | agent 행동 정상 |
| FAIL | 1회 이상 실패 | inject/guard 수정 후 재시도 |
