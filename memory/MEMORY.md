---
tags:
  - type/memory
  - load/mandatory-context
---

(root: file-standards.md → 전역 메모리 "MEMORY.md 인덱스")

# Global Memory Index

주제별 메모리. 프로젝트 간 공유되는 지식, 리서치 결과, 의사결정 기록.
**agent는 이 인덱스에서 관련 항목을 찾아 Read한 뒤, 기존 지식으로 해결 가능한지 판단한다.**

## infra/ — 인프라

- `~/.claude/memory/infra/pi_infrastructure.md`
  Raspberry Pi SSH(`pi@192.168.219.125`), WOL Relay 서비스, Button API(Pi :7777, 인증=PIN→JWT), PC Agent 명령 전달. DDNS: `jsh-button.duckdns.org`.
  **키워드**: 라즈베리파이, Pi, SSH, WOL, 매직패킷, 원격부팅, 전원, Button API

- `~/.claude/memory/infra/agent_task_api.md`
  PC Agent Task API(`localhost:9876`, Bearer AGENT_SECRET). 즉시 액션(sleep/hibernate/shutdown), 태스크 큐(task-add/list/cancel), 세션 관리(proj/protect). 상세 → `~/.claude/docs/domain/agent-task-api.md`.
  **키워드**: 태스크, 예약, 스케줄, 전원끄기, 전원켜기, agent API, 세션

## tools/ — 도구 노하우

- `~/.claude/memory/tools/powerbi-odbc.md`
  Power BI DirectQuery + MySQL ODBC 연동. 핵심 함정: `Odbc.Query()` 필수(Odbc.DataSource→순환참조), Fact-Dim JOIN 금지, collation `utf8mb4_general_ci`만 안정, DECIMAL `CAST(AS SIGNED)` 사용. PBIP=PBIR-Legacy만 가능.
  **키워드**: PowerBI, ODBC, DirectQuery, DAX, 순환참조, PBIP, MySQL

- `~/.claude/memory/tools/claude-code-hooks.md`
  Claude Code hooks 9개 이벤트 구조. **핵심**: PermissionRequest만 내장보호 우회 가능(PreToolUse allow 불가), Guard deny가 유일한 강제 수단, bash fast-path 성능 패턴, 단일 스크립트 모드 분기.
  **키워드**: hook, guard, permission, PermissionRequest, perm-allow, PreToolUse

## research/ — 리서치 결과

- `~/.claude/memory/research/obsidian-tagging.md`
  Obsidian 태그 3축 분류 체계: type/(문서종류) + domain/(분야) + load/(로드시점). Frontmatter `tags:` 통일 권장, 파일당 2~4개, 중첩태그(`#domain/coding`), 폴더+태그+링크 병행이 최선.
  **키워드**: 태그, frontmatter, 분류, obsidian, 볼트, 3축

## decisions/ — 의사결정 기록

- `~/.claude/memory/decisions/vault-structure.md`
  볼트 구조: Google Drive(`G:\내 드라이브\obsidian_logan`) 저장, 역방향 Junction(볼트→`~/.claude/`, NTFS 제약). docs 5개 카테고리(patterns/verification/operations/pc-tools/domain), 번호체계(00=Control, 20=FPNA, 80=Gmail, 90=Attach).
  **키워드**: junction, symlink, 폴더구조, docs 분류, 볼트, Google Drive

## audit/ — 감사

- `~/.claude/memory/audit/audit-history.md`
  감사 결과 이력 테이블. 날짜별 승격/전파/포인터수정/고아/Hook상태/메타이슈 기록. 5회차+ 축적 후 반복 유형·감소 추세·소요시간 분석 수행.
  **키워드**: 감사, audit, 승격, 이력, 추세

- `~/.claude/memory/audit/hook-effectiveness.md`
  Hook 효과성 판정: 발동수/실제교정/무시우회 비율 기록. 판정 기준: 80%+=효과적(유지), 50~79%=보통(inject 강화), 50%미만=비효과적(재설계). aggregate L1~L3 지표 연계.
  **키워드**: 효과성, 응답률, 준수율, aggregate, L1, L2, L3

## 운영 로그

- `~/.claude/memory/promotion-log.md`
  반복 패턴/에러/요청/지식 기록 → 횟수 기반 승격 판단(3회 반복 시 rule/doc/skill 승격). 필수필드: 상황/원인/해결/방지책(각 20자+). aggregate의 guardEscalationCandidates로 자동 감지.
  **키워드**: error, request, pattern, knowledge, 승격, promotion

## 사용법 (Mandatory Obligations)

> [!CAUTION]
> **[전역 인덱스 열람 및 기록 의무]** 가드(H29, H10-b) 통제 영역입니다.

1. **열람(Read) 강제**: 에러 원인 파악, 타 도구 사용법 리서치, 디버깅 지식이 필요할 때 **반드시 무조건** 위 목록에서 관련 항목을 찾아 `Read` 로 열람합니다. (선택 아님)
   - 원문에 `**전문**: ~/.claude/docs/archive/...` 포인터가 있으면 상세 필요 시 열람.
2. **기록(Write) 강제**: 새로운 에러 해결법, API 공식, 워크어라운드 패턴 등을 발견하면 **반드시 무조건** YAML frontmatter(`tags`, `date`)를 포함한 memory 파일을 생성하고 이 INDEX에 추가해야 합니다. 100줄 초과 시 `docs/archive/`에 전문 분리. (임의 SKIP 시 Guard 차단)
3. 테스트/임시 기록은 저장하지 않음 — 재사용 가능한 지식만 등재.
