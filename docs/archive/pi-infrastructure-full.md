---
tags:
  - type/memory
  - domain/infra
  - load/on-demand
date: 2026-03-25
---

(root: agent-task-api.md → "Pi 배포/인프라 상세 시")

## Raspberry Pi 접속 정보

- **SSH**: `ssh pi@192.168.219.125` (SSH 키 등록됨, 패스워드 불필요)
- **LAN IP**: 192.168.219.125
- **서비스 디렉토리**: `~/wol-relay/`
- **systemd 서비스**: `wol-relay` (`sudo systemctl restart wol-relay`)

## Button API (Pi :7777)

Pi가 웹 UI + API + WOL을 모두 서빙한다. Agent(PC :9876)는 Pi를 통해 중개된다.

| Method | Path | Auth | 용도 |
|--------|------|------|------|
| POST | /api/auth | - | PIN → JWT |
| GET | /api/status | JWT | PC 상태 + metrics + alerts |
| POST | /api/wake | JWT | WOL 매직패킷 |
| POST | /api/shutdown | JWT | PC 종료 |
| POST | /api/run | JWT | Agent 명령 전달 (action 기반) |
| GET | /api/projects | JWT | 프로젝트 목록 |
| GET/POST/DELETE/PATCH | /api/schedules | JWT | 전원 예약 CRUD |

### Agent actions (via /api/run)
- `proj`, `sleep`, `hibernate`, `shutdown`, `display_off`, `hibernate-cancel`
- `protect-session`, `unprotect-session`, `kill-session`
- `task-add`, `task-list`, `task-cancel`, `task-log`

## PC Agent (localhost:9876)

Pi에서만 접근 가능 (Bearer AGENT_SECRET). 직접 호출 시:
```bash
curl -s http://localhost:9876/status -H "Authorization: Bearer $AGENT_SECRET"
```

## 파일 배포 (PC → Pi)

```bash
# 웹앱 빌드 → Pi 배포
cd D:/projects/button/web && NEXT_PUBLIC_API_URL="" npx next build
tar czf /tmp/public.tar.gz -C out .
scp /tmp/public.tar.gz pi@192.168.219.125:~/wol-relay/
ssh pi@192.168.219.125 "cd ~/wol-relay && tar xzf public.tar.gz -C public && rm public.tar.gz && sudo systemctl restart wol-relay"

# 개별 파일 전송
scp <파일> pi@192.168.219.125:~/wol-relay/
```

## DDNS / HTTPS (설정 완료)

- **도메인**: `jsh-button.duckdns.org`
- **HTTPS**: Caddy 리버스 프록시 (Let's Encrypt 자동 갱신)
- **외부 접속**: `https://jsh-button.duckdns.org` (모바일 데이터 등 외부망)
- **LAN 접속**: `http://192.168.219.125:7777` (헤어핀 NAT 미지원으로 LAN에서는 IP 직접)
- DuckDNS: 5분마다 IP 자동 갱신 (cron)
- 포트포워딩: 80→Pi:80, 443→Pi:443 (공유기 설정 완료)
