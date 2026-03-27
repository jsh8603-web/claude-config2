---
tags:
  - type/memory
  - domain/verification
  - load/on-demand
date: 2026-03-25
---

# Hook Effectiveness Metrics

## 수집 방법

### 자동 수집 (promotion-signal.js)
- **guard 발동 횟수**: guard 모드에서 deny 반환 시 `hook-metrics.jsonl`에 append
- **inject 발동 횟수**: inject 모드에서 additionalContext 주입 시 append
- **체크리스트 완료율**: unlock 모드에서 [x] vs [SKIP] 비율

### 감사 시 수동 수집
- **규칙 준수율**: agent 테스트에서 규칙을 자발적으로 따른 비율
- **guard 의존율**: guard 없이 텍스트 규칙만으로 준수한 비율

## 메트릭 테이블

| Hook/Guard | 발동수 | 실제교정 | 무시/우회 | 효과율 | 최근측정 | 비고 |
|------------|--------|---------|----------|--------|---------|------|

## 효과성 판정 기준

| 효과율 | 판정 | 조치 |
|--------|------|------|
| 80%+ | 효과적 | 유지 |
| 50~79% | 보통 | inject 메시지 구체화 또는 guard 조건 강화 |
| 50% 미만 | 비효과적 | 근본 재설계 (guard 강화, 규칙 재작성, 또는 폐지) |

## 분석 이력

(5회차+ 감사 데이터 축적 후 분석 기록)
