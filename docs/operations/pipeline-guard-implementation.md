# Pipeline Guard 스크립트 작성 및 설정 가이드

> 이 문서는 `pipeline-discipline.md` §4 원칙에 따라 프로젝트에 새로운 하드 가드(PreToolUse) 스크립트를 구축/설정할 때만 읽으십시오. 일반 작업 중에는 읽을 필요가 없습니다.

### 보호 파일 목록 선언

가드 스크립트 또는 프로젝트 `CLAUDE.md`에 보호 대상을 명시:

```javascript
const PROTECTED_FILES = [
  'CLAUDE.md',
  '.claude/rules/',
  '.claude/docs/',
  '.claude/skills/*/SKILL.md',
  'scripts/*-guard.mjs',
  'settings.local.json'
];
```

### 가드 최소 기능

```javascript
// PreToolUse — Edit/Write 인터셉트
// 1. 보호 파일 수정 시 → progress.md에 체크리스트 존재 확인
// 2. 미완료 이슈 시 → 다른 파일 수정 차단
// 3. Phase 게이트 → 미완료 Phase에서 다음 Phase 파일 수정 차단
```

### settings.local.json 등록

```json
{
  "hooks": {
    "PreToolUse": [{
      "matcher": "Edit|Write",
      "hooks": [{
        "type": "command",
        "command": "node {프로젝트경로}/scripts/checklist-guard.mjs",
        "timeout": 10
      }]
    }]
  }
}
```
