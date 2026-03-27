---
tags:
  - type/skill
  - domain/automation
  - load/trigger
name: 애니메이션 프로덕션
description: |
  사용자가 "애니메이션 wf", "애니메이션 파이프라인", "프로덕션 오케스트레이션"
  등을 요청할 때 동작하는 스킬.
  8팀 24에이전트 구조의 애니메이션 프로덕션 파이프라인을 오케스트레이션한다.
---

(root: 하네스 자동 매칭 "애니메이션 wf")

# 애니메이션 프로덕션 오케스트레이션

트리거: `애니메이션 wf`
설정 위치: `D:/Projects/_Global_Orchestrator`

> **참조 문서**: 외부 AI 시스템(Gemini, ComfyUI, Grok) 연동 MCP 서버 구성 전까지 참조용. Claude Code 실행 가능 범위: 스크립트 작성(Story Squad), QA 텍스트 검증(QA Squad).

## 8팀 24에이전트 구조

| 팀 | 역할 | 에이전트 | AI Provider |
|---|---|---|---|
| **Story Squad** | 스크립트/내러티브 | story-planner, story-writer, story-reviewer | Gemini(2), Claude(1) |
| **Character Squad** | 캐릭터 디자인 | character-designer, character-artist, expression-artist | Gemini(1), ComfyUI(2) |
| **Background Squad** | 환경/장면 | bg-designer, bg-artist, scene-compositor | Gemini(1), ComfyUI(1), Local(1) |
| **Animation Squad** | 모션/애니메이션 | motion-designer, animator, lipsync-artist | Gemini(1), ComfyUI(2) |
| **Audio Squad** | 음성/사운드 | voice-director, voice-actor, sound-designer | Claude(1), Local(2) |
| **Edit Squad** | 편집/후반작업 | video-editor, effects-artist, render-engineer | Local(3) |
| **QA Squad** | 품질보증 | quality-checker, continuity-checker, final-approver | Claude(3) |
| **Anime Squad** | AI이미지/스타일 | image-generator, style-transfer, prompt-engineer | ComfyUI(2), Grok(1) |

## 6단계 프로덕션 파이프라인

1. **프리프로덕션** → Story + Character (스토리/캐릭터 기획)
2. **에셋 제작** → Background + Anime (배경/이미지 생성)
3. **애니메이션** → Animation (모션/립싱크)
4. **후반작업** → Audio + Edit (음성/편집)
5. **품질관리** → QA (검증/승인)
6. **출력** → Edit (렌더링/인코딩)

## 설정 파일 경로

- 팀 에이전트: `D:/Projects/_Global_Orchestrator/teams/{team-id}/agents.yaml`
- 파이프라인: `D:/Projects/_Global_Orchestrator/pipeline/pipeline.yaml`
- 스웜 패턴: `D:/Projects/_Global_Orchestrator/swarm/patterns.yaml`
