---
tags:
  - type/skill
  - domain/coding
  - load/trigger
name: E2E 테스트 파이프라인
description: |
  사용자가 E2E 테스트, Playwright 테스트, 테스트 자동화, 테스트 시나리오 작성,
  또는 "테스트 만들어줘/생성해줘"를 요청할 때 동작하는 스킬.
  3단계 파이프라인(플래너→제너레이터→힐러)으로 자동화된 테스트를 생성한다.
---

(root: triggers 스킬 "E2E 테스트 만들어줘")

## 목적

웹 프로젝트의 E2E 테스트를 3단계 파이프라인으로 자동 생성·검증·수정하는 스킬.
Playwright 기반이며, 서브 에이전트 병렬 처리로 속도를 극대화한다.

## 전제 조건

- 프로젝트에 Playwright 설치 필요 (`npm install -D @playwright/test`)
- `playwright.config.ts` 존재 확인 (없으면 생성)

## 핵심 원칙: 생성만으로는 부족하다

AI 생성 테스트의 3대 실패 원인 (반드시 방지):
1. **Timing**: 잘못된 대기 조건 (하드코딩된 sleep 대신 조건 기반 대기)
2. **Brittle selectors**: 변경에 취약한 CSS 선택자 (role-based locator 우선)
3. **Shared state**: 테스트 간 인증, 데이터, 스토리지 상태 누출

## 3단계 파이프라인

### Step 1: 플래너 (Planner)

**grounding 필수** — 코드를 먼저 읽지 않으면 환각 테스트를 생성한다:

1. `playwright.config.ts` 읽기 (baseURL, timeout, workers)
2. 기존 `tests/` 디렉토리의 모든 `*.spec.ts` 읽기 (패턴 학습)
3. 테스트 대상 소스 코드 읽기 (API 엔드포인트, UI 컴포넌트)
4. 각 시나리오에 대해 마크다운 테스트 계획 작성:
   - 시나리오 ID, 이름, 설명
   - 사전 조건 (인증, 데이터 상태, rate limit 고려)
   - 테스트 스텝 (행동 → 기대 결과, **구체적 assertion 명시**)
   - 우선순위 (Critical / High / Medium / Low)
   - **의존성 그룹** (어떤 테스트끼리 상태를 공유하는지)
5. 계획 완료 후 사용자에게 검토를 요청한다

### Step 2: 의존성 그룹화 + 제너레이터 (Generator)

1. 테스트 시나리오를 **의존성 그룹**으로 분류:
   - 같은 상태(state)를 공유하거나 순서가 중요한 테스트 → 같은 그룹, `describe.serial`
   - 완전히 독립적인 테스트 → 다른 그룹 (별도 파일)
   - Rate limit 테스트 → 항상 마지막 그룹 (lockout 전파 방지)
2. 그룹 수만큼 `test-generator` 서브에이전트를 **병렬로** 스포닝:
   ```
   Agent(subagent_type="test-generator", model="sonnet", run_in_background=true)
   ```
3. 각 서브에이전트에게 전달:
   - 테스트 계획 (해당 그룹만)
   - 기존 테스트 파일의 패턴 (auth helper, import 스타일)
   - 소스 코드의 API/컴포넌트 정보

**서브에이전트 프롬프트에 반드시 포함**:
```
기존 테스트 패턴을 먼저 학습한 뒤 일관된 스타일로 작성해라.
모든 assertion은 status 코드 + 응답 shape + 내용 검증을 포함해야 한다.
테스트 이름은 행동을 서술해라 (e.g., "correct PIN returns JWT token").
```

### Step 3: 힐러 (Healer)

1. 생성된 테스트를 일괄 실행: `npx playwright test --reporter=line`
2. 실패한 테스트를 식별
3. 실패 테스트를 `test-healer` 서브에이전트에 위임:
   ```
   Agent(subagent_type="test-healer", model="sonnet")
   ```
4. 힐러의 실패 분류법:
   - **Category 1 (Test Bug)**: 테스트 수정 (잘못된 기대값, 누락된 setup)
   - **Category 2 (Code Bug)**: 소스 코드 수정 (테스트가 맞고 코드가 틀림)
   - **Category 3 (Environment)**: 보고만 (서버 미실행, 환경변수 누락)
5. 수정 후 재실행 (최대 3회)
6. 3회 초과 시 사용자에게 보고

## Assertion 품질 기준

**필수**: 모든 테스트는 다음 3가지 레벨을 포함:
1. **Status 검증**: `expect(res.status()).toBe(200)`
2. **Shape 검증**: `expect(body).toHaveProperty('id')`, `expect(Array.isArray(body.items)).toBe(true)`
3. **Content 검증**: `expect(body.name).toBe('test-wake')` (결정적 값이 있을 때)

**금지**: status 코드만 검증하는 테스트 (예: `expect(res.ok()).toBeTruthy()` 단독)

## 출력물

- `tests/e2e/` 디렉토리에 `*.spec.ts` 파일들
- 테스트 계획 마크다운 문서 (선택적 보존)

## 주의사항

- 기존 테스트 파일이 있으면 덮어쓰지 않고 신규 파일만 생성
- Rate limit 테스트는 항상 파일/실행 순서에서 마지막
- Auth 토큰은 `beforeAll`에서 1회 발급, 재사용
- 병렬 에이전트 수는 그룹 수에 맞춤 (과도한 병렬화 방지)
