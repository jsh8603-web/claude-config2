---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
date: 2026-03-27
---

(root: CLAUDE.md → verification "전역 규칙 종합 감사")

> **이 문서 수정 시 반드시 함께 갱신할 파일:**
>
> | # | 파일 | 갱신 내용 |
> |---|------|----------|
> | 1 | `~/.claude/docs/verification/VERIFICATION_INDEX.md` | 설명 변경 시 테이블 행 동기화 |
> | 2 | `~/.claude/rules/file-standards.md` §전역 인덱스 의무 표 | 감사 트리거 조건 변경 시 |

# 전역 규칙 종합 감사 (Comprehensive Rule Audit)

**트리거**: 사용자가 "규칙 감사", "전체 규칙 점검", "흐름 검토" 등을 요청했을 때, 또는 에이전트가 코어 시스템(hooks, guards, rules, indexes)을 신설·수정한 직후.

이 문서는 시스템의 **모든 레이어**(자동 로드 규칙 → 운영 절차 → 지식 인덱스 → 훅/가드 코드 → 사용자 메시지)를 관통하여, "규칙이 읽히고 → 행동이 강제되고 → 결과가 기록되고 → 포인터가 끊김 없이 다음 문서로 이어지는" 흐름의 무결성을 점검하는 **실행 가능한 감사 절차**이다.

> **대원칙**: 에이전트는 규칙을 읽고 작업하더라도, 실행 중에 규칙의 세부 사항을 망각하거나 자의적으로 건너뛴다. 따라서 이 감사는 "규칙을 다시 상기시키는" 역할도 겸한다.

---

## 🏛️ 감사 전 필수 숙지: 4대 핵심 뼈대 (Core Architectural Pillars)

감사를 시작하기 전, 에이전트는 본 시스템을 지탱하는 4대 핵심 뼈대를 먼저 숙지해야 한다. 이 중 하나라도 무너지면 나머지 모든 규칙이 공중에 뜬다.

1. **전역 인덱스 + 쌍발 기록 체계 (Universal Index & Dual-Record System)**
   - **구성**: 7개 카테고리(`SKILL, DOMAIN, PATTERN, OPERATIONS, VERIFICATION, PC_TOOLS, MEMORY`)의 중앙 목차 INDEX.md + 상세 파일.
   - **유지 원칙**: 모든 지식은 반드시 인덱스에 절대 경로 포인터로 등재되어야 한다. 인덱스만 갱신하거나 상세 파일만 갱신하는 반쪽짜리 기록은 물리적으로 차단된다(쌍발 검증). 새 카테고리가 필요하면 독단적으로 만들지 말고 기존 인덱스에 먼저 목차화하라.
2. **절대 경로 포인터 체인 (Absolute Path Pointer Chain)**
   - **구성**: `file-standards.md` §핵심 규칙 2항 + 모든 문서의 `(root: 도달 경로)` breadcrumb + "이 문서 수정 시 함께 갱신할 파일" 헤더.
   - **유지 원칙**: 모든 문서 간 참조는 `~/.claude/...` 절대 경로를 사용한다. 상대 경로는 에이전트 작업 디렉토리에 따라 끊어진다. 포인터를 따라갔을 때 "행동 지시가 없는 막다른 길"이 발견되면 그것은 시스템의 단절이다.
3. **강제 통제 메커니즘 (Enforcement Mechanism)**
   - **구성**: Guard(도구 사용 시 사전 조건 미달이면 차단) + Inject(사용자 의도를 감지하여 선제적으로 지침 주입) + 지식 부과(작업 종료 시 문서화 체크리스트 강제).
   - **유지 원칙**: 단순 파일 접근만 막는 것은 나약한 통제다. 에이전트의 **행동과 의도 자체**를 낚아채어 통제해야 한다. 새 도메인/도구 도입 시 키워드 리스트와 트리거 조건을 즉시 확장하라.
4. **자기 개선 피드백 순환 (Self-Improvement Feedback Loop)**
   - **구성**: 시그널 수집 → 체크리스트 → promotion-log 기록 → self-improvement-loop(분류→수정→규칙갱신→검증) → 승격.
   - **유지 원칙**: 에러 발생 → 기록 → 규칙 수정 → 검증의 순환이 **같은 턴에서** 완결되어야 한다. "인정합니다"만 말하고 규칙 수정을 안 하는 것은 추가 위반이며, 기록만 하고 자기 개선을 안 하는 것도 미완결이다.

---

## Phase 1: 진입점으로부터의 흐름 도달성 검증 (Entry-to-Action Flow Reachability)

### **[최우선 절대 원칙] 축약 금지 및 구체성 강화**
1. **절대 축약 금지**: 어떤 지침이나 세부 정보(스크립트 명칭, 메트릭 이름 등)도 간소화하거나 생략하지 않는다.
2. **참조 보존**: 기존의 참조 링크나 파일명은 존재하지 않는다고 100% 확신하지 않는 이상 절대 지우지 않는다.
3. **행동 강화**: 에이전트가 해야 하는 행동은 더 구체적으로 강화하는 목적이 아니면 함부로 수정하지 않는다.
4. **연결 고리 보호**: 문서 간 연결고리를 약화가 아니라 강화시키는 방향으로만 수정하며, 구조 변경 시 전체 시스템에 미칠 영향을 사전에 판단한다.

### 세부 검증 항목 (Trace)

1. **에러 발생 시나리오**: `CLAUDE.md` → `file-standards.md` §Promotion Log → "ERROR 기록 판정" → `self-improvement-loop.md` §1~4 → **최종 행동: 분류→수정→규칙갱신→기록**에 도달하는가?
2. **새 지식 획득 시나리오**: `CLAUDE.md` → `file-standards.md` §전역 인덱스 의무 표 → "KNOWLEDGE Write 트리거" → **최종 행동: [인덱스 갱신 + 상세 파일 동시 생성]**이 절대 경로와 함께 명시되어 있는가?
3. **훅/가드 수정 시나리오**: `CLAUDE.md` → `file-standards.md` §Hook/Guard 문서 규칙 → `hook-guard-review.md` → `hook-architecture-guide.md` → **최종 행동: 8개 항목 준수 확인 + 레지스트리 등재 + 역참조 동기화**에 도달하는가?
4. **코드 작업 시나리오**: `CLAUDE.md` → pipeline-discipline 트리거 → `pipeline-discipline.md` §1~2 → **최종 행동: progress.md 생성 → 체크리스트 선행 → Phase 게이트**에 도달하는가?
5. **도메인 특화 작업 시나리오**: `CLAUDE.md` → `file-standards.md` 인덱스 의무 표 → `DOMAIN_INDEX.md` → domain 상세 문서(예: `excel-powerbi.md`) → **최종 행동: 도메인 고유 제약/API 패턴에 따라 코드 작성**에 도달하는가?
6. **멀티에이전트/스킬 기동 시나리오**: → `SKILL_INDEX.md` → `skills/{name}/skill.md` → **최종 행동: 스킬 절차대로 서브에이전트 스포닝**에 도달하는가?
7. **원격 세션 시나리오**: `CLAUDE.md` → `remote-session.md`(auto-load) → **최종 행동: Plan Mode 대신 대화 보고 + 승인 후 plan.md 기록**에 도달하는가?
8. **규칙 위반 지적 시나리오**: 사용자가 "규칙 어겼어/위반했어"라고 지적 → `file-standards.md` §위반 인지 = 즉시 3단계 → **최종 행동: (1) promotion-log ERROR 기록 (2) 위반된 규칙 Read→Edit (3) 검증**에 도달하는가?
9. **감사 작업 시나리오**: Obsidian `CLAUDE.md` → Auto Triggers §"감사 wf" → `audit-wf` 순차 실행 → **최종 행동: 승격감사 + hook검증 + 시스템점검**에 도달하는가?
10. **절대 경로 일관성**: 위 추적 과정에서 만나는 모든 포인터가 `~/.claude/...` 형태의 절대 경로이며, 상대 경로로 인해 흐름이 끊기는 지점이 없는가?
11. **원격 세션 psmux 접두사**: `psmux` 감지 → `remote-session.md` 규칙 적용 → **최종 행동: UI 차단 안내 + 대화형 계획 수립 + plan.md 기록**에 도달하는가?

---

## Phase 2: 인덱스 트리거 발동 시 행동 가능한 지식에 도달하는가? (Index Trigger-to-Knowledge Reachability)

1. **트리거 시나리오별 추적**: `file-standards.md` 테이블의 각 Read 트리거 상황을 하나씩 시뮬레이션한다. 예: "에러 해결법이 필요한 상황" → `MEMORY.md` → 관련 키워드 항목 발견 → 요약 파일 Read → `**전문**: ~/.claude/docs/archive/xxx-full.md` 포인터 → 상세 파일 도달.
2. **Write 트리거 경로 추적**: 각 Write 트리거 상황에서, 에이전트가 [인덱스 행 추가 + 상세 파일 생성]을 **동시에** 하도록 지시가 절대 경로와 함께 명확한가?
3. **트리거 빈틈 점검**: 실제 작업에서 발생할 수 있는 상황이 테이블의 어떤 행에도 해당하지 않는 사각지대가 없는가?
4. **메모리 2계층 구조 전수 검증**: 모든 `~/.claude/memory/` 요약 파일에 archive 포인터가 있으며, 해당 파일이 실제로 존재하는가? (30줄 이하 예외 기준 준수 확인)
5. **인덱스 내 끊어진 포인터**: 각 인덱스에 등재된 절대 경로 포인터가 가리키는 파일이 실제로 존재하는가?
6. **프로젝트 메모리 정리 규칙 준수**: `file-standards.md` §프로젝트 메모리의 "완료 시 필수 행동" 4단계가 명시되어 있는가?

---

## Phase 3: 운영 절차 문서의 분기 판단 명확성 (Operational Branch Decision Clarity)

1. **self-improvement-loop.md — 4분류 분기 명확성**: 오탐 / 정탐-수정 / 정탐-한계 / 미적용 중 어디에 해당하는지 의사결정 트리가 명확한가?
2. **pipeline-discipline.md — 이슈 3분류 분기 명확성**: 각 분기에서 에이전트의 다음 체크리스트 항목이 명확히 정의되어 있는가?
3. **hook-guard-review.md — 상황별 포인터 분기**: 훅 추가 vs 수정 시나리오에서 읽어야 할 문서가 구분되어 있는가?
4. **문서간 동기화 강제**: "이 문서 수정 시 반드시 함께 갱신할 파일" 블록이 구체적인가?
5. **Promotion Log 체크리스트 4종 분기**: ERROR/REQUEST/PATTERN/KNOWLEDGE별 기록 및 SKIP 기준이 배타적인가?
6. **code-quality.md — 조건부 트리거 분기**: SIMPLIFY, BATCH, CCUSAGE 임계값과 발동 후 행동이 명확한가?
7. **소프트+하드 동기화 원칙**: 소프트 규칙(MD)과 하드 가드(Hook/Guard)가 쌍으로 등록되어 있는가?
8. **규칙 작성 가이드라인 준수**: 신규 규칙이 부정형 금지, 모호성 제거, 실행 가능성 3원칙을 따르는가?

---

## Phase 4: Hook/Guard의 행동 명확성 및 메시지 품질 (Hook/Guard Behavioral Clarity)

1. **메시지 → 행동 도달성**: inject/deny 메시지가 다음에 할 행동을 절대 경로와 함께 명시하는가?
2. **문서 참조 연결**: 메시지 내 포인터 도달 시 행동 지시가 명확히 적혀 있는가?
3. **메시지 가시성(TIER) 준수**: SILENT/BRIEF/INTERACTIVE 분류가 적절한가?
4. **SKIP 처리 시 스팸 방지**: `bulk-skip` 터미널 명령어 사용이 유도되어 있는가?
5. **프로젝트 간 격리(H23)**: `source_project` 태그로 타 프로젝트 에이전트 간섭을 방지하는가?
6. **Guard deny 시 해결 경로 제시**: "차단됨" 외에 "무엇을 하면 통과되는지" 경로를 포함하는가?
7. **사용자 가이드 최신성**: `hook-guard-review-user.md`가 현재 상태를 정확히 반영하는가?
8. **inject additionalContext 충실도**: 에이전트가 행동하기 충분한 템플릿과 명령어가 담겨 있는가?

---

## Phase 5: 지식 누락 방지 — 강제 메커니즘 우회 불가성 (Enforcement Bypass Resistance)

1. **"인덱스를 안 읽고 작업" 시도**: INDEX Read 없이 도구 사용 시 H29 Guard가 차단하는가?
2. **"의도 없는 척" 시도**: 도메인 키워드 감지 시 H29-a Inject가 발동하는가?
3. **"파일 수정만 하고 인덱스 동기화 안 함"**: 수정 후 INDEX-SYNC 체크리스트가 발행되는가?
4. **"코드 1줄만 짜서 KNOWLEDGE 회피"**: 세션 종료 시 H30이 KNOWLEDGE 체크를 강제하는가?
5. **"인덱스만 한 줄 추가"**: [인덱스+상세] 동시 갱신을 H10-b가 검증하는가?
6. **"다른 프로젝트에서 pending 처리"**: H23의 `source_project` 태그로 오작동을 막는가?
7. **"이전 세션 플래그 잔존"**: S4(SessionStart)에서 모든 플래그가 정상 초기화되는가?
8. **"Claudian 세션 위장"**: `isClaudianSession()`이 감사 프로젝트만 정확히 식별하는가?
9. **안전장치(S1/S2/S5) 작동 확인**: rm-rf, push main, 전역 설정 보호가 실제로 작동하는가?

---

## Phase 6: Hook/Guard 아키텍처 메타-규칙 준수 (Architectural Meta-Compliance)

1. `injects.push()` / `outputs.push()` 배열 누적 패턴을 따랐는가?
2. 일회성 플래그가 `SessionStart`에서 삭제 등록되었는가?
3. 소비성 플래그가 발동 즉시 `unlink` 되는가?
4. `logMetric()`과 `writeInjectTracking()`으로 추적 데이터를 심었는가?
5. 전역 상태에 `source_project` 식별자를 묻었는가?
6. 메시지 가시성(TIER)을 올바르게 부여했는가?
7. `permissionDecisionReason`에 내부용 접두사가 제거되었는가?
8. 중앙 레지스트리(`hook-guard-review.md`)에 등재했는가?
9. 소속 규칙 파일의 역참조 테이블에 동기화했는가?
10. 모든 모드에 `isClaudianSession()` 체크가 일관적으로 적용되었는가?
11. **guardReinsert 3회 제한(V7)**: `.unlock-reinsert-count` 카운터가 작동하는가?
12. **pending 파일 Diff 스팸 방지**: 체크리스트 항목만 저장하고 지식은 `additionalContext`에 넣었는가?
13. **터미널 스크립트 유도**: `bulk-skip` 등 명령어 사용을 유도하는가?
14. **timeout 준수**: 시그널 수집 5초, analyze 10초 제한을 지키는가?
15. **동일 모드 내 경합**: 동시 발동 훅들이 상충하는 지시를 내리지 않는가?
16. **감사 2축 메트릭(V1-V6)**: 측정 인프라가 실제 데이터를 수집하는가?
17. **성공 시에만 플래그 설정**: 조건 불완전 시 플래그 세팅을 방지하는가?
18. **소속 규칙 매핑 정합성**: 테이블 할당과 코드 소속이 일치하는가?
19. **단일 스크립트 유지**: 새 훅이 `promotion-signal.js`에 모드로 추가되었는가?
20. **예시 파일명 범용성**: 특정 프로젝트 부산물이 아닌 범용 예시를 사용하는가?

---

## Phase 7: Promotion Log — 기록 품질과 승격 판정의 완결성 (Promotion Log Quality & Escalation)

1. **기록 품질 강제(H10-c)**: ERROR 항목이 필수 필드를 모두 갖추고 20자 이상인가?
2. **승격 횟수 카운트 정확성**: 반복 기록 시 승격 기준에 도달하면 트리거되는가?
3. **승격 후 전파 확인(H25/H26)**: 승격 파일 실존 여부 및 세션 첫 인젝션 확인.
4. **SKIP 오남용 방지**: 화이트리스트 외의 사유 사용 시 경고하는가?
5. **ERROR 회고 검증**: "규칙반영" 필드의 파일이 발견 일시 이후에 실제로 수정되었는가?

---

## Phase 8: 훅/가드 파이프라인 강제 지점 적절성 (Pipeline Enforcement Point Adequacy)

> 각 훅/가드가 파이프라인의 **올바른 시점**에서 **필요한 행동을 강제**하는지 검증한다.

1. **세션 시작 지점**: S4(SessionStart)가 이전 작업 복원 플래그(`.progress-detected`)를 즉시 생성하고, H3가 첫 inject에서 복원 안내를 주입하는가?
2. **사용자 입력 직후 지점**: H2(버그 감지) + pending inject가 UserPromptSubmit 이벤트에서 발동하여, 도구 호출 **이전에** 체크리스트/자기점검을 주입하는가?
3. **도구 호출 전 지점**: guard(PreToolUse)가 pending 미완료 시 promotion-log 외 모든 도구를 deny 차단하는가? (유일한 강제 수단)
4. **도구 호출 후-Write 지점**: output(PostToolUse)에서 H4/H5-b/H8/H8-b/H17-b가 코드 작성 **직후**에 품질·파이프라인·변경로그 규칙을 inject하는가?
5. **도구 호출 후-Read 지점**: request(PostToolUse)에서 resolveInjectTracking(V2)으로 inject 이행을 추적하고, docs 참조 시그널을 수집하는가?
6. **도구 실패 지점**: error(PostToolUseFailure)가 실패 **직후** 에러 시그널을 수집하여 Stop까지 유실하지 않는가?
7. **응답 완료 지점**: analyze(Stop)가 전체 턴의 시그널을 **일괄 분석**하여 체크리스트를 생성하는가? (개별 도구마다 생성 시 스팸 → 턴 종료 시 통합이 올바른 시점)
8. **체크리스트 처리 후 지점**: unlock(PostToolUse-Edit)이 pending Edit **직후** H10-a/H10-c/H1-b/H10-b 연쇄 검증을 수행하는가?

---

## Phase 9: 고아 파일 탐지 및 포인터 연결 무결성 (Orphan File Detection & Link Integrity)

> 모든 문서가 최소 1개 이상의 다른 문서로부터 참조되어야 한다. 참조되지 않는 파일은 시스템에서 유리되어 유지보수에서 누락된다.

1. **전수 참조 스캔**: `rules/`, `docs/`, `memory/`, `skills/` 하위 모든 `.md` 파일에 대해, 해당 파일명이 다른 파일에서 1회 이상 언급되는지 확인한다. INDEX 파일과 MEMORY.md 자체는 제외.
2. **고아 파일 판정**: 어디에서도 참조되지 않는 파일은 다음 중 하나로 조치한다:
   - **연결**: 소속 상위 문서에 포인터 추가 (예: pipeline-discipline.md → pipeline-guard-implementation.md)
   - **병합**: 내용이 다른 문서와 중복이면 흡수 후 삭제
   - **삭제**: 더 이상 유효하지 않은 문서
3. **역방향 참조 검증**: 하위 문서의 `(root: ...)` breadcrumb에 표시된 상위 문서가 실제로 하위 문서를 참조하는지 역으로 확인한다.
4. **2계층 포인터 무결성**: 모든 `**전문**: ~/.claude/docs/archive/...` 포인터가 실제 파일을 가리키는지 확인한다.

---

> **실행 지침**: 에이전트는 Phase 1부터 9까지 순서대로 점검하며, 각 Phase에서 발견한 문제점과 교정(Fix) 내역을 단일 보고서로 통합하여 사용자에게 최종 승인(Confirm)을 받아야 한다. Phase를 건너뛰거나 "해당 없음"으로 임의 판정하는 것은 금지된다.


