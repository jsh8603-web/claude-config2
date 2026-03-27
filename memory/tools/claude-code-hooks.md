---
tags:
  - type/memory
  - domain/automation
  - load/on-demand
date: 2026-03-25
---

(root: file-standards.md → Promotion Log · hook-guard-review.md)

# Claude Code Hooks — 구조와 제약

## 핵심 요약

- `settings.json`의 `hooks` 필드로 도구 호출 전후에 자동 실행되는 명령 설정
- **9개 이벤트**: PreToolUse, PostToolUse, PostToolUseFailure, PermissionRequest, Stop, PreCompact, PostCompact, UserPromptSubmit, SessionStart
- **핵심 제약**: Stop/PreCompact/PostCompact/UserPromptSubmit/SessionStart는 **command 타입만** 가능
- **자기관찰 패턴**: 시그널 수집(PostToolUse) → 분석(Stop) → 체크리스트 → Guard 강제(PreToolUse deny)
- **Guard가 유일한 강제 수단**: additionalContext inject는 "권고"일 뿐, PreToolUse deny만이 진정한 강제
- **PermissionRequest**: `.claude/` 등 내장 보호 디렉토리의 유일한 오버라이드 수단 (PreToolUse allow로는 불가)
- **bash fast-path**: `test -f && grep -q` → node는 필요할 때만 실행 (성능 최적화)
- **단일 스크립트**: `promotion-signal.js` 하나에 8개 모드로 분기

**전문**: `~/.claude/docs/archive/claude-code-hooks-full.md`
