---
tags:
  - type/doc
  - domain/design-pattern
  - load/on-demand
---

(root: CLAUDE.md → Multi-Agent · coding-wf S-2~Phase 4 "피드백/실패 시")

# Reentry Logic — 실패 시 재투입 + 무한 루프 방지

on-demand 참조. 에이전트/파이프라인에서 실패 시 자동 재시도하되 무한 루프를 방지하는 설계 시 적용.

## 핵심 원리

에이전트 자동화에서 **실패 → 재시도**는 필수지만, **무제한 재시도는 무한 루프**를 유발한다.
재투입 횟수를 제한하고, 반복 실패 시 상위 판단자(Planner)를 개입시킨다.

```
Phase N 실행 → 결과 파싱 → 성공? → 다음 Phase
                            ↓ 실패
                     재투입 카운터 < 상한?
                      ├─ Yes → 피드백 전달 → 재실행
                      └─ No → 에스컬레이션 (Planner 재호출 or 사용자 확인)
```

## 재투입 유형별 설계

### 유형 1: 검증 실패 → 수정 → 재검증

**시나리오**: Guardian(리뷰어)이 문제 발견 → Coder에게 수정 요청 → Guardian 재검증

```
Guardian 결과 파싱:
  "수정필요: 없음" → 통과, 다음 Phase
  "수정필요: {파일:문제}" → Coder 재투입

재투입 절차:
  1. Guardian 피드백을 Coder 프롬프트에 포함
  2. Coder가 수정 실행
  3. Guardian 재검증 (동일 프롬프트 + 수정된 코드)
  4. 최대 2회 재투입 → 초과 시 에스컬레이션
```

**상한: 2회** — 근거: 1회차 수정으로 대부분 해결, 2회차까지 안 되면 근본적 재설계 필요

### 유형 2: 테스트 실패 → 수정 → 재테스트

**시나리오**: Tester가 빌드/테스트 실패 보고 → Coder에게 수정 요청 → Tester 재실행

```
Tester 결과 파싱:
  "결과: PASS N, FAIL 0" → 통과
  "결과: PASS N, FAIL M" → Coder 재투입

재투입 절차:
  1. 실패 로그를 Coder 프롬프트에 포함
  2. Coder가 수정 실행
  3. Tester 재실행
  4. 최대 3회 재투입 → 초과 시 사용자 확인
```

**상한: 3회** — 근거: 테스트 실패는 단순 수정으로 해결 가능한 경우가 많아 검증보다 +1회

### 유형 3: 복잡 재투입 → Planner 개입

**트리거 조건** (둘 중 하나):
- Guardian `수정필요` 항목이 **3개 이상**
- 동일 Phase 재투입이 **2회차**

```
복잡 재투입 절차:
  1. Planner(opus) 재호출
  2. Planner 입력: Guardian 피드백 전문 + 원본 코드 + Coder 수정 이력
  3. Planner 출력: 정확한 Coder 재투입 지시 (파일별 수정 내용 명시)
  4. Coder가 Planner 지시대로 수정
  5. Guardian/Tester 재검증
```

**이유**: 수정 항목이 많거나 반복 실패하면 Coder가 개별 피드백만으로 전체 그림을 못 봄. Planner가 전체를 조감하고 정확한 지시를 생성해야 수렴.

## 결론 형식 표준화

오케스트레이터가 기계적으로 파싱하기 위한 서브에이전트 출력 형식:

### Guardian 출력
```
수정필요: {파일:문제}, {파일:문제}
수정필요: 없음
의존성위험: {파일A:파일B:공유자원}
의존성위험: 없음
```

### Tester 출력
```
결과: PASS 5, FAIL 2
[실패 로그 전문]
```

### 파싱 로직 (오케스트레이터)
```javascript
// Guardian
const needsFix = !output.includes('수정필요: 없음');
const fixItems = output.match(/수정필요: (.+)/)?.[1].split(', ') || [];
const isComplex = fixItems.length >= 3;

// Tester
const testMatch = output.match(/결과: PASS (\d+), FAIL (\d+)/);
const hasFail = testMatch && parseInt(testMatch[2]) > 0;

// 재투입 판정
if (needsFix && reentryCount < MAX_GUARDIAN_REENTRY) { reenter('coder', fixItems); }
if (needsFix && (isComplex || reentryCount >= 2)) { reenter('planner', fullContext); }
if (hasFail && reentryCount < MAX_TESTER_REENTRY) { reenter('coder', failLog); }
if (hasFail && reentryCount >= MAX_TESTER_REENTRY) { escalateToUser(); }
```

## 재투입 프롬프트 설계

### Coder 재투입 프롬프트 구조
```
# 수정 요청 (재투입 {N}회차)

## Guardian/Tester 피드백
{피드백 전문}

## 수정 대상
{파일:문제} 목록

## 이전 수정 이력 (2회차+)
{1회차 수정 내용 요약}

## 지시
위 피드백을 반영하여 수정하세요.
수정 후 결론: "수정완료: {파일}" 형식으로 보고.
```

### Planner 재호출 프롬프트 구조
```
# 복잡 수정 분석 요청

## Guardian 피드백
{전문}

## Coder 수정 이력
{1~2회차 수정 내용}

## 원본 코드
{관련 파일}

## 지시
Guardian 피드백과 수정 이력을 분석하여,
각 Coder에게 정확한 수정 지시를 생성하세요.
파일별로 구체적 변경 내용을 명시.
```

## 상한값 가이드라인

| 재투입 유형 | 권장 상한 | 에스컬레이션 |
|------------|----------|------------|
| 검증(Guardian) → 수정 | **2회** | Planner 재호출 |
| 테스트(Tester) → 수정 | **3회** | 사용자 확인 |
| Planner 재호출 | **1회** | 사용자 확인 (자동 해결 한계) |
| 전체 wf 재시작 | **불가** | 사용자가 명시적 요청 시만 |

## 무한 루프 방지 체크리스트

새 재투입 로직 설계 시:

- [ ] 각 재투입 유형별 상한 횟수 설정
- [ ] 카운터를 Phase 단위로 관리 (Phase 전환 시 리셋)
- [ ] 상한 초과 시 에스컬레이션 경로 정의 (Planner / 사용자)
- [ ] 복잡 재투입 트리거 조건 정의 (항목 수 or 반복 횟수)
- [ ] 결론 형식 표준화 (기계적 파싱 가능하게)
- [ ] 재투입 프롬프트에 이전 이력 포함 (같은 실수 반복 방지)
- [ ] 에스컬레이션 시 전체 컨텍스트 전달 (피드백 + 수정 이력 + 원본)

## 적용 판단 기준

이 패턴이 필요한 신호:
- 에이전트가 같은 에러를 반복 수정 시도 → 상한 + Planner 개입 필요
- 실패 시 무한 재시도로 비용/시간 폭발 → 상한 필수
- 수정 항목이 많으면 Coder가 전체 그림을 못 봄 → Planner 재호출
- 자동화인데 결국 사용자가 개입해야 할 때 → 에스컬레이션 경로 필요
