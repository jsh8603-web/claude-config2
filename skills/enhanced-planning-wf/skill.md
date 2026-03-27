---
tags:
  - type/skill
  - domain/coding
  - load/trigger
name: Enhanced 계획 워크플로우
description: |
  사용자가 "계획 wf", "강화 계획", "상세 계획" 등을 요청할 때 동작하는 스킬.
  Phase 0~4 구조에 Agent Team 설계 검증, audit 출력 스타일,
  교차 검증 옵션, 의존성 그룹화 계획을 통합.
---

(root: CLAUDE.md → Auto Trigger "계획 wf")

## 목적

기존 계획 워크플로우의 Phase 0~4 구조를 유지하면서,
다각도 설계 검증과 더 정밀한 오케스트레이션 계획을 추가한다.

산출물: `plan.md` (완성) + `.claude/orchestration-phase*.md`

## 트리거

- `계획 wf` → 이 스킬 사용
- `강화 계획` → 이 스킬 사용

---

## Phase 0: 초기 검토

1. plan.md 또는 사용자 요구사항 읽기
2. 실현 가능성 판별 (기술/비용/데이터 가용성/API 제한)
3. 불가능·비현실적 항목 → 사용자에게 보고 + 대안 제시
4. 사용자와 대화: 포함/제외 결정, MVP 범위 확정
   - **데스크톱**: AskUserQuestion 사용 가능
   - **Remote**: AskUserQuestion·EnterPlanMode 사용 금지 → 번호 매긴 텍스트 메시지로 출력 (`remote-session.md`). plan.md에 직접 Write/Edit로 작성.

## Phase 1: 아키텍처 설계

1. 기술스택 선정 (비용, 무료 티어, 확장성 고려)
2. DB 스키마 설계 (테이블, 관계, 인덱스, RLS)
3. 파이프라인/자동화 수준 결정
4. 인증/권한 구조 결정
5. plan.md 섹션 작성 → `rules/plan-template.md` 체크리스트 대조

**Agent Team 설계 검증** (M/L 규모 또는 사용자 요청 시):
```
에이전트 팀으로 이 아키텍처를 검증해줘:
- 팀원 1 (Technical Architect): 확장성, 기술 부채, 의존성 복잡도
- 팀원 2 (Devil's Advocate): 이 설계가 실패할 수 있는 시나리오
- 팀원 3 (Cost Optimizer): 비용 효율성, 무료 티어 활용, 운영 비용

각자 독립 분석 후 서로 비판. 합의된 개선점은 plan.md에 반영.
```

**교차 검증 옵션** (psmux 환경 + 고위험 아키텍처):
- cross-verify 스킬 연동 가능
- 다른 AI 모델의 관점을 추가 수집

**설계 패턴 참조** (해당 아키텍처 감지 시):

> **다중 소스/모델 결합(앙상블/투표) 설계 시** → Read `.claude/docs/patterns/multi-solver-consensus.md` (가중 투표, position-level 스코어링, 적응 학습)
> **임시 자원(세션/프로세스/잠금) 영속화 설계 시** → Read `.claude/docs/patterns/persistent-state-gc.md` (영속 파일, heartbeat GC, Optimistic UI)
> **반복 작업(감사/QA/모니터링)의 시간/비용 예산 관리 설계 시** → Read `.claude/docs/patterns/time-budget.md` (필수+채우기 전략, 초과 관리, 토큰/건수 예산)

## Phase 2: UI/UX 설계 (웹앱/모바일앱)

CLI 도구, 배치 스크립트 등 UI 없는 프로젝트는 건너뜀.

1. 경쟁앱/유사서비스 조사 (한국 + 해외, 최소 5개)
   - App Store/Play Store 스크린샷 확인
   - 핵심 UI 패턴 추출 (레이아웃, 네비게이션, 색감)
2. 디자인 시스템 정의
   - 디자인 원칙 (사용 맥락 기반, 예: "한 손 조작")
   - 색상 팔레트 (Primary + Neutral + Semantic, 구체적 hex)
   - 타이포그래피 (폰트, 크기, 굵기, 행간 테이블)
   - 아이콘 시스템 (라이브러리 선정 + 커스텀 규격)
   - 간격 + 터치 영역 (최소 크기, 둥근 모서리 규격)
3. 레이아웃 와이어프레임 (ASCII, 주요 화면별)
4. 컴포넌트 스타일 테이블 (배경/테두리/그림자/라운드)
5. 경쟁앱 레퍼런스 테이블 (앱명 + 참고포인트 + 스토어 링크)
6. plan.md에 디자인 가이드 섹션 작성

## Phase 3: 구현 상세 검증 (Coder Readiness Check)

코더 관점에서 plan.md를 통독하여 애매한 부분 제거.

**체크리스트:**
- [ ] 환경변수 목록 (이름 + 용도 + 발급처)
- [ ] 클라이언트 설정 (브라우저/서버/admin 구분)
- [ ] API Route 스펙 (메서드, 파라미터, 응답 구조)
- [ ] 외부 API 엔드포인트 (URL, 헤더, 파라미터, 응답)
- [ ] DB 쿼리 예시 (주요 기능별 SQL/ORM)
- [ ] 매핑 테이블 (외부 코드 → 내부 분류)
- [ ] 알고리즘 로직 (유사도, 스코어링, 필터링 등)
- [ ] 배포/크론 구조 (GitHub Actions, Vercel 등)
- [ ] Rate limit/쿼터 (서비스별 제한치)
- [ ] 지역/좌표 범위 (서비스 영역 바운딩 박스)

**규칙:**
- 모호한 표현("적절히", "필요시") → 구체적 수치/조건으로 변경
- 빈 곳 발견 → 즉시 보완 (사용자 확인 불필요)
- 외부 API는 실제 엔드포인트 + 응답 예시까지 명시

**audit 출력 스타일 적용**:
```
/output-style audit
```
→ 모든 판단에 근거 + 신뢰도 표기 → 모호한 부분 자동 식별

**검증 결과 표 형식**:
```markdown
| 항목 | 판정 | 근거 | 신뢰도 |
|------|------|------|--------|
| DB 스키마 완전성 | PASS | 모든 테이블 정의 확인 | 확실 |
| 외부 API 엔드포인트 | PARTIAL | Kakao API만 확인, Naver 미확인 | 낮음 |
```

검증 완료 후 기본 스타일로 복원:
```
/output-style default
```

## Phase 4: 오케스트레이션 계획

1. 규모 판정: S (1~2 모듈 → 직접), M (3~4 → 팀), L (5+ → 팀)
2. Module 분할 + Coder 배정표 작성
3. **의존성 그룹화** 포함:
   ```markdown
   | 모듈 | Coder | 의존성 그룹 | 병렬 가능 |
   |------|-------|-----------|----------|
   | Auth | Coder-1 | Group A | Yes (독립) |
   | UserProfile | Coder-1 | Group A | No (Auth 후 순차) |
   | Product | Coder-2 | Group B | Yes (독립) |
   | Cart | Coder-3 | Group C | Yes (독립) |
   ```
4. **batch 판정**: 모듈 10개+ AND 패턴 동일 → `batch` 사용 권장
5. `.claude/orchestration-phase*.md` 생성 (Phase별 Coder 배정 + 의존성 순서)
6. 사용자에게 "코딩 wf 실행 가능" 안내

## 사용자 대화 지점

각 Phase 완료 시 결과 공유 + 다음 Phase 진행 확인.
- **데스크톱**: AskUserQuestion 사용 가능
- **Remote**: 번호 매긴 텍스트 메시지로 출력 (`remote-session.md`)

Phase 0~1은 반복 가능 (사용자 피드백 반영 → 재설계).
Phase 2~3은 자율 실행 (조사/검증 결과만 보고).
