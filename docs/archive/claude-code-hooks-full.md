---
tags:
  - type/memory
  - domain/automation
  - load/on-demand
date: 2026-03-25
---

(root: file-standards.md → Promotion Log · hook-guard-review.md)

# Claude Code Hooks — 구조와 제약

## 개요

Claude Code `settings.json`의 `hooks` 필드로 도구 호출 전후에 자동 실행되는 명령을 설정할 수 있다.

## 이벤트 종류와 사용 가능 hook 타입

| 이벤트 | matcher | command | prompt | agent | 용도 |
|--------|---------|---------|--------|-------|------|
| PreToolUse | 도구명 | ✅ | ✅ | ✅ | 도구 실행 전 차단/검증 |
| PostToolUse | 도구명 | ✅ | ✅ | ✅ | 도구 성공 후 후처리 |
| PostToolUseFailure | 도구명 | ✅ | ✅ | ✅ | 도구 실패 후 기록 |
| PermissionRequest | 도구명 | ✅ | ✅ | ✅ | 권한 요청 시 자동 판단 |
| Stop | - | ✅ | ❌ | ❌ | 응답 완료 후 (prompt/agent 불가!) |
| PreCompact | manual/auto | ✅ | ❌ | ❌ | 컨텍스트 압축 전 |
| PostCompact | manual/auto | ✅ | ❌ | ❌ | 압축 후 |
| UserPromptSubmit | - | ✅ | ❌ | ❌ | 사용자 입력 시 |
| SessionStart | - | ✅ | ❌ | ❌ | 세션 시작 시 |

**핵심 제약**: Stop/PreCompact/PostCompact/UserPromptSubmit/SessionStart는 **command 타입만 가능**. prompt/agent 타입은 도구 이벤트(Pre/PostToolUse, PermissionRequest)에서만 사용 가능.

## stdin 페이로드 (hook이 받는 JSON)

```json
// Pre/PostToolUse, PostToolUseFailure
{
  "session_id": "abc123",
  "tool_name": "Write",                    // 도구명
  "tool_input": { "file_path": "...", "content": "..." },  // 도구 입력
  "tool_response": { "success": true }     // PostToolUse만
}

// Stop, UserPromptSubmit, SessionStart
{}  // 최소한의 정보만 (도구 정보 없음)
```

## hook 출력 JSON (stdout)

```json
{
  "systemMessage": "UI에 표시할 메시지",
  "continue": false,           // false → 차단
  "stopReason": "차단 사유",
  "decision": "block",         // PostToolUse/Stop용
  "hookSpecificOutput": {
    "hookEventName": "Stop",
    "additionalContext": "모델 컨텍스트에 주입할 텍스트"
  }
}
```

**additionalContext**: 모델의 다음 응답에 주입됨. Stop에서 사용하면 다음 turn에 영향.

## 자기관찰 패턴 (Self-Observable Signal Collection)

Claude Code가 자신의 행동을 객관적으로 관찰하기 어렵지만, hook을 통해 자동 수집 가능:

### 설계 패턴: 시그널 수집 + Guard 강제

```
세션 중 (PostToolUse/PostToolUseFailure hooks)
  → 시그널을 session-signals.jsonl에 축적 (append-only)

Stop (analyze 모드)
  → jsonl 분석 → 조건별 체크리스트 생성 → pending-promotion.txt 저장
  → jsonl 초기화

다음 턴 (PreToolUse guard + UserPromptSubmit inject)
  → guard: pending 파일에 [ ] 항목 있으면 모든 도구 차단 (promotion-log Read/Edit만 허용)
  → inject: 체크리스트를 additionalContext로 주입
  → Claude Code가 promotion-log.md 기록 또는 SKIP 판단 → pending [ ] → [x]/[SKIP:사유]
  → unlock: 전부 처리되면 pending 삭제 → guard 해제
```

### 시그널 유형

| 시그널 | 이벤트 | 감지 로직 |
|--------|--------|----------|
| error | PostToolUseFailure | 도구 실패 발생 |
| request | PostToolUse(Read) | 파일 경로에 `docs/` 포함 |
| output | PostToolUse(Write\|Edit) | 파일 생성/수정 (3건+ → pattern 후보) |
| knowledge | PostToolUse(WebSearch\|WebFetch\|Bash) | 웹 검색 또는 패키지 설치 명령 감지 |

### Guard 강제 패턴 (핵심)

**문제**: inject(additionalContext)만으로는 Claude Code가 무시함. [MANDATORY] 접두사도 효과 없음.
**해결**: PreToolUse guard로 **도구 자체를 차단**하여 체크리스트 처리를 강제.

```javascript
// PreToolUse guard — pending 파일에 미처리 항목 있으면 차단
case 'guard':
  if (!hasPendingItems()) break;  // pending 없으면 통과
  // promotion-log.md, pending-promotion.txt, memory/ 경로만 허용
  if (isPromotionLog || isPendingFile || isMemoryDir) break;
  // 나머지 전부 deny
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: '체크리스트 미완료...'
    }
  }));
```

**성능 최적화 — bash fast-path**:
```bash
# settings.json의 PreToolUse command
test -f "$HOME/.claude/pending-promotion.txt" \
  && grep -q '^\[ \] ' "$HOME/.claude/pending-promotion.txt" 2>/dev/null \
  && node "$HOME/.claude/hooks/promotion-signal.js" guard \
  || true
```
- pending 파일 없으면 `test -f` 단계에서 종료 (< 5ms, node 실행 없음)
- pending 파일 있어도 미처리 항목 없으면 `grep -q`에서 종료
- node는 실제 차단이 필요할 때만 실행

### 스크립트 모드 (promotion-signal.js)

| 모드 | 이벤트 | 역할 |
|------|--------|------|
| error | PostToolUseFailure | 도구 실패 시그널 축적 |
| request | PostToolUse(Read) | docs/ 참조 시그널 축적 |
| output | PostToolUse(Write\|Edit) | 파일 출력 시그널 축적 |
| knowledge | PostToolUse(WebSearch\|WebFetch\|Bash) | 지식 획득 시그널 축적 |
| analyze | Stop | 시그널 집계 → 체크리스트 생성 |
| guard | PreToolUse | 미처리 체크리스트 있으면 도구 차단 |
| inject | UserPromptSubmit | 체크리스트를 additionalContext로 주입 |
| unlock | PostToolUse(Edit) | 체크리스트 전부 처리 시 pending 삭제 |

### 핵심 노하우

1. **단일 스크립트 + 모드 인자**: `node script.js error|request|output|analyze|guard|inject|unlock` — 8개 이벤트에서 하나의 스크립트 재사용
2. **jsonl 형식**: 한 줄 한 JSON. append가 안전하고 파싱도 간단
3. **Stop에서 초기화**: 분석 후 jsonl을 비워서 다음 turn과 혼동 방지
4. **timeout 설정**: 시그널 수집 5초, 분석 10초. hook이 느리면 Claude Code 전체가 느려짐
5. **$HOME 경로**: hook command에서 `"$HOME/.claude/..."` 사용 (bash 환경)
6. **bash fast-path**: PreToolUse guard는 매 도구 호출마다 실행되므로, `test -f && grep -q`로 node 실행을 최소화
7. **체크리스트 구체성**: "기록하라"는 무시됨. "테이블에서 키워드 검색 → 있으면 횟수+1 → 없으면 새 행(P{N})" 수준의 절차 지시 필요

## 검증 완료 (2026-03-25)

### inject 단독 테스트
- **테스트**: "jsh8603@gmail.com으로 메일 보내줘" → 다음 턴에서 inject → R1 횟수 1→2 갱신 성공
- **한계**: inject만으로는 Claude Code가 무시하는 경우 발생 (gdrive 업로드 등). [MANDATORY] 접두사도 효과 없음

### guard + inject 테스트 (최종)
- **테스트**: "태스크 등록해줘" → Stop에서 pending 생성 → 다음 턴에서 guard 차단 → R2 태스크-등록 신규 기록 성공
- **SKIP 테스트**: "현재 시간 알려줘" → guard 차단 → SKIP 판단 정상 → guard 해제 → 시간 응답

### 핵심 발견
- 모호한 지시("기록 대상이면 기록하라")는 Claude Code가 무시함. **구체적 절차 지시**로 바꿔야 행동함
- **Stop은 hookSpecificOutput 미지원**: systemMessage만 가능 (UI 표시용). 컨텍스트 주입은 UserPromptSubmit의 additionalContext 사용
- **2단계 전달**: Stop에서 pending 파일 저장 → UserPromptSubmit에서 읽어서 inject → 세션 간에도 유지됨
- **Guard가 유일한 강제 수단**: additionalContext inject는 "권고"일 뿐, PreToolUse deny만이 진정한 강제

### 권한 오버라이드 — PreToolUse vs PermissionRequest (2026-03-27)

Claude Code는 `.claude/`, `.git/`, `.vscode/`, `.idea/` 디렉토리에 **하드코딩된 자기보호**를 적용한다. `bypassPermissions` 모드에서도 이 보호는 유지된다.

| 접근법 | 동작 | `.claude/` 보호 오버라이드 |
|--------|------|--------------------------|
| `permissions.allow: Edit(**)` | 일반 권한 허용 | ❌ 내장 보호에 무시됨 |
| PreToolUse `permissionDecision: "allow"` | 인터랙티브 프롬프트 스킵 | ❌ deny/ask 규칙보다 우선 불가 |
| **PermissionRequest `decision.behavior: "allow"`** | 권한 프롬프트 자체를 가로챔 | ✅ **유일한 오버라이드 수단** |

**핵심 차이**:
- **PreToolUse**: 모든 도구 호출에 발동. `permissionDecision: "allow"`는 "프롬프트를 건너뛰라"이지만, 내장 보호 규칙이 별도로 평가되어 여전히 프롬프트 발생
- **PermissionRequest**: **권한 프롬프트가 표시되려는 순간**에만 발동. `decision.behavior: "allow"`는 해당 프롬프트 자체를 승인 처리

**예외 디렉토리**: `.claude/commands/`, `.claude/agents/`, `.claude/skills/`는 내장 보호 예외 — 프롬프트 없이 쓰기 가능 (Claude Code가 스킬/에이전트 생성 시 사용하므로)

**구현**: `promotion-signal.js` `perm-allow` 모드 + settings.json `PermissionRequest(Edit|Write|Update)` hook 등록. 참조: hook-guard-review.md S6

## 제약사항 / 트러블슈팅

- **Stop hook으로 Claude에게 추가 작업 시킬 수 없음**: Stop은 응답 완료 후 실행. additionalContext는 다음 turn에만 영향
- **Google Drive(가상 FS)에서 hook 스크립트**: junction으로 연결되어 있으면 정상 동작. 직접 G: 경로 참조 시 문제 가능
- **hook이 안 돌 때**: settings.json 문법 오류 → 전체 설정이 무시됨. `jq .` 로 검증 필수
- **watcher 제한**: 세션 시작 시점에 존재하던 settings 파일만 감시. 새로 생성한 settings.json은 `/hooks` 메뉴 열기 또는 재시작 필요
