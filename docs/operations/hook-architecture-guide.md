---
tags:
  - type/doc
  - domain/automation
  - load/on-demand
---

(root: CLAUDE.md → Hook/Guard "새 Hook 추가 또는 수정 시")

# Hook/Guard 아키텍처 및 구현 지침 (Architecture Guide)

본 문서는 새로운 훅(Hook)이나 가드(Guard)를 설계, 추가, 혹은 수정할 때 지켜야 하는 **단일 종합 아키텍처 지침**이다. 이 문서의 원칙을 위반한 훅은 시스템 경합(충돌)이나 무한 루프, 또는 심각한 사용자 UI 스팸을 유발한다.

---

## 1. 훅 누적 패턴 및 프로젝트 격리 (Accumulation & Isolation)

이전에는 각 hook이 `console.log; break;`를 호출하여 한 모드에서 하나의 훅만 발동되는 치명적 결함(연쇄 장애)이 있었다. 이를 방지하기 위한 핵심 설계 원칙이다.

1. **break 금지**: `injects[]` / `outputs[]` 배열에 `push`하고 마지막에 `join('\n\n')`으로 단일 출력하라. 개별 hook 내부의 `break`는 절대 금지된다.
2. **플래그는 발동 즉시 소비**: 일회성 플래그(`.progress-detected` 등)는 조건 확인 후 즉시 `unlink` (삭제)하라.
3. **세션 1회 플래그는 설정 후 유지**: `.code-quality-injected` 등은 세션 내 재발동 방지용이다. (이들은 `SessionStart` 훅에서 통합 초기화됨)
4. **성공 시에만 플래그 설정**: 조건이 완벽히 충족되었을 때만 플래그를 설정하라.
5. **감사 세션 분리**: 전역 inject는 `isClaudianSession() break`로 감사 프로젝트를 skip 처리하고, 감사용 inject는 `audit-inject.js`로 분리하라.
6. **unlock 재삽입 제한**: `guardReinsert()` 함수를 사용하여 3회 초과 재삽입(무한루프)을 방지하라.
7. **메트릭 기록**: `logMetric('inject-fire', 'hook-id')`로 발동 내역을 누적하라.
8. **프로젝트 간 미간섭 (Project Isolation)**: 
   전역 상태(`pending-promotion.txt` 등) 생성 시 반드시 `<!-- source_project: {cwd} -->` 태그를 기록하라. `PreToolUse`(가드)나 `UserPromptSubmit`(인젝트) 과정에서 현재 작업경로(`process.cwd()`)와 태그 경로가 다르면 **타 프로젝트의 Agent를 통제하거나 블록하지 말고 즉시 `skip` 또는 `break` 처리**해야 한다.
9. **전역 규칙 통제의 로컬화 (Local Scope for Global Rules)**:
   위반 대상이 전역 규칙(`~/.claude/rules/...`)이라 할지라도, 에러 기록 및 규칙 갱신 의무를 강제하는 후속 통제(Block)는 해당 위반을 발생시킨 **'에러 발생 원천 프로젝트' 내에서만 발동**해야 한다. 우연히 다른 프로젝트를 연 무고한 에이전트를 전역 에러를 핑계로 가로막는 무차별 간섭은 엄격히 금지된다.

---

## 2. 메시지 가시성(TIER) 및 안티-스팸 (2-Stage Separation)

어떤 메시지를 사용자에게 보여주고, 어떤 지시를 에이전트만 보게 할 것인지 극단적으로 통제한다.

### 가시성 3단계 (Visibility Tier)
`promotion-signal.js` 상단에 정의된 `TIER` 상수를 `injects.push(TIER.xxx + "내용")` 형태로 사용한다.
| Tier | 용도 | Agent 행동 | 사용자 경험 |
|------|------|-----------|------------|
| **SILENT** | 에이전트가 알아서 따르면 되는 내부 지시 | 툴 호출 내역 일절 노출 금지. 조용히 처리 | 아무것도 안 보임 |
| **BRIEF** | 사용자가 발동 사실만 "한 줄"로 알면 될 때 | `[BRIEF] 요약 한 줄` 출력 후 조용히 처리 | 요약된 এক 줄만 보임 |
| **INTERACTIVE** | 사용자 판단/승인이 반드시 필요할 때 | 결과 보고 후 확인 요청 | 질의응답 창 노출 |

### 규칙 위반 스팸 방지 (Anti-Spam Checklist Rule)
상황을 인지하고 "SKIP"으로 판정했을 때, 사용자가 알고 싶은 것은 "SKIP 판정 사실 + 사유" 단 하나다.
- **금지 행동**: `progress.md`나 `pending-promotion.txt` 등의 체크리스트 파일을 에디터로 직접 열어서 수동으로 하나씩 `[x]`나 `[SKIP]`으로 수정 중계하는 짓 (엄청난 Diff 텍스트 스팸 발생)
- **올바른 행동 (2단계 분리)**:
  1. **내부 행동 (Silent)**: 제공된 `bulk-skip` 터미널 bash 명령어를 백그라운드에서 한 번만 실행하여 시스템의 잔여 태스크를 조용히 삭제한다.
  2. **사용자 보고 (Brief)**: `[BRIEF] SKIP 판정 (사유: ~)` 한 줄만 텍스트로 사용자에게 요약 보고하고 곧바로 원래 하려던 핵심 작업으로 복귀한다.

### 채널별 메시지 디테일 규칙
- **pending-promotion.txt (파일 내부)**: 체크리스트 항목만 저장하고, 긴 지시문/분류기준 등은 넣지 마라. 파일 편집 시 Diff가 노출되기 때문이다. (단, 수동 편집 자체를 금지하고 bulk-skip을 권장)
- **guard permissionDecisionReason**: 1줄 요약과 건수만 적어라. 하네스가 이 문자열을 사용자에게 그대로 UI로 노출하므로 `[SILENT]` 같은 내부용 접두사나 길고 복잡한 판정표를 넣지 마라.
- **inject additionalContext**: 에이전트가 완벽히 행동할 수 있는 지식(판정 기준, bulk-skip 터미널 명령어 등)을 가장 풍부하게 담아라. 어차피 사용자는 볼 수 없다.

### 현재 Hook별 TIER 분류표

| Hook | Tier | 근거 |
|------|------|------|
| H2 (버그 감지) | INTERACTIVE | 정탐/오탐 판정을 사용자에게 보고해야 함 |
| H3 (세션 복원) | SILENT | progress.md Read만 하면 됨 |
| H6 (압축 복원) | SILENT | progress.md Read만 하면 됨 |
| H25 (승격 규칙) | SILENT | 관련 있으면 알아서 참조 |
| Pending (체크리스트) | SILENT/BRIEF | 전체 SKIP → SILENT, 기록 있으면 BRIEF |
| H4 (코드 품질) | SILENT | 가이드라인, 조용히 따름 |
| H5-b (hook 문서) | SILENT | 문서 갱신, 조용히 처리 |
| H8 (파이프라인) | SILENT | 절차 준수, 조용히 따름 |
| H8-b (체크리스트 선행) | SILENT | 절차 준수, 조용히 처리 |
| H17-b (변경 로그) | SILENT | 로그 기록, 조용히 처리 |
| H24 (Memory Index) | SILENT | MEMORY.md 확인, 조용히 처리 |
| H18 (서브에이전트) | BRIEF | 감지 사실 한 줄 알림 |
| Guard (차단) | SILENT/BRIEF | 전체 SKIP → SILENT, 기록 있으면 BRIEF |

### 한계

- agent가 `[SILENT]` 지시를 100% 따르지 않을 수 있다 — LLM 기반이므로 best-effort
- `permissionDecisionReason`(guard deny)은 하네스가 직접 표시할 수 있어 완전 억제 불가
- 내부 추적(`promotion-debug.log`, `hook-metrics.jsonl`)은 Tier와 무관하게 항상 기록됨

---

## 3. 예외 처리(SKIP) 화이트리스트 및 의사결정 트리

`bulk-skip` 처리 시 사유(reason)는 아래의 화이트리스트만을 허용한다.

| reason | 용도 (사유) |
|--------|------------|
| `코드실수` | 코드 로직 실수 (if 방향, 오타 등) |
| `환경문제-인프라` | npm/네트워크/OS 권한 등 환경/인프라 장애 |
| `환경문제-한계` | 시스템 기능 자체 한계 (미지원 기능) |
| `질문/설명` | 사용자가 순수 질문만 했고 작업 지시가 아님 |
| `단순Read→Edit` | 3개+ 이상의 도구 조합 패턴이 아님 |
| `단순설치` | 단순 패키지 설치만 하였음 |
| `기록대상아님` | 해당 유형의 기록 기준에 미달함 |
| `프로젝트자체기록` | 프로젝트 로컬 기록 시스템에서 이미 처리됨 |
| `이전세션잔여` | 이전 세션의 미처리 항목이 잔존함 |
| `테스트부산물` | E2E 테스팅 과정에서 자동 생성된 찌꺼기 시그널 |

**절대 금지**: 위 목록에 없는 사유를 에이전트가 마음대로 창작하여 건너뛰지 마라. 분류하기 애매한 것은 스킵할 수 없으며 무조건 **정규 ERROR 기록 대상**으로 간주한다.

### ERROR 분류 의사결정 트리 (promotion-log.md 기록용)
에러 발생으로 pending이 걸렸다면 다음 질문을 던져라:
1. "내가 X를 몰라서 실패했나?" $\rightarrow$ 분류: **지식부족** (기록 필수)
2. "내가 절차를 놓쳐서 강제 차단당했나?" $\rightarrow$ 분류: **절차누락** (기록 필수)
3. "순수하게 코드 짜다 오타 한 번 낸 건가?" $\rightarrow$ `SKIP:코드실수`
4. "네트워크가 끊어지거나 패키지가 깨졌나?" $\rightarrow$ `SKIP:환경문제-인프라`
5. 애매모호한가? $\rightarrow$ (기록 필수)

---

## 4. 새 훅/가드 추가 시 최종 체크리스트

1. [ ] `injects.push(...)`나 `outputs.push(...)` 구조를 따랐는가? (`break`나 단독 출력 금지)
2. [ ] 일회성 처리라면 `settings.json`의 `SessionStart` 훅에서 초기화되도록 플래그 삭제본을 등록했는가?
3. [ ] `logMetric()`과 `writeInjectTracking()`으로 추적 데이터를 심었는가?
4. [ ] 전역 상태 기록 시 `<!-- source_project: {cwd} -->` 식별자를 묻었으며 검문소(Guard)에서 이를 필터링하는가?
5. [ ] 메시지 가시성(TIER.SILENT 혹은 BRIEF)을 상황에 맞게 올바르게 부여했는가?
6. [ ] 에이전트가 "파일을 열어 수정하며 수동 Diff를 유발하는 행동"을 할 여지를 제거하고, 터미널 스크립트 기반 동작을 유도했는가?
7. [ ] UI에 강제 노출되는 `permissionDecisionReason` 문자열에는 거추장스러운 안내문이 제거되었는가?
8. [ ] 생성된 훅을 **`~/.claude/docs/operations/hook-guard-review.md`** 중앙 레지스트리에 공식 등재했는가?
