---
tags:
  - type/doc
  - domain/coding
  - load/on-demand
---

(root: CLAUDE.md → 키워드 "환경변수 관리 시")

# ENV Manifest — 환경변수 목록 + 보안 관리

on-demand 참조. 프로젝트에 `.env` 파일이 있거나 환경변수를 사용하는 설계 시 적용.

## 출처: button (다중 .env 분리), vaultvoice (API 인증), noterang (서비스 키), GCP (Gmail API)

## 핵심 원리

환경변수는 **코드에 보이지 않는 의존성**. 매니페스트 없이는 "어떤 변수가 필요한지", "어디서 발급받는지", "누가 관리하는지" 알 수 없다.

```
프로젝트 설정 시:
  1. .env.example 생성 (값 없이 변수명 + 설명만)
  2. CLAUDE.md에 환경변수 매니페스트 테이블 추가
  3. .gitignore에 .env 등록 확인
  4. 컴포넌트별 .env 분리 (해당 시)
```

## 매니페스트 형식

CLAUDE.md 또는 별도 문서에 테이블로 관리:

```markdown
## 환경변수

| 변수명 | 용도 | 발급처 | 필수 | 컴포넌트 |
|--------|------|--------|:----:|---------|
| `DATABASE_URL` | DB 연결 | 로컬 설정 | Y | server |
| `API_KEY` | 외부 API 인증 | console.cloud.google.com | Y | server |
| `NEXT_PUBLIC_APP_URL` | 클라이언트 URL | 배포 환경 | Y | web |
| `AGENT_SECRET` | 에이전트 인증 | 자체 생성 (uuid) | Y | agent |
```

## .env.example 필수

```bash
# .env.example — 커밋 대상 (값은 비어있음)
DATABASE_URL=
API_KEY=
# 선택사항:
DEBUG=false
LOG_LEVEL=info
```

- `.env`는 .gitignore에 등록 (커밋 금지)
- `.env.example`은 커밋 (변수명 + 주석만)
- 새 환경변수 추가 시 `.env.example`도 동시 갱신

## 다중 컴포넌트 분리

모노레포 또는 다중 서비스 시:

```
project/
  web/.env          # 프론트엔드 전용 (NEXT_PUBLIC_*)
  server/.env       # 백엔드 전용 (DB, API keys)
  agent/.env        # 에이전트 전용 (인증, 시크릿)
```

각 `.env`에는 해당 컴포넌트가 필요한 변수만 포함.
다른 컴포넌트의 시크릿이 노출되지 않도록 분리.

## 배포 환경 관리

| 환경 | 관리 위치 | 접근 방법 |
|------|---------|----------|
| 로컬 개발 | `.env` 파일 | 직접 편집 |
| Vercel/Netlify | 대시보드 Environment Variables | 웹 UI |
| GitHub Actions | Repository Secrets | Settings > Secrets |
| Docker | `docker-compose.yml` env_file | compose 파일 참조 |

## 보안 체크리스트

- [ ] `.env`가 `.gitignore`에 등록됨
- [ ] `.env.example`이 존재하고 값이 비어있음
- [ ] 시크릿(API key, password)이 코드에 하드코딩되지 않음
- [ ] 프론트엔드 변수는 `NEXT_PUBLIC_` / `VITE_` 접두사로 명시적 노출
- [ ] 배포 환경의 시크릿이 별도 관리됨 (Vercel/GitHub Secrets)
- [ ] 컴포넌트별 .env 분리 (해당 시)
- [ ] CLAUDE.md에 매니페스트 테이블 존재

## 적용 판단 기준

이 패턴이 필요한 신호:
- "이 API key는 어디서 발급받지?" — 매니페스트 없음
- "환경변수 빠뜨려서 배포 실패" — .env.example 미관리
- ".env를 실수로 커밋함" — .gitignore 누락
- 여러 서비스가 같은 시크릿을 공유 — 분리 필요
