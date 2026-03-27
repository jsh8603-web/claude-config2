# Global Instructions

## Obsidian Vault ? Junction

- 파일 생성/수정 시 반드시 \~/.claude/\ 경로 사용 (볼트 절대경로 \G:\내 드라이브\...\ 직접 사용 대신 \~/.claude/\로 작성 ? Junction이 양방향 동기)
- \settings.json\, \pending-promotion.txt\ 등 Junction 외부 파일도 \~/.claude/\ 직접 경로 사용
- 파일 배치/태그 규칙 → \ules/file-standards.md\ (자동 로드)

## Environment

- OS: Windows 11 Pro, Shell: bash (Unix syntax)
- Language: 한국어 존댓말 보고, 코드/커밋은 영어

## Auto Triggers

- \md 정리\ → Read \.claude/docs/operations/md-cleanup.md\
- \코딩 wf\ / \수정 wf\ → enhanced-coding-wf 스킬
- \커밋\ → Read \.claude/docs/operations/commit-push.md\
- \계획 wf\ → enhanced-planning-wf 스킬
- \감사 wf\ / \승격 리뷰\ / \시스템 점검\ / \hook 테스트\ / \hook 구현\ → audit-wf 스킬
- \애니메이션 wf\ → animation-wf 스킬
- 태스크 등록 / PC 제어 / task-add → task-register 스킬
- \메일 보내줘\ → email-smtp 스킬
- \메일 가져와\ → gmail-fetch 스킬
- \드라이브 업로드\ → gdrive-upload 스킬
- \리뷰해줘\ / \검토해줘\ → code-review-team 스킬
- \교차 검증\ / \다른 관점에서 봐줘\ → cross-verify 스킬
- \E2E 테스트 만들어줘\ → test-pipeline 스킬
- \트리거 목록\ / \뭘 할 수 있어\ → triggers 스킬

## Workflow Principles

- 3개+ 파일 변경 예상 시 EnterPlanMode (1~2파일, wf 트리거 시 제외)
- 긴 코드 참조 시 경로 포인터, 설명 시 인라인 허용
- 커밋: conventional commits (feat/fix/refactor)
- 대규모 탐색은 Agent(Explore) 위임 (메인 컨텍스트 보호)

## Multi-Agent

- S (독립 모듈 1~2개) → 직접 수행
- M/L (독립 모듈 3개+) → \코딩 wf\ 또는 \수정 wf\ 스킬 트리거
- Excel/PBI 프로젝트 → 오케스트레이션 제외 (MCP 제약), \.claude/docs/domain/excel-powerbi.md\ 참조
- Guardian/Reentry 상세 → \.claude/docs/patterns/dynamic-guardian.md\, \.claude/docs/patterns/reentry-logic.md\

## 상황별 참조 (해당 시 Read)

### Hook/Guard 연계 (자동 트리거)

**구현 완료**: \hooks/promotion-signal.js\ ? 세션 시그널 수집 → 체크리스트 생성 → guard 차단 → 기록 강제
- 레지스트리: \.claude/docs/operations/hook-guard-review.md\
- 테스트: \.claude/docs/operations/hook-guard-test-plan.md\

| 상황 | 참조 대상 | 트리거 방식 |
|------|----------|------------|
| promotion-log ERROR 기록 후 | \.claude/docs/operations/self-improvement-loop.md\ | guard 강제 (hook 후보) |
| progress.md 존재 / 3단계+ 순차 작업 / 계획 작성 후 실행 시 | \.claude/docs/operations/pipeline-discipline.md\ | SessionStart hook 후보 |
| 코드 파일 Write/Edit 시 | \.claude/docs/operations/code-quality.md\ | PostToolUse hook 후보 |

### 시스템 감사

\감사 wf\ → audit-wf 스킬 (Phase 0.5~6.7). Obsidian 프로젝트(\D:\projects\Obsidian\) 또는 전역에서 실행.

### 키워드 매칭 (해당 상황 발생 시 Read)
| 상황 | 참조 대상 |
|------|----------|
| \/output-style audit\ 또는 \/output-style teaching\ 요청 시 | \output-styles/audit.md\ · \output-styles/teaching.md\ |
| N개 solver/모델 결과를 투표·가중합산하는 시스템 설계 시 | \.claude/docs/patterns/multi-solver-consensus.md\ |
| 세션·프로세스·잠금 등 임시 자원을 파일로 보존+좀비 자동 정리 설계 시 | \.claude/docs/patterns/persistent-state-gc.md\ |
| 반복 작업(감사/QA/모니터링)에 고정 시간 예산을 부여하고 자동 채우기 설계 시 | \.claude/docs/patterns/time-budget.md\ |
| 반복 감사 결과를 메타 분석하여 규칙·임계값을 점진 개선하는 루프 설계 시 | \.claude/docs/verification/audit-feedback-loop.md\ |
| config/임계값 파일에 version+changelog를 내장하여 변경 이유·효과를 추적하는 설계 시 | \.claude/docs/verification/config-versioning.md\ |
| 독립된 여러 감사 결과를 대조하여 시스템 수준 모순을 발견하는 설계 시 | \.claude/docs/verification/cross-audit.md\ |
| 대규모 DB를 N회 라운드로 전수 순환 커버하는 샘플링 QA 설계 시 | \.claude/docs/verification/cyclic-sampling.md\ |
| Claudian 정기 감사 실행 시 (승격·전파·연결검증·태그 유지보수) | \.claude/docs/verification/promotion-audit.md\ |
| promotion-log에 ERROR 기록 후 → 분류·수정·규칙갱신·테스트 절차 실행 시 | \.claude/docs/operations/self-improvement-loop.md\ |
| progress.md 존재, 3단계+ 순차 작업, 계획 작성 후 실행 시, \코딩 wf\/\수정 wf\ 발동 시 | \.claude/docs/operations/pipeline-discipline.md\ |
| 코드 파일(.ts/.js/.py) Write/Edit 시 (구조·함수길이·에러처리 규칙) | \.claude/docs/operations/code-quality.md\ |
| 프로젝트에 .env 존재 또는 환경변수 신규 추가·변경 시 | \.claude/docs/operations/env-manifest.md\ |
| Excel/Power BI MCP·TMDL·DirectQuery 작업 시 | \.claude/docs/domain/excel-powerbi.md\ |
| NirCmd/AHK/Playwright/ffmpeg 등 PC 도구 사용 시 | \ules/pc-tools.md\ + \.claude/docs/pc-tools/\ |
