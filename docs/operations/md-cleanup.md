---
tags:
  - type/doc
  - domain/coding
  - load/on-demand
---

(root: CLAUDE.md → Auto Trigger "md 정리")

# md 정리 — CLAUDE.md 최적화 가이드

키워드 `md 정리` 감지 시 대상 CLAUDE.md를 아래 원칙으로 정리한다.

> **볼트 구조 변경 판단 필요 시** → Read `~/.claude/memory/decisions/vault-structure.md` (Junction 방향, docs 카테고리, 번호 체계)

## 실행 절차

1. 대상 CLAUDE.md 읽기 (미지정 시 현재 프로젝트 CLAUDE.md)
2. 아래 체크리스트로 문제 진단
3. 상세 내용을 **프로젝트** `.claude/rules/`로 분리 (전역 `~/.claude/rules/`와 별도)
4. CLAUDE.md를 핵심만 남겨 재작성
5. Before/After 줄 수 비교 보고
6. 수행 가능성 검증 → 불가능 항목 보고 → 수정 여부 질문

## 목표 기준

- CLAUDE.md 본문: **50줄 이하, 2,000토큰 이하**
- 구조: **WHAT(프로젝트 정체성) → HOW(명령어) → Rules(실수 방지)** 3섹션
- rules/ 파일: 주제당 1파일

## 체크리스트 (위반 항목 수정)

### 넣어야 할 것
- [ ] 프로젝트 한 줄 설명 (기술스택 + 목적)
- [ ] 핵심 실행 명령어 (build/test/run)
- [ ] Claude가 반복 실수하는 규칙만 (Critical Rules)
- [ ] 주요 경로 (다운로드, 설정, 인증)
- [ ] 부정형 지시에는 반드시 대안 포함 ("X 대신 Y")

### 빼야 할 것 → rules/로 분리
- [ ] 코드 스니펫 (3줄 이상) → 파일 경로 포인터로 대체
- [ ] API/CLI 상세 사용법 → `rules/{기능}-api.md`
- [ ] 스타일/디자인 가이드 → `rules/{기능}-styles.md`
- [ ] 로그인 흐름 등 절차 상세 → `rules/{기능}-flow.md`
- [ ] 코드 스타일 규칙 → 린터/포매터 + hooks로 대체
- [ ] @파일 전체 임베딩 → 경로만 언급

### 검증
- [ ] .gitignore에 `.claude/` 포함 확인 (rules/ 파일 git 제외)
- [ ] rules/ 파일이 자동 로딩되는지 확인
- [ ] 최종 CLAUDE.md 50줄 이하인지 확인

## 수행 가능성 검증 (마지막 단계)

정리 완료 후, CLAUDE.md + rules/ 전체를 한 줄씩 검증한다.

1. 각 지시사항이 Claude Code가 실제 보유한 도구로 수행 가능한지 판별
2. 수행 불가능한 항목 발견 시 목록으로 보고하고 사용자에게 수정 여부를 질문
3. 사용자 승인 시 수행 가능한 표현으로 수정

수행 불가능 예시:
- 키보드 단축키 조작 (Shift+Tab 등) → `EnterPlanMode` 도구 호출로 대체
- 자동 투표/토론 메커니즘 → 병렬 Task + 수동 종합으로 대체
- 존재하지 않는 파일/경로 참조 → 실제 경로로 수정 또는 삭제
