---
tags:
  - type/doc
  - domain/design-pattern
  - load/on-demand
---

(root: CLAUDE.md → 키워드 · coding-wf/planning-wf "시간예산 설계 시")

# Time-Budget — 시간 예산 기반 작업량 자동 조절

on-demand 참조. 반복 작업의 일정한 시간 투입을 보장하면서 가변 작업량을 자동 조절하는 설계 시 적용.

## 출처: babyplace 프로젝트 (감사 wf 30분 자동 채우기)

## 핵심 원리

반복 작업(감사, QA, 모니터링)은 **"할 수 있을 만큼"이 아니라 "정해진 시간만큼"** 수행해야 일정한 품질 투입이 보장된다. 시간이 남으면 자동으로 추가 작업을 선택하고, 초과하면 사유를 기록한다.

```
목표시간 설정 (예: 30분)
  → 필수 작업 실행 + 시간 측정
  → 남은 시간 계산
  → 남은 시간 > 0? → 자동 채우기 (옵션 A or B)
  → 초과? → 초과 사유 기록
```

## 시간 예산 구조

### 필수 작업 (시간 가변)
시간이 얼마나 걸리든 반드시 완료하는 작업:
- 신규 pending 전수 처리
- 에러/장애 즉시 대응
- 필수 분석 쿼리 실행

### 채우기 작업 (남은 시간에 맞춤)
필수 작업 후 남은 시간으로 수행하는 작업:

| 옵션 | 내용 | 선택 기준 |
|------|------|----------|
| **A: 커버리지 확대** | 순환 샘플링 비율 상향 | 미확인 건이 적을 때 |
| **B: 품질 심화** | flagged/borderline 건 직접 검토 | 미확인 건이 많을 때 |
| **혼합** | 시간 분할 적용 | 양쪽 모두 필요할 때 |

### 자동 선택 로직

```javascript
function selectFillStrategy(remainingMinutes, stats) {
  const uncheckedFlagged = stats.flaggedCount - stats.reviewedFlaggedCount;

  if (uncheckedFlagged > remainingMinutes * 2) {
    // flagged 미확인 건이 많으면 품질 심화 우선
    return { type: 'B', minutes: remainingMinutes };
  } else if (uncheckedFlagged > 0) {
    // 적당히 있으면 혼합
    const bMinutes = Math.ceil(uncheckedFlagged / 2);
    return {
      type: 'mixed',
      B: Math.min(bMinutes, remainingMinutes * 0.6),
      A: remainingMinutes - bMinutes
    };
  } else {
    // 미확인 건 없으면 커버리지 확대
    return { type: 'A', minutes: remainingMinutes };
  }
}
```

### 추가 건수 계산

```
추가건수 = floor(남은시간(분) × 분당처리건수)
분당처리건수: 벌크 판정 = ~10건/분, 직접 확인 = ~2건/분
```

다중 DB 시 총건수 비율로 비례 배분:
```
DB_A: 44,000건 (87%) → 추가건수 × 0.87
DB_B: 6,600건 (13%) → 추가건수 × 0.13
유형당 최대 상한 설정 (예: 30건) — 한 유형에 편중 방지
```

## 초과 시간 관리

```
if (소요시간 > 목표시간) {
  초과사유 기록:
    - 어떤 작업이 예상보다 오래 걸렸는지
    - 예상 시간 vs 실제 시간
    - 일회성인지 구조적인지

  구조적 초과 시 → 다음 조치:
    - 벌크 판정 규칙 추가 (수동 → 자동 전환)
    - 쿼리 최적화 (타임아웃 해소)
    - 목표시간 상향 (작업량이 실제로 늘었으면)
}
```

## 보고서 형식

```
**소요시간**: 28분 (목표 30분)
**채우기**: 옵션 A — mention 추가 4건 순환 샘플링
**초과**: 해당 없음

또는:

**소요시간**: 42분 (목표 30분, +12분 초과)
**초과 사유**: poster UPDATED 27건 전수 리뷰 (평소 ~5건)
**일회성/구조적**: 일회성 (대량 업데이트 배치 직후)
```

## 시간 측정 구현

```javascript
class TimeBudget {
  constructor(targetMinutes) {
    this.target = targetMinutes;
    this.start = Date.now();
    this.phases = [];
  }

  startPhase(name) {
    this.currentPhase = { name, start: Date.now() };
  }

  endPhase() {
    this.currentPhase.elapsed = (Date.now() - this.currentPhase.start) / 60000;
    this.phases.push(this.currentPhase);
  }

  remaining() {
    const elapsed = (Date.now() - this.start) / 60000;
    return Math.max(0, this.target - elapsed);
  }

  report() {
    const total = (Date.now() - this.start) / 60000;
    return {
      totalMinutes: Math.round(total),
      target: this.target,
      overrun: total > this.target ? Math.round(total - this.target) : 0,
      phases: this.phases.map(p => ({ name: p.name, minutes: Math.round(p.elapsed) }))
    };
  }
}
```

## 적용 변형

### 토큰 예산 (LLM 호출)
시간 대신 토큰/비용으로 예산 관리:
```
목표: $5/라운드
필수 호출 후 남은 예산 → 추가 분석 or 정밀 프롬프트
```

### 건수 예산 (배치 처리)
시간 대신 처리 건수로 예산 관리:
```
목표: 100건/라운드
필수 처리 후 남은 건수 → 순환 샘플링에 배분
```

## 구현 체크리스트

- [ ] 목표 시간/예산 설정 (과거 데이터 기반으로 현실적 값)
- [ ] 필수 작업 vs 채우기 작업 분류
- [ ] 시간 측정 로직 (Phase별 소요시간 기록)
- [ ] remaining() 계산 → 채우기 전략 자동 선택
- [ ] 추가 건수 계산 (분당 처리 속도 × 남은 시간)
- [ ] 다중 DB 시 비례 배분 + 유형당 상한
- [ ] 초과 시 사유 기록 (일회성 vs 구조적 판별)
- [ ] 보고서에 소요시간 + 채우기/초과 내역 포함

## 적용 판단 기준

이 패턴이 필요한 신호:
- 반복 작업인데 "오늘은 30분, 내일은 2시간" — 투입 시간 불안정
- "빨리 끝나면 그냥 끝냄" — 남은 시간 활용 안 함
- "느리게 끝나도 왜 느린지 모름" — 초과 원인 분석 없음
- 비용/토큰 예산이 있는 LLM 파이프라인 — 예산 내 최대 활용
