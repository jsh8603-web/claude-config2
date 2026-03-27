---
tags:
  - type/doc
  - domain/automation
  - load/on-demand
date: 2026-03-25
---

(root: CLAUDE.md → Hook/Guard "hook/guard 구현·검토 시")

# Hook/Guard 중앙 레지스트리

이 파일은 모든 자동화 훅과 가드 기능을 통합 관리하는 SSOT(Single Source of Truth)이다.

> **이 파일(레지스트리) 수정 시 반드시 함께 갱신할 파일:**
>
| # | 파일 | 갱신 내용 |
|---|------|----------|
| 1 | `hook-guard-review-user.md` | 사용자 관점의 설명 및 문제 해결 가이드 업데이트 |
| 2 | `promotion-signal.js` | 신규 훅/가드/메트릭 코드 구현 및 ID 일치 확인 |
| 3 | `rules/*.md` | 해당 규칙 문서의 "자동 강제 Hook/Guard" 테이블 업데이트 |
| 4 | [`hook-architecture-guide.md`](~/.claude/docs/operations/hook-architecture-guide.md) | 새 Hook 추가 시 아키텍처 준수 여부 확인 |


---

## 훅/가드 상세 리스트

| ID | 유형 | 이름 | 소속 규칙 | 역할 | 상태 | 검증 도구 | 비고 |
|---|---|---|---|---|---|---|---|
| H1 | Hook | ERROR → self-improvement | self-improvement-loop | Stop 시 ERROR 시그널 존재 시 자기개선 절차를 체크리스트에 삽입 | ✅ | test-audit-quality.sh | |
| H2 | Hook | 버그 감지 | self-improvement-loop | 사용자 메시지에서 버그/불만 감지 시 즉시 3단계 inject | ✅ | test-audit-hooks.sh | INTERACTIVE tier |
| H3 | Hook | SessionStart | pipeline-discipline | 세션 시작 시 progress.md 존재하면 복원 안내 inject | ✅ | test-psmux-parallel.sh | |
| H4 | Hook | 코드 품질 리마인더 | code-quality | 첫 코드 수정 시 함수 50줄/중첩 3단계 등 품질 규칙 inject | ✅ | test-audit-quality.sh | |
| H5 | Hook | SIMPLIFY/BATCH 트리거 | code-quality | 파일 5개+ 또는 동일 확장자 10개+ 수정 시 정리 작업 체크리스트 생성 | ✅ | test-audit-quality.sh | |
| H6 | Hook | PostCompact | pipeline-discipline | 대화 압축 후 progress.md Read 안내 inject | ✅ | — | |
| H7 | Guard | Phase 게이트 | pipeline-discipline | 현재 Phase 미완료 시 다음 Phase 관련 파일 수정 차단 | ✅ | test-phase-gate.sh | |
| H8 | Hook | pipeline inject | pipeline-discipline | progress.md 생성 시 작업 지침 inject | ✅ | — | |
| ~~H9~~ | — | (코드 품질 통합) | — | H4/H5로 통합됨 | ❌ | — | |
| H10 | Hook | KNOWLEDGE→memory 검증 | file-standards (메모리) | KNOWLEDGE 체크 시 memory/ 파일 생성 및 인덱스 갱신 여부 검증 | ✅ | test-h10d-memory-frontmatter.sh | |
| H11 | Hook | remote 자동 감지 | remote-session | TMUX 등 환경변수 감지 시 .remote-session 플래그 생성 | ✅ | — | |
| H12 | Guard | EnterPlanMode 차단 | remote-session | remote 세션에서 Plan Mode UI 호출 차단 | ✅ | — | |
| H13 | Guard | AskUserQuestion 차단 | remote-session | remote 세션에서 질문 UI 호출 차단 | ✅ | — | |
| ~~H14~~ | — | (불필요) | — | — | ❌ | — | |
| ~~H15~~ | — | (CCUSAGE 통합) | — | H5로 통합됨 | ❌ | — | |
| H16 | Guard | 이슈 게이트 | pipeline-discipline | progress.md에 미해결 이슈 존재 시 비관련 파일 수정 차단 | ✅ | test-phase-gate.sh | |
| H17 | Hook | 변경 로그 (프로젝트별) | pipeline-discipline | pipeline 설정 파일 수정 시 변경 로그 기록 리마인더 inject | ✅ | — | |
| H18 | Hook | 서브에이전트 가드 | file-standards (기록) | 서브에이전트 결과에서 기록 대상 파싱하여 inject | ✅ | test-h18-agent-review.sh | |
| H19 | Hook | 시그널 커버리지 | file-standards (감사) | aggregate 시 모드별 발동 여부 메트릭 집계 | ✅ | test-audit-hooks.sh | |
| H20 | Hook | 체크리스트 준수율 | file-standards (감사) | aggregate 시 unlock/reinsert 비율 메트릭 집계 | ✅ | test-audit-hooks.sh | |
| H21 | Hook | guard 오탐 분석 | file-standards (감사) | aggregate 시 deny 패턴 및 오탐 여부 집계 | ✅ | test-audit-hooks.sh | |
| H22 | Hook | 시그널 유실 감지 | file-standards (감사) | SessionStart 시 이전 세션의 미처리 시그널 존재 시 기록 | ✅ | test-audit-hooks.sh | |
| H23 | Guard | 교차프로젝트 격리 | file-standards (격리) | source_project 태그로 프로젝트 간 체크리스트 간섭 차단 | ✅ | test-psmux-parallel.sh | |
| H24 | Hook | Memory Index 리마인더 | file-standards (메모리) | WebSearch 전 MEMORY.md 미열람 시 확인 권고 inject | ✅ | — | |
| H25 | Hook | 승격 규칙 확인 강제 | file-standards (기록) | 세션 첫 요청 시 승격/전파된 rules/docs 목록 inject | ✅ | test-h25-promoted-rules.sh | |
| H26 | Test | 승격 대상 파일 검증 | file-standards (기록) | promotion-log 승격 대상 파일의 실제 존재 여부 자동 검증 | ✅ | test-promotion-targets.sh | |
| H27 | Test | 규칙-Hook 동기화 | file-standards (문서) | rules/ hook 테이블 ↔ promotion-signal.js 크로스체크 | ✅ | test-rule-hook-sync.sh | |
| H28 | Test | 감사 체크리스트 연계 | file-standards (감사) | pending [x] + ERROR → 다음 감사 확인 기준 연계 검증 | ✅ | test-audit-checklist-carry.sh | |
| H29 | Hook | 규칙-Hook 정합성 연동 | file-standards (문서) | H27 결과 FAIL 시 정정 유도 | ✅ | test-rule-hook-sync.sh | |
| H30 | Test | 절대경로 참조 검증 | (인프라) | 모든 .md 파일 내 내부 링크의 절대경로(~/...) 준수 여부 | ✅ | test-absolute-paths.sh | |
| H31 | Test | 메모리 2계층 준수 검증 | (인프라) | 30줄 초과 메모리 파일의 요약+archive 구조 준수 여부 | ✅ | test-memory-2layer.sh | |
| H32 | Test | 인덱스 포인터 무결성 | (인프라) | 7개 주요 인덱스 파일 내 링크의 유효성 검증 | ✅ | test-index-pointers.sh | |
| H33 | Test | 필수 안전장치 검증 | (안전장치) | S1(rm-rf), S2(push), S5(self-config) 등록 확인 | ✅ | test-safety-guards.sh | |
| H34 | Test | 세션 스킵 일관성 | (인프라) | 주요 가드 모드에 Claudian skip 로직 구현 여부 | ✅ | test-claudian-consistency.sh | |
| H35 | Test | 소프트/하드 동기화 | (인프라) | 규칙 문서(MD)와 훅 코드(JS)의 대응 정합성 | ✅ | test-soft-hard-sync.sh | |
| H36 | Test | 에러 회고 완결성 | (인프라) | ERROR 기록 후 실제 규칙 수정 여부(mtime) 검증 | ✅ | test-error-retrospective.sh | |

### 서브훅 (상위 Hook 내부 기능)

| ID | 상위 | 이름 | 소속 규칙 | 역할 | 구현 위치 | 검증 도구 |
|---|---|---|---|---|---|---|
| H1-b | H1 | 규칙 갱신 검증 | self-improvement-loop | SELF-IMPROVEMENT [x] 후 rules/docs 미수정 시 RULE-UPDATE 재삽입 | unlock 모드 | test-error-retrospective.sh |
| H5-b | H5 | hook 문서 리마인더 | file-standards (문서) | 코드 수정 시 hook-guard-review.md 갱신 리마인더 inject | output 모드 | test-soft-hard-sync.sh |
| H8-b | H8 | 체크리스트 선행 inject | pipeline-discipline | 에러 있는데 체크리스트 없이 코드 수정 시 경고 inject | output 모드 | — |
| H10-a | H10 | promotion-log 수정 확인 | file-standards (기록) | [x] 후 promotion-log.md 수정 여부 검증 | unlock 모드 | test-error-retrospective.sh |
| H10-c | H10 | 기록 품질 검증 | file-standards (기록) | 필수필드·길이·간접참조 검증, 미달 시 재삽입 | unlock 모드 | test-log-quality.sh |
| H10-d | H10 | memory frontmatter 검증 | file-standards (메모리) | memory/ 신규 파일에 YAML frontmatter 존재 검증 | unlock 모드 | test-memory-2layer.sh |
| H17-b | H17 | 변경 로그 guard (전역) | pipeline-discipline | pipeline/rules 수정 시 changelog 플래그 생성 | output+unlock | — |

### 안전장치 및 인프라

| ID | 유형 | 이름 | 소속 규칙 | 역할 | 구현 위치 |
|---|---|---|---|---|---|
| S1 | Guard | rm-rf 차단 | (안전장치) | `rm -rf /` 등 치명적 명령 차단 | settings.json |
| S2 | Guard | push main 차단 | (안전장치) | `git push origin main` 차단 | settings.json |
| S3 | Hook | TTS 알림 | pc-tools | 작업 완료 시 음성 알림 | settings.json |
| S4 | Hook | 세션 플래그 초기화 | (인프라) | SessionStart 시 플래그+tracking 파일 삭제 | settings.json |
| S5 | Guard | 전역 hook/guard 파일 보호 | (안전장치) | 타 프로젝트에서 ~/.claude/ 및 설정 수정 차단 | settings.json |
| S6 | Hook | 파일 쓰기 권한 자동승인 | (안전장치) | PermissionRequest hook — 모든 파일 권한 자동승인 | settings.json |
| AFG | Guard | 감사 정탐-수정 guard | audit-system | .audit-fix-pending.json 미수정 시 쓰기 차단 | phase-gate.js |
| V1~V3 | Infra | inject→action tracking | file-standards | inject 발동 시 행동 완료 여부 추적 | output+inject |
| V5 | Infra | guard deny→response tracking | file-standards | guard deny 후 올바른 방향 수정 여부 추적 | guard 모드 |
| V6 | Infra | perHookResponseRate | file-standards | aggregate에서 hook별 준수율 출력 | aggregate 모드 |
| V7 | Infra | guardReinsert 제한 | (인프라) | unlock 재삽입 3회 초과 방지 | unlock 모드 |
| V8 | Infra | accumulation 메트릭 | (인프라) | inject/output 동시 발동 수 기록 | inject+output |
| V9 | Infra | Claudian skip 메트릭 | (인프라) | 감사 세션에서 가드 스킵 횟수 기록 | guard 모드 |
| V10 | Infra | 성능 경고 | (인프라) | 훅 실행 지연 시 aggregate에서 경고 출력 | aggregate 모드 |

### 소속 규칙 요약

| 소속 규칙 | 소속 Hook/Guard |
|----------|----------------|
| self-improvement-loop | H1, H1-b, H2 |
| pipeline-discipline | H3, H6, H7, H8, H8-b, H16, H17, H17-b |
| code-quality | H4, H5 |
| file-standards (기록) | H10-a, H10-c, H18, H23, H25, H26 |
| file-standards (메모리) | H10, H10-d, H24 |
| file-standards (감사) | H19, H20, H21, H22, H28, V1~V6, V9, V10 |
| file-standards (문서) | H5-b, H27, H29 |
| remote-session | H11, H12, H13 |
| pc-tools | S3 |
| (안전장치/인프라) | S1, S2, S4, S5, S6, V7, V8, H30~H36 |

---

## 메시지 가시성 3단계

1. **SILENT**: 사용자에게 안 보임. Agent가 조용히 처리 (H3, H6, H4 등)
2. **BRIEF**: 한 줄 요약 출력 (H18, 기록 대상 체크리스트)
3. **INTERACTIVE**: 판정 결과 보고 및 대화 (H2)

## 운영 노하우 (Troubleshooting)

- **체크리스트 미삭제**: promotion-log.md를 5분 내에 실제로 수정했는지 확인.
- **프로젝트 간섭**: pending-promotion.txt의 source_project 태그 확인.
- **훅 수정 불가**: S5 보호 작동 중. cd D:/projects/Obsidian 후 수정.
