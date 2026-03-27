---
tags:
  - type/skill
  - domain/verification
  - load/trigger
name: 멀티 모델 교차 검증
description: |
  사용자가 교차 검증, 크로스 체크, 멀티 모델 검증, 다른 AI와 비교,
  또는 "검증해줘/확인해줘/다른 관점에서 봐줘"를 요청할 때 동작하는 스킬.
  Codex, Gemini 등을 병렬 실행하여 독립 분석 후 결과를 종합한다.
---

(root: planning-wf → 교차 검증 옵션 · triggers 스킬)

## 목적

Claude Code가 팀 리드로서 Codex CLI / Gemini CLI 등
다른 AI 모델을 병렬 실행하여 동일 과제를 독립 분석하게 한 뒤,
**구조화된 비교 매트릭스**로 결과를 종합하여 더 신뢰도 높은 결론을 도출한다.

## 전제 조건

- 최소 1개 이상의 외부 CLI 에이전트 설치 필요
- 설치 여부 확인:
  ```bash
  ls "/c/Users/jsh86/AppData/Roaming/npm/codex" 2>/dev/null && echo "codex:available"
  ls "/c/Users/jsh86/AppData/Roaming/npm/gemini" 2>/dev/null && echo "gemini:available"
  ```

## CLI 실행 레퍼런스

### Gemini CLI (Gemini 2.5 Pro)
```bash
GEMINI="/c/Users/jsh86/AppData/Roaming/npm/gemini"
"$GEMINI" -p "프롬프트"
"$GEMINI" -p "$(cat /tmp/cross-verify-prompt.md)"
```
- API 키: `GEMINI_API_KEY` (settings.json env에 설정됨)

### Codex CLI (GPT-5.3 Codex)
```bash
CODEX="/c/Users/jsh86/AppData/Roaming/npm/codex"
"$CODEX" exec "프롬프트"
"$CODEX" exec "$(cat /tmp/cross-verify-prompt.md)"
```
- API 키: `OPENAI_API_KEY` (settings.json env에 설정됨)
- **첫 실행 전 로그인 필수**: `printenv OPENAI_API_KEY | codex login --with-api-key`
- `exec` 없이 실행 = 인터랙티브 모드 (비대화형 불가)
- `-q`, `--quiet` 플래그는 존재하지 않음

## 워크플로우

### Step 1: 과제 정의 + 구조화된 프롬프트

1. 사용자 요청을 명확한 과제 문장으로 정리
2. **모든 모델에 동일한 구조화된 프롬프트** 작성:

```markdown
# 분석 과제
[과제 설명]

# 분석 대상
[코드/설계/결정사항]

# 요청 출력 형식
각 발견 사항에 대해:
1. 항목 ID (F1, F2, ...)
2. 카테고리 (보안/성능/설계/정확성)
3. 심각도 (Critical/Warning/Info)
4. 설명 (1-2문장)
5. 근거 (왜 이것이 문제인지)
6. 권장 수정 (구체적)
7. 신뢰도 (확실/높음/중간/낮음)
```

3. `/tmp/cross-verify-prompt.md`에 저장

### Step 2: 실행 모드 선택

#### 모드 A: psmux 내부 (pane 분할)
```bash
psmux split-window -h "$GEMINI -p '$(cat /tmp/cross-verify-prompt.md)' 2>&1 | tee /tmp/cv-gemini.txt; read"
psmux split-window -v "$CODEX exec '$(cat /tmp/cross-verify-prompt.md)' 2>&1 | tee /tmp/cv-codex.txt; read"
```

#### 모드 B: psmux 외부 (병렬 Bash)
```bash
# 두 호출을 같은 메시지에서 병렬 Bash 호출로 실행 (run_in_background)
"$GEMINI" -p "$(cat /tmp/cross-verify-prompt.md)" 2>&1 | head -200
"$CODEX" exec "$(cat /tmp/cross-verify-prompt.md)" 2>&1 | head -200
```

### Step 3: 구조화된 비교 분석

> **합의 알고리즘 정밀화 필요 시** → Read `.claude/docs/patterns/multi-solver-consensus.md` (가중 투표, confusion map, position-level 분해, 적응 학습)

Claude(팀 리드)가 **비교 매트릭스**로 결과를 종합:

```markdown
## 교차 검증 비교 매트릭스

| 항목 ID | 카테고리 | Claude | Gemini | Codex | 합의 |
|---------|---------|--------|--------|-------|------|
| F1 | 보안 | Critical | Critical | - | 2/3 동의 |
| F2 | 성능 | Warning | - | Warning | 2/3 동의 |
| F3 | 설계 | - | Warning | Critical | 이견 |
```

### Step 4: 합의 분석 + 최종 결론

```markdown
## 교차 검증 결과

### 전원 합의 (신뢰도: 확실)
- [F1] [설명] — Claude, Gemini, Codex 모두 동의

### 다수 합의 (신뢰도: 높음)
- [F2] [설명] — 2/3 동의 (미발견: [모델명])
  - 미발견 이유 분석: [해당 모델이 놓친 이유 추론]

### 이견 존재 (신뢰도: 중간)
- [F3] [설명]
  - Claude: [의견 + 근거]
  - Gemini: [의견 + 근거]
  - Codex: [의견 + 근거]
  - **판정**: [Claude의 최종 판단 + 왜 이 판단이 맞는지]

### 단독 발견 (신뢰도: 낮음 — 추가 검증 권장)
- [F4] [설명] — [모델명]만 발견
  - 오탐 가능성: [높/중/낮] — [근거]

### False Positive 후보
- [항목] — [왜 오탐이라고 판단했는지]
```

## 적합한 사용 케이스

| 적합                | 부적합            |
| ----------------- | -------------- |
| 아키텍처 설계 검증        | 단순 코드 수정       |
| 보안 취약점 분석         | 스타일/포매팅 문제     |
| 복잡한 알고리즘 정확성      | 이미 테스트로 검증된 기능 |
| 중요한 의사결정 전 다각도 분석 | 일상적인 개발 작업     |
|                   |                |

## 주의사항

- 외부 에이전트 API 비용 별도 발생
- 과제가 단순하면 비용 대비 효과 낮음
- Codex 401 에러 시: `printenv OPENAI_API_KEY | codex login --with-api-key` 재실행
- 구조화된 프롬프트가 핵심 — 프롬프트 형식이 동일해야 비교 가능
