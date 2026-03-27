---
tags:
  - type/rule
  - domain/automation
  - load/always
---

(root: CLAUDE.md 자동 로드)

> **이 문서 수정 시 반드시 함께 갱신할 파일:**
>
> | # | 파일 | 갱신 내용 |
> |---|------|----------|
> | 1 | `~/.claude/docs/operations/hook-guard-review.md` §소속 규칙 | Hook/Guard 추가/수정 시 소속 규칙 요약 동기화 |
> | 2 | `~/.claude/docs/verification/comprehensive-rule-audit.md` | 감사 트리거 조건 변경 시 |
> | 3 | `~/.claude/docs/verification/audit-hook-verify.md` | 테스트 스크립트 추가 시 |

# File Standards — 파일 생성/수정 규칙

**적용 조건**: `~/.claude/` 하위 `.md` 파일을 생성하거나 수정할 때 항상.

## 핵심 규칙

1. **폴더 배치**: 아래 배치 기준표에 따라 올바른 폴더에 생성해야 한다.
2. **절대경로 링크**: 모든 내부 문서 참조는 반드시 `~/.claude/`로 시작하는 절대경로를 사용한다. (예: `[상세](~/.claude/docs/archive/xxx.md)`)
3. **YAML Frontmatter**: 모든 `.md` 파일은 `tags`, `date` 필드를 포함한 YAML 헤더를 가져야 한다.
4. **기록 의무**: 작업 중 발생한 에러, 유용한 요청, 신규 패턴은 반드시 `promotion-log.md`에 기록해야 한다.
5. **위반 인지 = 즉시 3단계**: 규칙 위반을 인지하면 (1) promotion-log ERROR 기록 (2) 위반된 규칙 Read→Edit 보강 (3) 수정 검증을 **같은 턴에** 완결해야 한다.

## 폴더 배치 기준표

| 폴더 | 용도 | 예시 |
|---|---|---|
| `rules/` | 시스템 전역 강제 규칙 | `file-standards.md`, `pc-tools.md` |
| `docs/domain/` | 특정 지식 도메인 상세 가이드 | `agent-task-api.md`, `domain-workflow.md` |
| `docs/patterns/` | 반복되는 코드/아키텍처 패턴 | `gate-guard-pattern.md`, `orchestrator.md` |
| `docs/operations/` | 시스템 운영 및 유지보수 절차 | `pipeline-discipline.md`, `self-improvement-loop.md` |
| `docs/verification/` | 감사 및 검증 기준·워크플로우 | `promotion-audit.md`, `audit-hook-verify.md` |
| `docs/archive/` | 긴 문서의 전체 내용 (요약본의 상세 버전) | `system-architecture-full.md` |
| `memory/` | 주제별 지식 메모리 (Read-only 위주) | `memory/infra/cloud-infrastructure.md` |

## [전역 인덱스 열람 및 기록 의무]

> [!CAUTION]
> **이 표는 시스템의 핵심 뼈대이다.** 에이전트는 아래 상황 발생 시 해당 인덱스를 반드시 열람(Read)하거나 기록(Write)해야 한다. 이를 어길 시 Guard(H29, H10-b)가 즉시 차단한다.

| 상황 (트리거) | Read 대상 인덱스 | Write 대상 |
|---------------|-----------------|------------|
| 에러 원인 파악, 디버깅, 도구 사용법 | `~/.claude/memory/MEMORY.md` | 새 해결법 발견 시 memory 파일 + MEMORY.md 행 추가 |
| 도메인 특화 작업 (엑셀, API 등) | `~/.claude/docs/domain/DOMAIN_INDEX.md` | 도메인 고유 제약/패턴 발견 시 |
| 시스템 설계, 아키텍처 패턴 | `~/.claude/docs/patterns/PATTERN_INDEX.md` | 신규 패턴 도출 시 |
| Hook/Guard 수정, 파이프라인 변경 | `~/.claude/docs/operations/OPERATIONS_INDEX.md` | 운영 절차 변경 시 |
| 감사, 테스트 스크립트 작성 | `~/.claude/docs/verification/VERIFICATION_INDEX.md` | 검증 절차 변경 시 |
| PC 도구 제어 (브라우저, GUI 등) | `~/.claude/docs/pc-tools/PC_TOOLS_INDEX.md` | 신규 PC 스킬 작성 시 |
| 스킬/워크플로우 사용, 서브에이전트 | `~/.claude/skills/SKILL_INDEX.md` | 신규 스킬 개발 시 |

**공통 원칙**:
- **Read**: 인덱스를 먼저 열람하여 기존 지식 존재 여부를 판단한 후 작업을 시작한다.
- **Write**: 인덱스 행 추가 + 상세 파일 생성을 **동시에** 수행한다 (반쪽짜리 기록 금지, H10-b 검증).
- 모든 포인터는 `~/.claude/...` 절대 경로를 사용한다.

## Promotion Log 규칙

`~/.claude/memory/promotion-log.md`에 기록하는 4가지 유형과 판정 기준:

| 유형 | 기록 기준 | SKIP 기준 |
|------|-----------|-----------|
| **ERROR** | 도구 호출 실패, 사용자 불만, 규칙 위반 | 테스트 의도적 에러, Claude API 일시 장애 |
| **REQUEST** | 사용자가 명시적으로 요청한 기능/변경 | 단순 질문, 확인 요청 |
| **PATTERN** | 반복되는 코드/작업 패턴 발견 | 1회성 임시 코드 |
| **KNOWLEDGE** | 새로운 해결법, API 사용법, 제약사항 | 프로젝트 특화 임시 정보 |

- **필수 필드**: 상황, 원인, 해결, 방지책 (각 20자 이상)
- **승격 기준**: 동일 유형 3회 반복 시 rules/docs/skills로 승격 검토
- **승격 카운트 자동 감지**: aggregate의 `guardEscalationCandidates`가 inject 3회+ hook을 자동 식별
- **화이트리스트 외 SKIP 시 H10-c 경고 발동**

## 메모리 2계층 구조

`~/.claude/memory/` 파일은 다음 2계층 구조를 따른다:

1. **원문** (memory/ 직접): 100줄 이하의 상세 내용
2. **전문** (docs/archive/): 100줄 초과 시 분리된 전체 버전

- 100줄 이하 파일은 원문만으로 충분 → archive 불필요
- 100줄 초과 파일은 반드시 `**전문**: ~/.claude/docs/archive/{name}-full.md` 포인터를 포함해야 한다
- MEMORY.md 인덱스에는 항목당 **3줄** 요약(핵심 사실 + 키워드)을 기재한다

## 프로젝트 메모리 정리 규칙

작업 완료 시 프로젝트 루트의 임시 메모리를 정리하는 4단계:

1. **분류**: 재사용 가능한 지식 vs 일회성 정보 구분
2. **승격**: 재사용 가능한 지식은 `~/.claude/memory/`로 이동 + MEMORY.md 인덱스 갱신
3. **정리**: 일회성 정보는 삭제 또는 프로젝트 내 archive로 이동
4. **검증**: MEMORY.md 인덱스와 실제 파일의 정합성 확인

## 이 규칙에서 파생된 Hook/Guard

| 영역 | Hook/Guard | 동작 |
|------|-----------|------|
| Promotion Log | H10-a promotion-log 수정 확인 | [x] 후 promotion-log.md 수정 여부 검증 (5분 내 mtime 체크) |
| Promotion Log | H10-c 기록 품질 검증 | 필수필드(상황/원인/해결/방지책) 존재·길이(20자)·간접참조 검사 |
| Promotion Log | H18 서브에이전트 가드 | 서브에이전트 결과에서 ERROR/KNOWLEDGE/PATTERN 파싱 |
| Promotion Log | H23 교차프로젝트 격리 | `source_project` 태그로 타 프로젝트 체크리스트 간섭 차단 |
| Promotion Log | H25 승격 규칙 확인 강제 | 세션 첫 요청 시 승격된 rules/docs/skills 목록 inject |
| Promotion Log | H26 승격 대상 파일 검증 | promotion-log 승격 대상 파일의 실제 존재 여부 자동 검증 |
| 자기 개선 | [H1 ERROR → self-improvement](~/.claude/docs/operations/self-improvement-loop.md) | Stop 시 ERROR 시그널 존재 시 자기개선 루프 강제 |
| 메모리 | H10 KNOWLEDGE→memory 검증 | memory 파일 생성 + [MEMORY.md](~/.claude/memory/MEMORY.md) 인덱스 갱신 검증 |
| 메모리 | H10-d memory frontmatter 검증 | memory/ 신규 파일에 YAML frontmatter + tags 존재 검증 |
| 메모리 | H24 Memory Index 리마인더 | WebSearch 전 [MEMORY.md](~/.claude/memory/MEMORY.md) 미열람 시 inject |
| Hook/Guard 문서 | H5-b hook 문서 리마인더 | hook 코드 수정 시 [hook-guard-review.md](~/.claude/docs/operations/hook-guard-review.md) 갱신 inject |
| Hook/Guard 문서 | H27 규칙-Hook 동기화 | rules/ hook 테이블 ↔ promotion-signal.js 크로스체크 |
| 감사 2축 | H19~H22, V1~V8 | 발동/행동 검증 인프라 (아래 상세) |
| 감사 2축 | H28 감사 체크리스트 연계 | pending [x] + ERROR → 다음 감사 확인 기준 연계 검증 (감사 스크립트) |
| 감사 2축 | V9 claudian-skip 메트릭 | guard에서 Claudian skip 시 cwd 기록 → 위장 세션 감지 (JS guard L456: logMetric) | ✅ |
| 전역인덱스 | H29 전역 인덱스 강제 | Agent 스폰, 시스템/도메인 파일 조작 시 관련 INDEX 사전 미열람 시 Tool 사용 차단 |
| 절대경로 | H30 상대경로 검출 | 모든 .md 파일에서 상대경로 참조 검출 (감사 스크립트) | ⚠️ **미구현** |
| 메모리 | H31 메모리 2계층 준수 | 30줄+ memory 파일의 요약+archive 포인터 검증 (`test-memory-2layer.js`) | ✅ |
| 전역인덱스 | H32 인덱스 포인터 무결성 | 7개 INDEX.md 포인터 → 파일 존재 검증 (`test-index-pointers.js`) | ✅ |
| (안전장치) | H33 안전장치 작동 확인 | S1/S2/S5 차단 동작 직접 테스트 (감사 스크립트) | ⚠️ **미구현** |
| (인프라) | H34 Claudian skip 일관성 | JS 모든 모드에 isClaudianSession 체크 존재 검증 (감사 스크립트) | ⚠️ **미구현** |
| Promotion Log | H36 ERROR 회고 검증 | ERROR 규칙반영 필드 → 파일 수정일시 대조 (`test-error-retrospective.js`) | ✅ |
| (인프라) | V10 reinsert-limit-hit | guardReinsert 3회 도달 시 logMetric 기록 (JS unlock L537) | ✅ |
| (인프라) | V11 timeoutWarnings | aggregate에서 timeout 임계값 초과 hook 자동 감지 (avg>100ms or max>4500ms) | ✅ |
| (인프라) | V12 simultaneousHooks | 동일 모드에서 3개+ hook 동시 발동 경합 logMetric 기록 | ✅ |

### Hook/Guard 감사 2축

감사는 두 관점으로 나뉜다:

| 축 | 질문 | 측정 수단 | 테스트 (Verification) |
|---|---|---|---|
| **발동 검증** | hook/guard가 조건 충족 시 적절히 발동하는가? | E2E 테스트 스크립트 | `test-audit-quality.sh`, `test-log-quality.sh` (3회 연속 PASS) |
| **행동 검증** | 발동 후 agent가 적절한 행동을 했는가? | inject tracking (`perHookResponseRate`) + guard tracking (`guardResponseAccuracy`) | `aggregate` 출력의 L1/L2/L3 지표 |

**행동 검증 인프라**:
- `.inject-tracking.jsonl`: inject 발동 시 expectedAction/Target 기록, Read/Edit 시 resolved 판정.
- `.guard-tracking.jsonl`: guard deny 시점의 상태와 이후 Agent의 수정 행동의 정합성 추적.
- `hook-metrics.jsonl`: 모든 발동(fire), 무시(ignored), 에러(error) 시그널의 타임스탬프 기록.

## 규칙 작성 가이드라인 (Claudian 감사 범위)

- 새로운 규칙을 작성할 때 다음 3원칙을 준수해야 함:
  1. **부정형 금지**: "~하지 마라" 대신 "A 대신 B를 하라"고 기술.
  2. **모호성 제거**: "권장한다", "필요 시" 대신 "X 상황이면 Y 하라"고 기술.
  3. **실행 가능성**: Claude Code가 실제로 수행할 수 있는 행동(파일 Read/Write, Bash 실행)만 지시.

## 태그 유지보수 (Claudian 감사 범위)

- Claude Code가 파일 생성 시 태그 자동 부여
- Claudian 정기 감사 시 보완 → `~/.claude/docs/verification/promotion-audit.md` Phase 4-1
