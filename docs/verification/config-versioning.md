---
tags:
  - type/doc
  - domain/verification
  - load/on-demand
---

(root: CLAUDE.md → 키워드 "설정 파일 버전 관리 설계 시")

# Config Versioning — 설정 파일 버전 관리 + 변경 추적

on-demand 참조. config/임계값/패턴 파일을 자주 수정하는 시스템에서 변경 추적 + 롤백 + 효과 측정 설계 시 적용.

## 출처: babyplace 프로젝트 (classifier-config.json v1→v6, relevance.ts 페널티 조정)

## 핵심 원리

config 파일은 코드와 달리 **git diff만으로 "왜 바꿨는지"를 알 수 없다**. version + changelog를 config 내부에 포함하여 변경 이유와 효과를 추적한다.

```
config 수정 시:
  1. version 증가 (v5 → v6)
  2. changelog에 { 날짜, 변경 내용, 이유, 기대 효과 } 추가
  3. 다음 라운드에서 실제 효과 측정 → changelog에 결과 기록
```

## Config 파일 구조

```json
{
  "version": 6,
  "changelog": [
    {
      "version": 6,
      "date": "2026-03-10",
      "changes": "블랙리스트 5건 + 화이트리스트 3건 추가",
      "reason": "classification 감사 FP 4건/FN 2건 발견",
      "expectedEffect": "FP 서브컬처/뮤직페스티벌 차단, FN 선사어린이/꿈나무 허용",
      "actualEffect": null
    }
  ],
  "blacklist": [...],
  "whitelist": [...]
}
```

## 변경 절차

### 1. 수정 전: 현재 버전 확인
- `version` 값 읽기
- 이전 changelog에서 `actualEffect: null`인 항목 → 이번 라운드에서 효과 측정 대상

### 2. 수정 시: version 증가 + changelog 추가
- version을 +1 증가
- changelog 배열에 새 항목 추가 (date, changes, reason, expectedEffect)
- `actualEffect`는 null로 초기화 (다음 라운드에서 기록)

### 3. 다음 라운드: 효과 측정 + 기록
- 이전 changelog의 `expectedEffect` 대비 실제 결과 비교
- `actualEffect`에 결과 기록 (수치 포함)
- 효과 미달 시 → 추가 수정 (version +1)

## 효과 측정 방법

| 측정 유형 | 방법 | 예시 |
|----------|------|------|
| **비율 비교** | 변경 전후 rejection/approval rate | FP율 12% → 6% |
| **건수 비교** | 변경 전후 해당 패턴 매칭 건수 | 블랙리스트 A: 차단 27건/라운드 |
| **분포 변화** | penalty_flags 분포 분석 | chain_mismatch 58% → 42% |
| **라운드 추적** | `--compare` 명령으로 라운드별 비교 | 라운드 3 vs 라운드 4 델타 |

## 롤백 설계

changelog가 있으므로 역순으로 롤백 가능:

```
롤백 절차:
  1. 롤백 대상 version의 changelog 확인
  2. changes 항목을 역으로 적용 (추가된 것 제거, 제거된 것 복원)
  3. version 증가 (롤백도 새 버전) + changelog에 "rollback vN" 기록
  4. 롤백 version을 유지하지 않음 — 항상 전진 (v6 → v5가 아닌 v6 → v7(rollback))
```

## 다중 config 동기화

여러 config 파일이 연동될 때:

```
classifier-config.json (분류 규칙)
  ↕ 연동
relevance.ts (스코어링 가중치)
  ↕ 연동
place-gate.ts (차단 패턴)
```

**동기화 규칙**:
- 하나를 수정하면 연동 파일도 검토 (교차 영향)
- changelog에 연동 수정 명시: `"related": ["relevance.ts penalty 추가"]`
- 감사 시 교차 감사(cross-audit)로 불일치 감지

## 구현 체크리스트

- [ ] config 파일에 `version` (정수) + `changelog` (배열) 필드 추가
- [ ] 수정 절차: version +1 → changelog 추가 → 저장
- [ ] changelog 항목: date, changes, reason, expectedEffect, actualEffect
- [ ] 다음 라운드에서 actualEffect 기록하는 절차 정의
- [ ] 롤백 시 version은 항상 전진 (역방향 금지)
- [ ] 연동 config가 있으면 교차 영향 체크 절차 정의
- [ ] `--compare` 같은 라운드 비교 도구 구현

## 적용 판단 기준

이 패턴이 필요한 신호:
- config를 자주 수정하는데 "왜 바꿨는지" 기억 안 남 — changelog 필요
- "이전 설정으로 돌리고 싶은데 뭐였는지 모름" — 롤백 지원 필요
- "바꿨는데 효과가 있는지 모름" — 효과 측정 루프 필요
- 여러 config가 연동되는데 하나만 바꾸면 다른 게 깨짐 — 교차 동기화 필요
