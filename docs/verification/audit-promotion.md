---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
date: 2026-03-26
---

(root: CLAUDE.md → 감사 wf "승격 감사")

# 승격 감사 — Promotion Log + 전파 + 품질

promotion-log.md 감사, 승격 판단, 상위 전파, 메모리 정합성, 규칙 품질을 검증한다.

> **마스터 문서**: `docs/verification/promotion-audit.md`
> **트리거**: `승격 리뷰` (audit-wf 스킬)

---

## Phase 0.5: 이전 개선 검증 (매 감사 첫 단계)

### 0.5-1. 개선 체크리스트 로드

1. Read `~/.claude/pending-audit-improvements.md`
2. `[ ]` 항목이 있으면 → 각 항목별 검증 실행
3. 파일이 없으면 → Phase 1로 직행

### 0.5-2. 개선 효과 검증

각 `[ ]` 항목에 대해:
1. **수정이 실제로 반영되었는가?** → 해당 파일 Read → 수정 내용 존재 확인
2. **수정이 의도대로 동작하는가?** → 가능하면 간단한 agent 테스트 1회
3. **정량적 효과 비교** → aggregate 지표 전후 대조:
   - reinsertRate 변화 / coverage.missing 수 변화 / guardAnalysis.totalDeny 변화 / performance avg/max 변화
4. 검증 성공 → `[x]` + 검증일 + 정량 비교 결과 1줄
5. 검증 실패/효과 부족 → `[!]` + 사유 기록

### 0.5-3. 미완료 처리

- 모든 항목 `[x]` → `pending-audit-improvements.md` 삭제 → Phase 1 진행
- `[!]` 항목 존재 → Phase 1~2 정상 진행 후 → 시스템 정리 감사에서 재개선

---

## Phase 1: Promotion Log 감사

### 1-1. 사전 준비

```
1. Read `~/.claude/memory/promotion-log.md`
2. error / request / pattern 테이블 확인
3. 각 테이블에서 "승격 컬럼 비어있고 횟수가 기준 이상"인 항목 → 대상 목록 작성
```

### 1-2. 승격 판단

| 유형 | 승격 대상 | 최소 횟수 | 판단 질문 |
|------|----------|----------|----------|
| error | rule | 2회 | 규칙으로 방지할 수 있는 구조적 실수인가? |
| request | doc (docs/domain/) | 2회 | 템플릿화하면 매번 절차를 찾지 않아도 되는가? |
| request | skill | 3회 | 다단계 에이전트 오케스트레이션이 필요한가? |
| pattern | skill | 3회 | 반복되는 복합 작업을 자동화할 수 있는가? |
| pattern | doc | 1회 | 재사용 가능한 지식/노하우인가? |

**실행 (대상 항목마다):**

1. 판단 질문에 "Yes"이면 승격:
   - `file-standards.md` 폴더 배치 기준에 따라 파일 생성 (`~/.claude/` 경로)
   - 해당 테이블 승격 컬럼에 `→ {type} ({파일명})` Edit
2. 승격 파일이 `rules/` 이외 위치면 → 연결 작업 필수:

| 승격 위치 | 연결 작업 |
|-----------|----------|
| `rules/` | 불필요 (자동 로드) |
| `docs/` | `CLAUDE.md` 상황별 참조 테이블에 행 추가 Edit |
| `docs/domain/` | `CLAUDE.md` Auto Triggers 또는 키워드 매칭에 행 추가 Edit |
| `skills/{name}/skill.md` | skill.md description에 트리거 키워드 포함 |

3. "No"이면 SKIP → 다음 항목

### 1-3. 메타 개선 (error 3회+)

error 테이블에서 **횟수 3 이상** 항목:

```
1. E{N} 상세 이력 전체 Read
2. 판단:
   - 개별 (각 회차가 다른 상황) → 추가 조치 없음
   - 구조적 (같은 근본 원인 반복) → 아래 실행
3. 구조적이면:
   - E{N} 상세에 `**메타 개선**: {근본 원인} → {개선 방향}` Edit
   - 사용자에게 보고
```

### 1-4. 로그 기록 품질 감사 (A1)

promotion-log.md 전체 항목을 스캔하여 필수필드 누락 항목을 식별한다.

```
1. Read promotion-log.md
2. 각 상세 섹션(E{N}, R{N}, P{N})에서 필수필드 존재 확인:
   - ERROR: **상황**:, **원인**:, **해결**:, **방지책**: (4개 모두)
   - REQUEST: **요청 원문**:, **고정 부분**:, **가변 부분**:, **실행 절차**: (4개 모두)
   - PATTERN: **작업 목적**:, **수행 단계**:, **사용 도구/파일**:, **핵심 노하우**: (4개 모두)
3. 누락 항목 → 보정 (직접 Edit) 또는 "보정 불가 (정보 없음)" 표시
```

**연관 Hook**: H10-c (unlock 품질 검증) — 실시간 방지. 이 Phase는 과거 기록 일괄 점검.

---

## Phase 2: 상위 전파

error 테이블에서 **횟수 2 이상 + 승격 컬럼 비어있는** 항목마다 실행.

### 2-1. 전파 가능 여부 판단

| # | 질문 | 행동 |
|---|------|------|
| 1 | 기존 `rules/` 파일이 이 에러를 커버하는가? | 부족하면 → 2-2 |
| 2 | 새 규칙으로 표현 가능한가? | 가능하면 → 2-2 |
| 3 | hook/guard로 자동 차단 가능한가? | 가능하면 → 2-3 |
| 4 | 위 모두 불가? | E{N}에 `**전파**: 불가 ({사유})` Edit |

전파 불가 기준: 외부 환경(API 변경), 비결정적 입력, 사전 예측 불가능.

### 2-2. 규칙 전파 (단계 3→1)

**원칙: rules/ 우선 전파** — 새 세션이 확실히 읽도록 rules/를 경유한다.

```
1. 전파 내용이 5줄 이하?
   → Yes: rules/ 기존 파일에 규칙 추가 Edit
   → No:  docs/{카테고리}/에 본문 Write + rules/ 기존 파일에 포인터 1줄 추가 Edit
2. promotion-log.md 전파 이력 테이블에 행 추가 Edit
3. E{N} 상세에 추가 Edit: **전파**: 단계 3→1: {파일}
```

### 2-3. hook 전파 (단계 3→2)

```
1. docs/operations/hook-guard-review.md Read
2. H{N} 후보 추가 Write/Edit (흐름, 참조 파일, 검증 방법)
3. promotion-log.md 전파 이력 테이블에 행 추가 Edit
4. E{N} 상세에 추가 Edit: **전파**: 단계 3→2: hook-guard-review.md H{N}
```

---

## Phase 3M: 메모리 + 품질 감사

### 3M-1. Memory 인덱스 정합성

```
1. Read `~/.claude/memory/MEMORY.md` → 링크 목록 추출
2. Glob `~/.claude/memory/**/*.md` → 실제 파일 목록
3. 비교:
   - MEMORY.md에 있지만 파일 없음 → 링크 삭제 Edit
   - 파일 있지만 MEMORY.md에 없음 → 링크 추가 Edit (MEMORY.md 자신과 promotion-log.md 제외)
```

### 3M-2. 2계층 메모리 준수 점검 (A10)

memory/ 파일이 2계층 구조(요약 + 전문 아카이브)를 준수하는지 검증한다.
리서치 카테고리는 인덱스 + 전문 파일 존재여부만 확인 (내용 열람 안함).

```
1. Glob `~/.claude/memory/**/*.md` → 전체 메모리 파일 목록 (MEMORY.md, promotion-log.md 제외)
2. 각 파일에 대해:
   a. 파일 줄 수 확인
   b. 30줄 초과 파일:
      - `**전문**:` 또는 `docs/archive/` 포인터 존재 확인 (Grep)
      - 포인터 없음 → 2계층 미준수 기록
   c. 포인터가 있으면:
      - 포인터 대상 docs/archive/ 파일 존재만 확인 (Glob, 내용 미열람)
      - 파일 미존재 → 전문 아카이브 누락 기록
3. 결과: 미준수 파일 목록 출력 → 가능하면 즉시 분리 또는 보고
```

**주의**: 리서치 파일은 내용 품질 열람 불가 — 존재여부만 검증

### 3M-3. 태그 감사

```
1. Glob `~/.claude/**/*.md` (hooks/ 제외)
2. 각 파일 Read → frontmatter 확인
3. 점검:
   - frontmatter 없음 / tags 없음 → file-standards.md 태그 3축 기준으로 부여 Edit
   - 미사용 domain 태그 (해당 파일 1개뿐) → 기존 태그로 병합 검토
   - 오타 → 수정 Edit
```

### 3M-4. 고아 파일 점검

```
1. Glob `~/.claude/docs/**/*.md` → 전체 docs 파일 목록
2. 각 파일에 대해:
   - Grep으로 파일명이 다른 파일(CLAUDE.md, rules/, docs/, hooks/)에서 참조되는지 확인
   - 어디서도 참조되지 않으면 → 고아 파일
3. 고아 파일: 유용하면 포인터 추가, 불필요하면 삭제
```

### 3M-5. 규칙 실행 가능성

```
1. Glob `~/.claude/rules/*.md` + `~/.claude/docs/operations/*.md`
2. 각 파일 Read → 지시사항 추출
3. Claude Code가 실제 보유 도구로 수행 가능한가? 불가능 항목 → 수정 또는 보고
```

---

## 보고 템플릿

```markdown
## 승격 감사 보고 — {날짜}

### Phase 0.5: 이전 개선
- 검증: {N}건 ([x] {N} / [!] {N})

### Phase 1: Promotion Log
- 승격: {N}건 실행 / {N}건 SKIP
- 메타 개선: {N}건
- 로그 품질 (A1): 필수필드 누락 {N}건 보정

### Phase 2: 상위 전파
- 규칙 전파: {N}건 (rules/ {N}건, docs/+포인터 {N}건)
- hook 전파: {N}건
- 전파 불가: {N}건

### Phase 3M: 메모리 + 품질
- Memory 인덱스: {N}건 ({N} 추가 / {N} 삭제)
- 2계층 준수 (A10): 미준수 {N}건, 아카이브 누락 {N}건
- 태그: {N}건 수정
- 고아 파일: {N}건
- 실행 불가 규칙: {N}건

### 다음 조치 필요 항목
- {있으면 나열}
```
