---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
---

(root: CLAUDE.md → 키워드 "교차 감사 설계 시")

# Cross-Audit — 교차 감사로 시스템 불일치 감지

on-demand 참조. 여러 독립 검증 프로세스의 결과를 대조하여 시스템 수준 불일치를 발견하는 설계 시 적용.

## 출처: babyplace 프로젝트 (audit-all.ts --report cross-audit)

## 핵심 원리

개별 감사는 각자의 관점에서 정확해도, **감사 간 결과를 대조하면 시스템 수준 모순이 드러난다**. A 감사에서 approve된 건이 B 감사에서 reject될 수 있고, 이는 두 감사 규칙의 불일치를 의미한다.

```
감사 A 결과 ──┐
감사 B 결과 ──┼── 교차 대조 → 불일치 건 추출 → 근본 원인 분석 → 규칙/코드 수정
감사 C 결과 ──┘
```

## 교차 대조 유형

### 유형 1: 상태 불일치 (같은 엔티티, 다른 판정)

```sql
-- 예: place 감사에서 비활성화된 장소에 연결된 mention이 아직 active
SELECT m.id, m.place_id, p.is_active
FROM blog_mentions m
JOIN places p ON m.place_id = p.id
WHERE p.is_active = false
  AND m.relevance_score > 0
  AND m.mention_locked = false
```

**발견 → 조치**: 비활성 장소의 mention score=0 + locked

### 유형 2: 연쇄 정리 누락 (A 수정 시 B 미수정)

```
장소 비활성화 (place 감사)
  → 해당 장소의 mention이 아직 active (mention 감사 미반영)
  → 해당 장소의 이벤트 포스터가 아직 표시 (poster 감사 미반영)
```

**발견 → 조치**: 비활성화 시 연쇄 정리 자동화 (cascade)

### 유형 3: 판정 기준 불일치 (A 규칙 ≠ B 규칙)

```
classification 감사: 이벤트 "included" 판정
poster 감사: 같은 이벤트의 포스터 "rejected" (부적절 이미지)
→ 텍스트 분류는 통과했으나 이미지 관점에서는 부적절
```

**발견 → 조치**: 분류 규칙에 이미지 관점 추가, 또는 분류와 포스터 감사 연동

## 교차 대조 매트릭스

시스템의 감사/검증 종류를 매트릭스로 정리하고, 교차점마다 대조 쿼리를 정의:

```
         | 감사A | 감사B | 감사C |
---------|-------|-------|-------|
 감사A   |  -    |  Q1   |  Q2   |
 감사B   |  Q1   |  -    |  Q3   |
 감사C   |  Q2   |  Q3   |  -    |

Q1: A와 B의 공통 엔티티에서 판정 불일치 쿼리
Q2: A와 C의 연쇄 정리 누락 쿼리
Q3: B와 C의 기준 충돌 쿼리
```

## 보고서 구조

```
## Cross-Audit Report

### 불일치 건수
| 교차점 | 불일치 | 신규 | 해소 |
|--------|--------|------|------|
| place × mention | 38건 | 12건 | 26건 |
| classification × poster | 4건 | 4건 | 0건 |

### 발견 상세
- place #1234 비활성화 → mention 38건 미정리 → score=0 + locked
- event #5678 분류 included → poster rejected (만료) → auto-close

### 연쇄 정리 자동화 후보
- 장소 비활성화 시 mention 자동 score=0
- 이벤트 만료 시 poster audit 자동 close
```

## 자동화 단계

### Level 1: 수동 교차 대조 (쿼리 실행 + 리포트)
- 감사 wf 마지막 단계에서 교차 쿼리 실행
- 불일치 건을 보고서에 기록
- 수동으로 정리

### Level 2: 반자동 (불일치 감지 + flag)
- 교차 쿼리를 감사 스크립트에 내장
- 불일치 건을 `flagged` 상태로 자동 표시
- 사람이 확인 후 처리

### Level 3: 자동 연쇄 정리 (cascade)
- A 수정 시 연동 B를 자동 수정 (명확한 패턴만)
- 트랜잭션으로 원자성 보장
- 경계선 케이스는 flag (자동 처리 금지)

## 구현 체크리스트

- [ ] 시스템의 모든 감사/검증 종류 나열
- [ ] 교차 대조 매트릭스 작성 (어떤 쌍을 대조할지)
- [ ] 각 교차점에 대조 쿼리 작성
- [ ] 감사 wf에 교차 대조 단계 추가 (4단계 시스템적 분석에 포함)
- [ ] 불일치 보고서 형식 정의
- [ ] 연쇄 정리 자동화 후보 식별 (Level 3 적용 가능한 것)
- [ ] 라운드별 불일치 건수 추적 (감소 추세 확인)

## 적용 판단 기준

이 패턴이 필요한 신호:
- 여러 독립 검증 프로세스가 같은 데이터를 다른 관점에서 검토
- "A에서 수정했는데 B에서 아직 옛날 데이터" — 연쇄 정리 누락
- "각 감사는 통과하는데 전체적으로 보면 이상함" — 시스템 수준 불일치
- 데이터 엔티티 간 참조 관계가 있음 (place → mention → event)
