---
tags:
  - type/doc
  - domain/design-pattern
  - load/on-demand
---

(root: CLAUDE.md → 키워드 · coding-wf/planning-wf "영속화 설계 시")

# Persistent State + GC — 상태 영속화 + 좀비 자동 정리

on-demand 참조. 임시 자원(세션, 프로세스, 작업)을 영속 파일로 보호하되, 죽은 자원은 자동 정리하는 설계 시 적용.

## 출처: button 프로젝트 (.protected-sessions JSON + heartbeat GC)

## 핵심 원리

임시 자원은 프로세스 재시작 시 사라진다. **영속 파일로 보호하되, 좀비(이미 죽은 자원의 기록)가 쌓이지 않도록 주기적으로 정리**한다.

```
자원 생성 → 영속 파일에 등록
자원 보호 요청 → 영속 파일에 protected 플래그
Heartbeat/주기적 체크 → 실제 존재 확인 → 없으면 영속 파일에서 제거
프로세스 재시작 → 영속 파일에서 복원
```

## 구현 구조

### 영속 파일 형식

```json
{
  "entries": [
    { "id": "session-1", "protected": true, "createdAt": "2026-03-21T10:00:00Z" },
    { "id": "session-2", "protected": false, "createdAt": "2026-03-21T11:00:00Z" }
  ]
}
```

### CRUD 연산

```javascript
// 등록
function register(id) {
  entries.push({ id, protected: false, createdAt: new Date().toISOString() });
  save();
}

// 보호 토글
function setProtected(id, value) {
  const entry = entries.find(e => e.id === id);
  if (entry) { entry.protected = value; save(); }
}

// 삭제 (보호되지 않은 것만)
function removeUnprotected(id) {
  if (!entries.find(e => e.id === id)?.protected) {
    entries = entries.filter(e => e.id !== id);
    save();
  }
}
```

### GC (Garbage Collection) — Heartbeat에 내장

```javascript
function gc(isAlive) {
  // isAlive: (id) => boolean — 자원이 실제 존재하는지 확인하는 함수
  const before = entries.length;
  entries = entries.filter(e => isAlive(e.id));
  if (entries.length < before) save();
  return before - entries.length; // 제거된 좀비 수
}
```

**isAlive 구현 예시**:
- psmux 세션: `psmux has-session -t {id}` 성공 여부
- 프로세스: `kill -0 {pid}` 또는 `/proc/{pid}` 존재
- 파일 잠금: lock 파일 존재 + PID 생존 확인
- 네트워크: health check 엔드포인트 응답

### GC 트리거 방식

| 방식 | 타이밍 | 적합한 경우 |
|------|--------|-----------|
| **Heartbeat 내장** | 매 heartbeat (30~60초) | 항상 실행 중인 서버/에이전트 |
| **시작 시 1회** | 프로세스 시작 직후 | 배치/스크립트 |
| **CRUD 연동** | 등록/삭제 시 부수 효과로 | 빈번한 자원 생성/삭제 |

## Optimistic UI 패턴 (선택)

상태 변경 직후 UI가 서버 응답을 기다리지 않고 즉시 반영:

```javascript
// 클라이언트: action 후 N초간 서버 폴링 무시
let skipPollUntil = 0;
function onAction() {
  skipPollUntil = Date.now() + 35000; // 35초
  updateUIOptimistically();
}
function onPoll(serverState) {
  if (Date.now() < skipPollUntil) return; // 폴링 무시
  syncUI(serverState);
}
```

깜빡임 방지 + 체감 응답 속도 향상.

## 구현 체크리스트

- [ ] 영속 파일 경로 결정 (프로젝트 루트 or 데이터 디렉토리)
- [ ] JSON 형식 정의 (entries 배열 + 필드)
- [ ] CRUD 함수 구현 (register, setProtected, remove)
- [ ] isAlive 함수 구현 (자원 유형에 맞게)
- [ ] GC 함수 구현 + 트리거 방식 결정
- [ ] 프로세스 시작 시 영속 파일에서 복원
- [ ] .gitignore에 영속 파일 등록 (런타임 데이터)

## 적용 판단 기준

이 패턴이 필요한 신호:
- "서버 재시작하면 보호했던 세션 정보가 날아감" — 영속화 필요
- "죽은 세션이 목록에 계속 남아있음" — GC 필요
- "상태 변경 후 UI가 깜빡임" — Optimistic UI 필요
- 임시 자원(세션, 작업, 프로세스)을 장기 관리해야 함
