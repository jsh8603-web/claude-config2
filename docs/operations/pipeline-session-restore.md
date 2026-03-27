# 세션 복원 하드 가드(Session Restore Guard) 구축 세부 가이드

> 이 문서는 `pipeline-discipline.md` §6 원칙에 따라 세션 복원을 강제하는 인프라 스크립트를 구축할 때만 읽으십시오. 일반 작업 중에는 읽을 필요가 없습니다.

### 메커니즘 (타임스탬프 기반)

- `progress.md`와 같은 폴더에 `.restore-marker` 파일 사용
- PreToolUse(Edit|Write|Bash): `marker 없음 OR marker.mtime < progress.mtime` → **차단**
- PostCompact 훅: marker 삭제 → 재복원 강제
- 복원 완료 후: `touch .restore-marker` → 차단 해제
- 대화 이어받기: 이전 세션이 progress.md 갱신 → marker 자동 stale → 차단

### 데드락 방지 (필수)

가드 스크립트는 stdin에서 `tool_input`을 파싱하여 다음을 **예외 허용**:
- `touch .restore-marker` (Bash command에 `.restore-marker` 포함)
- `progress.md` 편집 (file_path가 `progress.md`로 끝남)

progress.md 편집 후에도 marker가 stale 되므로 `touch .restore-marker` 재실행 필수.

```javascript
// session-restore-guard.mjs — PreToolUse(Edit|Write|Bash)
// 0. stdin 파싱 → .restore-marker 또는 progress.md 대상이면 즉시 통과
// 1. progress.md 존재 확인
// 2. .restore-marker 존재 + mtime 비교
// 3. marker 없음 OR marker < progress → { decision: "block", reason: "세션 복원 필수" }
// 4. marker >= progress → 통과
```

### PostCompact 훅

대화 압축 후 자동으로 marker를 삭제하고 progress.md 경로를 출력하여 재로드를 유도.

```json
{
  "hooks": {
    "PostCompact": [{
      "matcher": "",
      "hooks": [{
        "type": "command",
        "command": "node {프로젝트경로}/scripts/post-compact-restore.mjs",
        "timeout": 10
      }]
    }]
  }
}
```
