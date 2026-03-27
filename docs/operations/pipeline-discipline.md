---
tags:
  - type/doc
  - domain/coding
  - load/on-demand
---

(root: CLAUDE.md → Hook/Guard "progress.md 존재 시")

# Pipeline Discipline — 다단계 작업 강제 규칙

## 적용 조건 (on-demand 트리거)

다음 중 하나라도 해당하면 이 문서를 Read:
- **progress.md**가 존재하거나 생성될 때
- 세션 시작 시 **작업 컨텍스트**를 복원해야 할 때
- 3단계 이상의 복잡한 작업을 수행할 때

---

## 1. progress.md 원칙

모든 다단계 작업은 프로젝트 루트의 `progress.md`를 통해 관리한다.

1. **선언 우선**: 코드를 수정하기 전, 반드시 `progress.md`에 현재 단계와 체크리스트를 먼저 작성한다.
2. **Phase 기반**: 작업은 최소 `Phase 1: 설계`, `Phase 2: 구현`, `Phase 3: 검증`으로 나눈다.
3. **상태 기록**: 각 단계 완료 시 `[x]` 표시와 함께 간단한 결과(예: 테스트 통과)를 기록한다.

## 2. 작업 흐름 게이트

1. **설계 미완료 시 구현 금지**: 설계 단계의 체크리스트가 완료되지 않으면 구현 파일 수정을 시도하지 않는다.
2. **검증 미완료 시 종료 금지**: 모든 단계가 완료되고 테스트 결과가 기록되기 전까지 작업을 완료로 보고하지 않는다.

## 3. 에러 대응 절차 (이슈 분류)

에러 발생 시 `progress.md`에 이슈를 등록하고 다음 3분류 중 하나를 선택한다.
- **오탐**: 가드 로직 수정이 필요함. (A~F 단계 수행)
- **정탐-수정**: 규칙 문서 보완이 필요함. (A~F 단계 수행)
- **정탐-한계**: 해결 불가능한 제약 사항임. (A~C 단계 수행)

## 4. 소프트+하드 동기화 원칙

중요한 소프트 규칙(MD)은 반드시 이를 물리적으로 강제하는 하드 가드(Hook/Guard)와 한 쌍으로 존재해야 한다.

## 5. 규칙 작성 가이드라인 (상속)

`file-standards.md`의 규칙 작성 3원칙을 상속하며, 파이프라인 단계별로 구체적인 완료 기준(Definition of Done)을 명시해야 한다.

## 6. 프로젝트 메모리 정리 규칙

작업 완료 시 프로젝트 루트의 임시 메모리들을 정리하고, 필요한 지식은 전역 `~/.claude/memory/`로 승격시킨다.

## 7. 변경 로그 기록 의무

시스템의 핵심 규칙이나 파이프라인 코드를 수정했을 경우, 반드시 `change-log.md`에 기록을 남겨야 한다.

## 8. 세션 및 압축 복원

세션이 끊기거나 대화가 압축되었을 때, 에이전트는 `progress.md`를 최우선으로 읽어 작업의 연속성을 확보해야 한다.

## 자동 강제 Hook/Guard

| 규칙 | Hook/Guard | 동작 | 상태 |
|------|-----------|------|------|
| §1 progress.md 선행 | H8 pipeline inject | progress.md 생성 시 작업 지침 inject | ✅ |
| §2 체크리스트 → 코드 | H8-b 체크리스트 선행 | 에러 있는데 체크리스트 없이 코드 수정 시 경고 | ✅ |
| §4 완료 게이트 | H7 Phase 게이트 | 현재 Phase 미완료 시 다음 Phase 관련 파일 차단 | ✅ |
| §4 이슈 게이트 | H16 이슈 게이트 | 미해결 이슈 시 비관련 파일 차단 | ✅ |
| §7 변경 로그 | H17 변경 로그 (프로젝트별) | pipeline 파일 수정 시 변경 로그 리마인더 | ✅ |
| §7 변경 로그 | H17-b 변경 로그 (전역) | pipeline/rules 수정 시 .changelog-pending 플래그 생성 | ✅ |
| §8 세션 복원 | H3 SessionStart | 세션 시작 시 progress.md 복원 안내 | ✅ |
| §8 압축 복원 | H6 PostCompact | 대화 압축 후 progress.md 복원 안내 | ✅ |

## 관련 세부 지침

- [`pipeline-guard-implementation.md`](~/.claude/docs/operations/pipeline-guard-implementation.md) — §4에 따른 하드 가드 스크립트 구축 가이드
- [`pipeline-session-restore.md`](~/.claude/docs/operations/pipeline-session-restore.md) — §8 세션 복원 타임스탬프 기반 가드 구축 가이드
