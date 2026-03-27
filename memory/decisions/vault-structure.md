---
tags:
  - type/memory
  - domain/automation
  - load/on-demand
date: 2026-03-25
---

(root: md-cleanup.md → "볼트 구조 변경 판단 시")

# Obsidian 볼트 구조 결정 기록

## 핵심 결정

### 볼트 위치: Google Drive
- 경로: `G:\내 드라이브\obsidian_logan`
- 이유: Google Drive 자동 백업, PC 1대 운용

### Junction 방향: 역방향 (볼트 → .claude/)
- 파일 실체: **볼트** (Google Drive)
- Junction 위치: `~/.claude/rules/` 등 → 볼트 `00_Claude_Control/` 하위
- 이유: Google Drive가 NTFS가 아니라 정방향 Junction 불가
- 결과: Claude Code는 `~/.claude/` 경로로 그대로 읽기, 실제 파일은 볼트에

### docs/ 카테고리화
- `docs/patterns/` — 설계 패턴 (7)
- `docs/verification/` — 검증 패턴 (4)
- `docs/operations/` — 운영/절차 (5)
- `docs/pc-tools/` — PC 도구 (9)
- `docs/domain/` — 도메인별 (6)

### 번호 체계
- 00: Claude Control (관제탑)
- 10: (미사용)
- 20: FPNA (업무)
- 30~70: 예약
- 80: Gmail
- 90: Attachments

### memory/ 주제별 분류
- `infra/` — Pi, Agent API, 네트워크
- `tools/` — Power BI, 도구별 노하우
- `research/` — 리서치 결과
- `decisions/` — 구조/설계 결정 기록
