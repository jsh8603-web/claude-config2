---
tags:
  - type/doc
  - domain/coding
  - load/on-demand
---

(root: CLAUDE.md → Auto Trigger "커밋")

# 커밋 — 대화에서 직접 실행

## 트리거

`커밋` 또는 commit 요청 감지 시, 현재 대화에서 직접 git 명령을 실행한다.

## 절차 (3라운드)

### Round 1 — 상태 파악 (병렬 3호출)

동시에 실행:
- `git status`
- `git diff` (staged + unstaged)
- `git log --oneline -5`

### Round 2 — 커밋 실행

Round 1 결과를 분석하여 커밋 대상을 결정한다:
- **staged/unstaged 변경** → 해당 파일을 add
- **untracked 파일만 존재** → untracked 파일을 add (민감 파일 제외)
- **변경 없음 + untracked 없음** → "커밋할 변경사항 없음" 보고 후 종료

```bash
git add {파일1} {파일2} ... && git commit -m "$(cat <<'EOF'
{type}: {message}
EOF
)"
```

- `git add -A` 사용 금지 → 파일명 명시
- .env, credentials 등 민감 파일 제외

### Round 3 — push + 검증

upstream 설정 여부를 확인하여 분기:
```bash
git rev-parse --abbrev-ref --symbolic-full-name @{u} 2>/dev/null \
  && git push \
  || git push -u origin "$(git branch --show-current)"
git status
```

- upstream 미설정 시 `git push -u origin {현재브랜치}`로 자동 설정
- push 실패 시 에러만 보고 (force push 금지)
- git status로 커밋 성공 및 clean 상태 확인
- 결과 보고: 커밋 해시 + 변경 파일 수 + 커밋 메시지
