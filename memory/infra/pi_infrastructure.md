---
tags:
  - type/memory
  - domain/infra
  - load/on-demand
date: 2026-03-25
---

(root: agent-task-api.md → "Pi 배포/인프라 상세 시")

# Raspberry Pi 인프라 요약

## 핵심 정보

- **SSH**: `ssh pi@192.168.219.125` (키 등록, 패스워드 불필요)
- **서비스**: `~/wol-relay/` → `sudo systemctl restart wol-relay`
- **Button API (Pi :7777)**: 인증(PIN→JWT), PC 상태, WOL, 셧다운, Agent 명령 전달
- **Agent actions**: `proj`, `sleep`, `hibernate`, `shutdown`, `display_off`, `task-add/list/cancel/log` 등
- **PC Agent (localhost:9876)**: Pi에서만 접근 가능 (Bearer AGENT_SECRET)
- **DDNS**: `jsh-button.duckdns.org` (Caddy HTTPS, Let's Encrypt 자동 갱신)
- **LAN**: `http://192.168.219.125:7777` (헤어핀 NAT 미지원)

**전문**: `~/.claude/docs/archive/pi-infrastructure-full.md`
