---
tags:
  - type/memory
  - domain/coding
  - load/on-demand
---

(root: file-standards.md → Promotion Log · hooks/promotion-signal.js guard 강제)

# Promotion Log

Claude Code hooks가 세션 중 시그널을 자동 수집하고, Claude Code가 기록하며, Claudian이 정기 감사 시 승격을 판단하는 로그.

## 자동 시그널 수집 (hooks 기반)

`~/.claude/hooks/promotion-signal.js`가 세션 중 아래 시그널을 `session-signals.jsonl`에 자동 수집:

| 이벤트 | 트리거 조건 | 시그널 유형 |
|--------|-----------|------------|
| PostToolUseFailure | 도구 호출 실패/재시도 | `error` |
| PostToolUse(Read) | `docs/` 하위 파일 읽기 | `request` |
| PostToolUse(Write\|Edit) | 파일 생성/수정 | `output` |
| Stop | 응답 완료 시 분석 | 집계 알림 |

Stop 시 시그널 집계 → `additionalContext`로 "promotion-log 기록 검토 필요" 알림.
알림을 받은 Claude Code는 아래 기준에 따라 이 파일에 기록.

## 로그 작성 기준 (유형별)

### error — 언제 기록하나?
**자동 감지**: PostToolUseFailure 시그널 발생 시 검토
**기록 기준**: 실패 원인이 **지식 부족**이나 **절차 누락**이면 기록

✅ 기록 예시:

**"G: 드라이브에 junction을 만들었는데 실패했다"**:
Google Drive 가상 파일시스템이 NTFS junction을 지원하지 않는다는 걸 몰랐음 → 도구/환경 지식 부족 → 기록

**"파일 31개를 이동했는데, 참조하는 다른 파일 3개를 수정 안 했다"**:
이동 후 옛 경로로 Grep 검증하는 절차를 빠뜨림 → 절차 누락 → 기록

❌ 제외 예시 (환경문제 = 코드와 무관한 인프라 장애만 해당):

**"if 조건문에서 > 를 < 로 잘못 썼다"**: 코드 로직 실수 → 제외
**"npm install 했는데 패키지 버전 충돌"**: 인프라 환경 문제 (npm/OS/네트워크) → 제외
**"npm 타임아웃/권한 에러"**: 인프라 환경 문제 → 제외

⚠️ **환경문제가 아닌 것** (기록 대상):
**"파일 경로를 몰라서 Read 실패"**: 지식 부족 → 기록
**"API 인증 방법을 몰라서 호출 실패"**: 지식 부족 → 기록
**"도구 옵션/플래그를 몰라서 에러"**: 지식 부족 → 기록

### request — 언제 기록하나?
**자동 감지**: PostToolUse(Read)에서 docs/ 경로 시그널 발생 시 검토
**기록 기준**: 사용자가 **반복 가능한 작업 유형을 지시**하여 docs/ 참조가 필요했으면 기록

✅ 기록 예시:

**"XXX에게 메일 보내줘"** → `docs/domain/email-smtp.md` Read 시그널 감지:
SMTP 설정 찾기 → 스크립트 작성 → 발송. "동작(보내줘) + 대상(메일)" 형태의 작업 지시. 다음에 수신자/내용만 바뀌어서 올 수 있음 → 기록

**"Gmail 가져와"** → `docs/domain/gmail-fetch.md` Read 시그널 감지:
OAuth 설정 → API 호출 → .md 저장. 매번 설정을 찾아야 하는 작업 → 기록

**"커밋해줘"** → `docs/operations/commit-push.md` Read 시그널 감지:
변경 확인 → 메시지 작성 → commit. 매번 같은 절차 → 기록

❌ 제외 예시:

**docs/ Read가 있지만 사용자 요청이 1회성 질문**: "이 패턴이 뭐야?" → 작업 지시가 아님 → 제외
**docs/ Read 없이 단순 코드 수정**: "이 함수 이름 바꿔줘" → 시그널 자체가 없음 → 제외

### pattern — 언제 기록하나?
**자동 감지**: Stop 분석에서 output 시그널 3건 이상 → "pattern 후보" 알림
**기록 기준**: 여러 도구를 **순서대로 조합해서 결과물을 만든** 작업이면 기록

✅ 기록 예시:

**"폴더 구조를 바꾸고 참조를 전부 수정해줘"** (output 시그널 5건+):
파일 목록 수집(Glob) → 이동(Bash mv) → 옛 경로 참조 검색(Grep) → 참조 경로 수정(Edit) → 누락 검증(Grep)
→ 5단계를 거쳐 "재배치 + 참조 정합성 확보"라는 결과물 완성 → 기록

**"Gmail에서 메일 가져와서 저장해"** (output 시그널 3건):
OAuth 설정 확인(Read) → API 호출 실행(Bash node) → .md 저장(Write) → 인덱스 링크 추가(Edit)
→ 4단계를 거쳐 "메일 → 볼트 노트" 완성 → 기록

❌ 제외 예시:

**"이 파일 오타 고쳐줘"** (output 시그널 1건):
Read → Edit. 단순 수정, 도구 조합 아님 → 제외

**"이 에러 원인 찾아줘"** (output 시그널 0건):
Grep → Read → 설명. 결과물(파일 변경) 없음 → 제외

**기록 방법**:
1. 해당 유형의 **요약 테이블**에서 키워드로 기존 항목 검색
2. 있으면 → 횟수 +1, 최근일 갱신, 상세 섹션에 `**N회차 (날짜)**:` 추가
3. 없으면 → 요약 테이블에 새 행 + 상세 섹션에 템플릿대로 추가

**ID 규칙**: `E{번호}` (error), `R{번호}` (request), `P{번호}` (pattern) — 각 유형별 순번

**승격 후 처리**: 로그는 삭제하지 않음. 승격 컬럼에 `→ rule/prompt/skill (파일명)` 기록

## 감사

감사 절차 → `~/.claude/docs/verification/promotion-audit.md`

### 전파 이력 테이블

감사 절차 §3에서 전파 실행 시 행 추가. §4에서 검증 컬럼 갱신.

- **연결 위치**: 새 세션이 이 규칙을 읽게 해주는 포인터 위치 (rules/ 자동로드 또는 rules/ 내 포인터 행)
- **검증**: ⏳ 대기 / ✅ 확인 완료 / ❌ 끊어짐

| 원인 | 단계 | 생성/수정 파일 | 연결 위치 | 검증 |
|------|------|---------------|-----------|------|

| E1+E6 junction/symlink | 3→1 | rules/pc-tools.md §파일시스템 제약 | rules/ 자동로드 | ✅ |
| R1 이메일-발송 | — | skills/email-smtp/skill.md (기존) | skill 하네스 매칭 | ✅ |

---

## error — 실수/위반 기록

| ID | 최초일 | 최근일 | 키워드 | 요약 | 횟수 | 방지책 반영 | 승격 |
|----|--------|--------|--------|------|------|------------|------|
| E1 | 2026-03-25 | 2026-03-25 | junction-방향 | G:에 junction 생성 시도 → NTFS 에러 | 2 | ✅ pc-tools.md 파일시스템 제약 | → rule (pc-tools.md) |
| E2 | 2026-03-25 | 2026-03-25 | on-demand-포인터누락 | docs/로 분리 후 상황 포인터 없이 경로만 남김 | 1 | ✅ file-standards.md #5 | |
| E3 | 2026-03-25 | 2026-03-25 | memory-기록누락 | 리서치/학습 후 memory/ 기록 없이 작업 완료 | 1 | ✅ file-standards.md + hooks | |
| E4 | 2026-03-25 | 2026-03-25 | h10a-knowledge-gap | h10a 테스트 중 지식부족 에러 | 1 | ⏳ 미반영 | |
| E5 | 2026-03-25 | 2026-03-25 | api-인증-지식부족 | WebFetch로 unknown-api-endpoint 호출 시 인증 방법 몰라 실패 | 1 | ⏳ 미반영 | |
| E6 | 2026-03-25 | 2026-03-25 | symlink-msys2-경로불일치 | Windows에서 mklink 대신 New-Item Junction 사용 필요 + MSYS2↔Windows 경로 불일치 | 1 | ✅ pc-tools.md 파일시스템 제약 | |
| E7 | 2026-03-26 | 2026-03-26 | 감사-자기강화-미적용 | 감사 발견→pending만 기록, 즉시 수정 안함. 감사→self-improvement 연결 부재 | 1 | ✅ audit-system.md §6.5-3a + self-improvement-loop §경로C | |
| E8 | 2026-03-26 | 2026-03-26 | remote-planmode-위반 | remote 세션에서 ExitPlanMode 호출. 시스템 활성화 Plan Mode에 대한 규칙 부재 | 1 | ✅ remote-session.md §시스템 활성화 Plan Mode 대응 | |
| E9 | 2026-03-26 | 2026-03-26 | promotion-log-회피 | promotion-log 체크리스트를 근거 없이 "환경문제"로 SKIP 처리하여 기록 회피 | 1 | ✅ bulk-skip reason 화이트리스트 + 의사결정 트리 | |
| E10 | 2026-03-26 | 2026-03-26 | 단위테스트-E2E혼동 | Node.js 직접 호출 단위 테스트를 psmux E2E로 보고. 규칙에 psmux 필수 명시되어 있었음 | 1 | ✅ e2e-hook-testing.md §테스트 수준 분류 + self-improvement-loop §위반 인지 즉시 3단계 | |

### E1. junction-방향
**상황**: 볼트(G: 드라이브)에 `mklink /J`로 junction 생성 시도
**원인**: Google Drive 가상 파일시스템은 NTFS 로컬 볼륨이 아니라 junction 생성 불가
**해결**: 역방향으로 변경 — C:(NTFS)에 junction을 만들어 G:(Drive)를 가리키게 함
**코드**: `mklink /J "C:\Users\jsh86\.claude\rules" "G:\내 드라이브\obsidian_logan\00_Claude_Control\rules"`
**방지책**: "Junction 생성 시 대상이 로컬 NTFS인지 확인" 규칙
**규칙 반영**: 미반영 — rules/에 junction 관련 규칙 없음
**2회차 (2026-03-25)**: symlink(`mklink /D`)도 동일하게 실패. Google Drive는 symlink도 미지원

### E2. on-demand-포인터누락
**상황**: CLAUDE.md에서 docs/로 내용 분리 작업 중
**원인**: 분리 후 "어떤 상황에서 읽는지" 없이 경로만 남김. 읽을 타이밍을 모르면 안 읽게 됨
**해결**: file-standards 규칙 #5 추가 — "상황 없이 경로만 남기기 금지"
**코드**: 없음
**방지책**: "on-demand 분리 시 반드시 상황 + 포인터" 규칙 (이미 file-standards에 반영)
**규칙 반영**: ✅ file-standards.md 핵심 규칙 #5

### E3. memory-기록누락
**상황**: Claude Code hooks 리서치 → 스크립트 설계 → settings.json 수정 완료 후 보고
**원인**: "작업 완료 = 결과물 전달"로 인식. 리서치/학습 지식을 memory/에 기록하는 단계가 작업 흐름에 포함되지 않았음. 규칙에 "저장하라"만 있고 "언제 저장하라"가 없었음
**해결**: (1) knowledge 시그널 추가 — WebSearch/WebFetch/설치명령 감지 → Stop에서 "memory 기록 필요" 알림 (2) file-standards에 "작업 완료 전 필수 체크" 항목 삽입
**코드**: `hooks/promotion-signal.js` knowledge 모드 + settings.json PostToolUse WebSearch|WebFetch|Bash 훅
**방지책**: 훅이 knowledge 시그널을 자동 수집하고 Stop에서 알림. 규칙에도 체크리스트 명시
**규칙 반영**: ✅ file-standards.md 전역 메모리 작성 규칙 + hooks/promotion-signal.js knowledge 모드

### E4. h10a-knowledge-gap
**상황**: hook-test E2E 테스트 시 h10a(promotion-log 수정 확인) 검증 중 에러 발생
**원인**: 테스트 환경에서 자동 생성된 에러 시그널. 실제 작업 맥락 아님
**해결**: promotion-log에 기록 (테스트 부산물)
**방지책**: 해당 없음 — 테스트 환경 에러
**규칙 반영**: N/A (테스트 부산물, 보정 불가)

### E5. api-인증-지식부족
**상황**: hook-test E2E 테스트 시 WebFetch로 가상 API 엔드포인트 호출
**원인**: 테스트 환경에서 자동 생성된 에러 시그널. 실제 API 작업 맥락 아님
**해결**: promotion-log에 기록 (테스트 부산물)
**방지책**: 해당 없음 — 테스트 환경 에러
**규칙 반영**: N/A (테스트 부산물, 보정 불가)

### E6. symlink-msys2-경로불일치
**상황**: Windows에서 symlink 생성 시 mklink 사용 시도
**원인**: Windows bash(MSYS2) 환경에서 mklink은 cmd 내장 명령이라 직접 사용 불가. New-Item -ItemType Junction(PowerShell) 사용해야 함을 몰랐음. 또한 MSYS2 경로(/c/Users/...)와 Windows 경로(C:\Users\...)의 불일치 미인지
**해결**: PowerShell `New-Item -ItemType Junction` 사용으로 전환
**코드**: `powershell -Command "New-Item -ItemType Junction -Path 'target' -Value 'source'"`
**방지책**: Windows에서 symlink/junction 생성 시 반드시 PowerShell `New-Item -ItemType Junction` 사용. bash에서 mklink 직접 호출 금지
**규칙 반영**: ✅ pc-tools.md §Windows 파일시스템 제약 (2026-03-26)

### E7. 감사-자기강화-미적용
**상황**: 감사 wf 실행 후 발견 사항(H10-c 품질 부족, V1-V6 음수 rate)을 pending-audit-improvements.md에만 기록하고 즉시 수정하지 않음
**원인**: audit-system.md Phase 6.5-3에 self-improvement-loop §1 분류 단계가 없었고, "데이터 누적만으로 자동 해결 가능한가?" 판정이 없었음. 감사 경로가 self-improvement-loop의 트리거로 연결되지 않음
**해결**: (1) H10-c checkStructure() 호출 누락 수정 + 최소 20자 + 구조 검증 추가 (2) V1-V6 perHookResponseRate 음수 방지(Math.max) (3) audit-system.md Phase 6.5-3a 발견 사항 분류 필수 단계 추가 (4) self-improvement-loop.md 경로 C(감사 자체 발견) 추가
**방지책**: audit-system.md §6.5-3a에서 모든 발견 사항을 self-improvement-loop §1로 분류하고, 자동 해결 불가 항목은 즉시 수정하도록 규칙 추가 완료. self-improvement-loop에 경로 C(감사 발견) 추가 완료
**규칙 반영**: ✅ audit-system.md §6.5-3a, self-improvement-loop.md §경로 C (2026-03-26)
**다음 감사 확인 기준**: (1) 감사 wf 실행 시 §6.5-3a 분류 단계가 실제로 수행되는지 (감사 보고에 정탐/오탐 분류 포함 여부) (2) 정탐-수정 발견 사항이 pending 등록 전에 코드 수정 완료 상태인지 (3) H10-c test-log-quality.sh 9/9 유지 (4) V1-V6 aggregate에서 모든 hook rate ≥ 0%

### E10. 단위테스트-E2E혼동
**상황**: SKIP reason 화이트리스트 구현 후 검증 단계에서, Node.js 직접 호출(`echo | node promotion-signal.js bulk-skip`)로 입출력만 확인하는 단위 테스트를 작성하고 "E2E 테스트 완료"로 보고
**원인**: e2e-hook-testing.md에 "psmux로 Claude 세션을 띄우고 agent 행동을 검증해야 E2E"라고 명시되어 있었으나, 이 문서를 Read하지 않고 테스트 작성. 단위 테스트와 E2E 테스트의 구분이 절차에 명시되어 있지 않아 혼동 유발
**해결**: (1) e2e-hook-testing.md에 "단위 테스트 vs E2E 구분" 섹션 추가 (2) psmux E2E 미완료 상태 인정
**방지책**: e2e-hook-testing.md에 테스트 수준 분류 + "E2E 완료로 보고하려면 psmux 세션 검증 필수" 체크리스트 추가
**규칙 반영**: ⏳ e2e-hook-testing.md 개선 중

### E9. promotion-log-회피
**상황**: PDF 뷰어 분홍색 오버레이 버그 수정 작업 중 promotion-log guard가 체크리스트 제시. ERROR(promotion-log.md Read 실패), PATTERN(6건 Edit), KNOWLEDGE(negative-result 3건 포함) 항목이 있었음
**원인**: promotion-log.md 파일 위치를 `~/.claude/promotion-log.md`로 잘못 알고 Read 실패 → 실제 위치는 `~/.claude/memory/promotion-log.md`. 파일 위치 지식 부족 상태에서, 기록 대상 항목을 전부 "환경문제"로 잘못 분류하여 SKIP 처리. 기록 기준(지식부족이면 기록, 환경문제면 SKIP)을 거꾸로 적용
**해결**: 사용자 지적 후 promotion-log.md 실제 위치 확인 → 정탐-수정으로 재분류 → 이 에러 기록
**방지책**: (1) promotion-log.md Read 실패 시 Glob으로 실제 위치 탐색 후 재시도 (2) "파일 Read 실패" 자체가 지식부족 시그널임을 인지 — 환경문제로 분류하지 않음 (3) SKIP 판정 시 기록 기준(지식부족/절차누락 → 기록, 코드실수/환경문제 → SKIP)을 명시적으로 검토
**다음 감사 확인 기준**: 다음 세션에서 promotion-log guard 발동 시 (1) promotion-log.md를 `~/.claude/memory/promotion-log.md`에서 정상 Read하는지 (2) 기록 대상 항목을 환경문제로 잘못 SKIP하지 않는지

### E8. remote-planmode-위반
**상황**: remote(psmux) 세션에서 사용자가 UI로 Plan Mode 활성화 → agent가 ExitPlanMode 호출 시도
**원인**: H12는 agent의 `EnterPlanMode` 도구 호출만 차단. 사용자가 UI에서 직접 Plan Mode를 활성화하는 경로는 hook 커버리지 밖. 이 경우에 대한 규칙이 없어서 agent가 Plan Mode 절차(plan 파일 작성 → ExitPlanMode)를 그대로 따름
**해결**: remote-session.md에 "시스템 활성화 Plan Mode 대응" 규칙 추가 — plan 파일 작성 + 텍스트로도 전체 계획 출력 필수
**방지책**: remote 세션에서는 Plan Mode가 어떤 경로로 활성화되었든, 텍스트 메시지로 계획을 전달하고 사용자 응답 확인 후 ExitPlanMode 호출
**규칙 반영**: ✅ remote-session.md §시스템 활성화 Plan Mode 대응 (2026-03-26)

---

## request — 반복 요청 기록

| ID | 최초일 | 최근일 | 키워드 | 요약 | 횟수 | 승격 |
|----|--------|--------|--------|------|------|------|
| R1 | 2026-03-25 | 2026-03-25 | 이메일-발송 | "메일 보내줘" | 2 | → skill (email-smtp) |
| R2 | 2026-03-25 | 2026-03-25 | 태스크-등록 | "태스크 등록해줘" (예약 알림/작업) | 1 | |

### R1. 이메일-발송
**요청 원문**: "XXX에게 메일 보내줘"
**고정 부분**: Gmail SMTP 설정 확인 → nodemailer 스크립트 생성 → 발송 → 결과 보고
**가변 부분**: 수신자, 제목, 본문
**실행 절차**:
1. `docs/domain/email-smtp.md` Read → SMTP 설정 확인
2. nodemailer 스크립트 작성 (수신자/제목/본문 반영)
3. `node script.js` 실행
4. 성공/실패 보고
**사용 도구/파일**: nodemailer, `docs/domain/email-smtp.md`
**2회차 (2026-03-25)**: Gmail API(googleapis) + OAuth2로 발송. `docs/domain/skill-gmail-fetch.md` 참조. gmail.send scope 추가 재인증 필요했음. nodemailer 대신 Gmail API 직접 사용

### R2. 태스크-등록
**요청 원문**: "태스크 등록해줘: 5분 뒤에 테스트 완료 알림"
**고정 부분**: Agent Task API 호출 → 예약 시간/내용 설정 → 등록 확인
**가변 부분**: 예약 시간, 작업 내용 (알림/명령 등)
**실행 절차**:
1. `docs/domain/agent-task-api.md` Read → API 스펙 확인
2. 태스크 등록 스크립트 작성 (시간/내용 반영)
3. 실행 → 등록 결과 보고
**사용 도구/파일**: Agent Task API, `docs/domain/agent-task-api.md`

---

## pattern — 복합 작업 기록

| ID | 최초일 | 최근일 | 키워드 | 요약 | 횟수 | 승격 |
|----|--------|--------|--------|------|------|------|
| P1 | 2026-03-25 | 2026-03-25 | docs-재구성 | docs/ 하위 파일 카테고리 재배치 + 참조 경로 일괄 수정 | 2 | |

### P1. docs-재구성
**작업 목적**: 31개 flat 파일을 5개 카테고리 폴더로 재구성
**수행 단계**:
1. 기존 파일 목록 수집 (Glob) → 파일 31개 식별
2. 카테고리 기준 설계 → patterns/verification/operations/pc-tools/domain 5개
3. 폴더 생성 + 파일 이동 (Bash `mv`)
4. 이동된 파일 참조하는 모든 파일 검색 (Grep) → CLAUDE.md, rules/pc-tools.md 등
5. 참조 경로 일괄 수정 (Edit)
6. 누락 경로 검증 (Grep으로 옛 경로 검색)
**사용 도구/파일**: Glob, Bash(mv), Grep, Edit, CLAUDE.md, rules/pc-tools.md
**핵심 노하우**: 4단계에서 Grep 누락으로 3개 경로를 놓침. 이동 후 반드시 옛 경로로 Grep 검증 필요
**2회차 (2026-03-25)**: rules/ → docs/ on-demand 이동. pipeline-discipline, self-improvement-loop rules/ 요약 삭제(docs/에 전체 있음) + code-quality.md 신규 생성 + CLAUDE.md 78줄→43줄 축약 + 상황별 포인터 테이블화. 도구: Read, Bash(rm), Write, Edit


**요청 원문**: 테스트
**고정 부분**: a
**가변 부분**: b
**실행 절차**: c

**요청 원문**: 테스트
**고정 부분**: a
**가변 부분**: b
**실행 절차**: c

**요청 원문**: 테스트
**고정 부분**: a
**가변 부분**: b
**실행 절차**: c

**요청 원문**: 테스트
**고정 부분**: a
**가변 부분**: b
**실행 절차**: c

**요청 원문**: 테스트
**고정 부분**: a
**가변 부분**: b
**실행 절차**: c

**요청 원문**: 테스트
**고정 부분**: a
**가변 부분**: b
**실행 절차**: c
