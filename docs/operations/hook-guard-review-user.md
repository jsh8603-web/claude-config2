---
tags:
  - type/doc
  - domain/automation
  - load/on-demand
date: 2026-03-27
note: 사용자 전용 문서. Agent가 자동으로 읽지 않음.
---

(root: 사용자 직접 열람 전용)

# Hook/Guard 사용자 가이드

> **이 문서는 사용자 전용 참고 자료입니다.** Agent는 이 문서를 참조하지 않습니다.
> Agent용 기술 레지스트리 → [`hook-guard-review.md`](hook-guard-review.md)

이 문서는 Claude Code 세션에서 동작하는 Hook/Guard 시스템을 **사용자 관점**에서 설명합니다.
기술적 구현 상세 → [`hook-guard-review.md`](hook-guard-review.md)

---

## 전체 흐름

```
세션 시작 ─── F1   [Hook]  이전 작업 이어받기 (H3)
         ├── F4   [Hook]  모바일/remote 감지 (H11)
         ├── I1   [Hook]  이전 세션 데이터 유실 감지 (H22)
         ├── S4   [Hook]  세션 플래그 초기화 (S4)
         ├── S1   [Guard] rm-rf / push main 안전장치 (S1/S2)
         └── S2   [Guard] 전역 hook/guard 파일 보호 (S5)

사용자 입력 ─── R2  [Hook]  "이거 틀렸어" 같은 불만 감지 → 자기개선 강제 (H2)
           ├── F4  [Guard] remote에서 Plan Mode 차단 (H12)
           └── F4  [Guard] remote에서 질문 UI 차단 (H13)

외부 검색 ─── Q2  [Hook]  기존 메모리 먼저 확인 리마인더 (H24)

코드 작성 ─── Q1   [Hook]  첫 코드 수정 시 품질 규칙 알림 (H4)
         ├── I4   [Hook]  hook 파일 수정 시 레지스트리 갱신 리마인더 (H5-b)
         ├── F2   [Guard] 이전 단계 안 끝났으면 다음 단계 파일 수정 차단 (H7)
         ├── F2   [Hook]  progress.md 만들면 작업 규칙 안내 (H8)
         ├── F2   [Hook]  에러 있는데 체크리스트 없이 코드 수정 시 경고 (H8-b)
         ├── F2   [Guard] 미해결 이슈 있으면 관련 없는 파일 수정 차단 (H16)
         └── F2   [Hook]  설정 파일 수정 시 변경 로그 알림 (H17/H17-b)

도구 실패 ─── 에러 시그널 자동 수집 (매 실패마다) [I1]

에이전트 사용 ─── Q4 [Hook]  서브에이전트 결과를 분석하여 기록 대상 감지 (H18)

응답 완료 (Stop) ─── R1  [Hook]  에러가 있었으면 자기개선 절차 강제 (H1)
                ├── Q1  [Hook]  파일 5개+ 변경 → 코드 정리(simplify) 요청 (H5)
                ├── S1  [Hook]  TTS 음성 알림 (S3)
                └── 시그널 집계 → 체크리스트 생성 [I1]

체크리스트 처리 ─── guard:  [I1] 체크리스트 미완료 시 차단
              ├── inject: [I1] 체크리스트 컨텍스트 주입
              ├── unlock: [I1] 체크리스트 처리 시 차단 해제
              ├── Q2     [Hook]  KNOWLEDGE 기록 시 메모리 검증 (H10)
              ├── R3     [Hook]  기록 품질 및 수정 확인 (H10-a/c)
              └── R1-b   [Hook]  규칙 실제 갱신 확인 (H1-b)

대화 압축 ─── F1  [Hook]  압축 후 진행 상황 자동 복원 안내 (H6)

감사/메트릭 ─── I1  [Infra] 발동 통계 및 준수율 분석 (H19~21)
           ├── F3  [Guard] 프로젝트 간 체크리스트 격리 (H23)
           ├── I2  [Infra] 시스템 안정성/경합 메트릭 자동 수집 (V7~V8)
           ├── I3  [Infra] 성능 모니터링 (V9~V10)
           └── I5  [Test]  감사 자동 검증 스크립트 (A1~A7)
```

---

## 소속 규칙별 분류

| 소속 규칙 | Hook/Guard | 핵심 역할 |
|----------|-----------|---------|
| **self-improvement-loop** | H1, H1-b, H2 | 에러 자기개선 강제 + 규칙 갱신 검증 |
| **pipeline-discipline** | H3, H6, H7, H8, H8-b, H16, H17, H17-b | progress.md 선행 + Phase 게이트 + 세션 복원 |
| **code-quality** | H4, H5, ~~H9(폐지)~~, ~~H15(폐지)~~ | 코드 품질 리마인더 + simplify/batch 트리거 |
| **file-standards** (Promotion Log) | H10-a, H10-c, H18, H23 | 기록 품질 + 서브에이전트 + 프로젝트 격리 |
| **file-standards** (메모리) | H10, H10-d, H24 | memory 검증 + frontmatter + MEMORY.md 리마인더 |
| **file-standards** (감사 2축) | H19~H22, V1~V10 | 발동/행동 검증 및 안정성 인프라 |
| **file-standards** (Hook/Guard 문서) | H5-b, H27 | hook 코드 수정 시 레지스트리 갱신 리마인더 |
| **remote-session** | H11, H12, H13 | remote 감지 + UI 차단 |
| **pc-tools** | S3 | TTS 음성 알림 |
| **(안전장치)** | S1, S2, S5 | rm-rf / push main 차단, hook/guard 파일 보호 |
| **(인프라)** | S4, S6 | 세션 플래그 초기화, 권한 자동승인 |

---

## 메시지 가시성 (Visibility Tier)

hook 메시지는 3단계로 분류됩니다. 대부분은 **SILENT**(보이지 않음)이고, 사용자에게 보이는 것은 소수입니다.

| 보임? | 메시지 형태 | 해당 Hook |
|-------|-----------|----------|
| ❌ 안 보임 | 없음 (조용히 처리) | H3, H6, H25, H4, H5-b, H8, H8-b, H17-b, H24, SKIP 체크리스트 |
| 한 줄 | `[H18] 서브에이전트 결과: ... 감지` | H18, 기록 대상 체크리스트 |
| ✅ 보임 | 판정 결과 보고 | H2 (버그 감지 → 정탐/오탐 판정) |

**사용자가 봐야 할 메시지는 H2(정탐/오탐 판정)뿐입니다.** 나머지는 agent가 알아서 처리합니다.

기술 상세 → [`hook-guard-review.md`](hook-guard-review.md) §메시지 가시성 3단계

---

## inject/output 누적 패턴

inject·output 모드의 모든 hook은 **동시 발동** 가능합니다. 하나의 hook이 발동해도 나머지 hook을 차단하지 않습니다.

- **세션 복원(H3) + 버그 감지(H2)**: 동시에 발동하지만, H3은 SILENT(안 보임), H2만 사용자에게 보입니다
- **hook 문서 리마인더(H5-b) + 변경 로그(H17-b)**: 둘 다 SILENT — 사용자에게 안 보이고 agent가 조용히 처리합니다
- **감사 세션**: 별도 inject 스크립트(`audit-inject.js`)로 독립 처리됩니다

---

## 📊 시스템 안정성 메트릭 (V7~V10)

일상 작업 중 Agent가 다음 데이터를 자동으로 기록하며, 정기 감사 시 시스템 부하와 안전장치 작동 효율을 분석하는 데 사용됩니다.

- **V7 (재삽입 제한)**: 동일한 체크리스트 항목이 3회 이상 미완료되어 가드에 반복적으로 걸릴 경우 기록됩니다. (무한 루프 방지 및 규칙 숙지 부족 감지)
- **V8 (동시 발동)**: 3개 이상의 훅이 한꺼번에 발동될 때 기록됩니다. (메시지 경합 및 사용자 인지 부하 분석)
- **V9 (감사 세션 스킵)**: 감사용 'Claudian' 프로젝트에서 가드가 의도적으로 스킵된 횟수를 기록합니다. (감사 도구 오작동 방지 검증)
- **V10 (성능 경고)**: 훅 실행 시간이 평균 100ms를 초과하거나 최대 4.5초를 넘길 경우 경고가 발생합니다. (시스템 응답성 및 토큰 소모 효율 모니터링)

---

## 🔍 감사 자동 검증 스크립트 (A1~A7)

관리자는 감사 워크플로우 수행 시 `D:/projects/Obsidian/scripts/` 아래의 Bash 스크립트를 실행하여 시스템 상태를 스냅샷 검증합니다.

| 스크립트 | 주요 검증 내용 |
|---|---|
| `test-absolute-paths.sh` | 모든 내부 문서 참조가 `~/`로 시작하는 절대 경로인지 확인 |
| `test-memory-2layer.sh` | 30줄 초과 메모리 파일이 요약+archive 2계층 구조를 준수하는지 확인 |
| `test-index-pointers.sh` | 7개 주요 인덱스 파일의 모든 링크가 실제 파일을 가리키는지 확인 |
| `test-safety-guards.sh` | `rm -rf`, `push main`, `self-config` 등 필수 안전장치 등록 여부 확인 |
| `test-claudian-consistency.sh` | 주요 가드 모드에 감사 세션 스킵 로직(`isClaudianSession`)이 구현되었는지 확인 |
| `test-soft-hard-sync.sh` | 규칙 문서(MD)와 실제 구현된 훅 코드(JS)의 동기화 상태 점검 |
| `test-error-retrospective.sh` | 기록된 ERROR들이 실제로 규칙에 반영되었는지 mtime 대조 및 키워드 확인 |

---

## 🛠️ 문제 해결 (Troubleshooting)

- **체크리스트가 안 사라져요**: `promotion-log.md`를 실제로 수정했는지, 필수 필드를 모두 채웠는지 확인하세요. (H10-a/c 검증)
- **다른 프로젝트인데 차단돼요**: `pending-promotion.txt` 파일에 `<!-- source_project: ... -->`가 현재 프로젝트와 일치하는지 확인하세요. (H23 격리)
- **Plan Mode가 안 돼요**: TMUX/PSMUX 환경에서는 Plan Mode가 차단됩니다. (H12 차단) 일반 터미널을 사용하세요.
- **훅 수정을 못 하겠어요**: 훅 수정은 Obsidian 프로젝트 내에서만 가능합니다. (S5 보호) `cd D:/projects/Obsidian`을 수행하세요.
