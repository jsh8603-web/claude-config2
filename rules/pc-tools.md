---
tags:
  - type/rule
  - domain/pc-tool
  - load/always
---

(root: CLAUDE.md 자동 로드)

# PC 제어 도구 인벤토리

AI 태스크 및 대화에서 PC 제어 시 참조하는 인덱스.
각 스킬 파일은 on-demand — **필요할 때만 Read**하여 컨텍스트 절약.

## API 키/인증 정보

`~/.claude/keys/` 에 서비스별 키·인증 정보가 정리되어 있다. API 키, OAuth 토큰, 인프라 접속 정보가 필요하면 해당 폴더의 `.md` 파일을 Read하여 확인한다. 사용자에게 키를 물어보기 전에 반드시 여기를 먼저 확인할 것.

## 빠른 도구 선택 (유형 → 스킬 파일)

| 유형 | 1차 도구 | 스킬 파일 (Read 대상) |
|------|---------|----------------------|
| 볼륨/모니터/시스템 제어 | NirCmd | `.claude/docs/pc-tools/skill-system-control.md` |
| GUI 앱 조작 (창/키/마우스) | AutoHotkey v2 | `.claude/docs/pc-tools/skill-gui-automation.md` |
| 스크린샷/화면 인식 | PyAutoGUI | `.claude/docs/pc-tools/skill-gui-automation.md` |
| 화면/이미지 텍스트 읽기 (OCR) | pytesseract + Tesseract | `.claude/docs/pc-tools/skill-ocr-tesseract.md` |
| 이미지 처리 (크롭/비교/주석/변환) | Pillow (PIL) | `.claude/docs/pc-tools/skill-screen-ocr.md` |
| 화면 녹화/스크린샷 (ffmpeg) | ffmpeg gdigrab | `.claude/docs/pc-tools/skill-screen-capture.md` |
| 웹 작업 (로그인/폼/스크래핑) | Playwright | `.claude/docs/pc-tools/skill-browser-automation.md` |
| 영상/오디오 다운로드 | yt-dlp + ffmpeg | `.claude/docs/pc-tools/skill-download-tools.md` |
| 파일 다운로드 (고속) | aria2 | `.claude/docs/pc-tools/skill-download-tools.md` |
| 미디어 변환/편집 | ffmpeg | `.claude/docs/pc-tools/skill-download-tools.md` |
| 게임 다운로드 (Steam) | steamcmd | `.claude/docs/domain/agent-task-api.md` |
| Windows 앱 자동화 (접근성 API) | PowerShell UI Automation | `.claude/docs/pc-tools/skill-windows-automation.md` |
| 압축/해제 (zip, 7z, rar, tar.gz 등) | 7-Zip | `.claude/docs/pc-tools/skill-7zip.md` |
| Google Drive (업로드/조회/삭제) | googleapis (OAuth2) | `.claude/skills/gdrive-upload/skill.md` |
| Gmail (메일 조회/저장) | googleapis (OAuth2) | `.claude/skills/gmail-fetch/skill.md` |
| AI 교차 검증 (Gemini) | Gemini CLI | `gemini` (API 키: settings.json env) |
| AI 교차 검증 (Codex) | Codex CLI | `codex` (API 키: settings.json env) |
| SW 설치/제거 | winget | 직접 실행 (`winget install {id}`) |
| PC 전원/작업 예약 | Agent API | `.claude/docs/domain/agent-task-api.md` |

## 도구 경로 + 실행 환경

| 도구 | 경로 | 실행 방법 |
|------|------|----------|
| **NirCmd** | `C:\tools\nircmd\nircmdc.exe` | PowerShell 래퍼 필수 (bash 직접 시 hang) |
| **AutoHotkey v2** | `C:\Users\jsh86\AppData\Local\Programs\AutoHotkey\v2\AutoHotkey64.exe` | .ahk 파일 생성 → 실행 |
| **Python 3.12** | `C:\Users\jsh86\AppData\Local\Programs\Python\Python312\python.exe` | bash 직접 |
| **PyAutoGUI** | Python 패키지 (`import pyautogui`) | 위 Python 경로 사용 |
| **Playwright** | npm 글로벌 v1.58.2 (`C:\Users\jsh86\AppData\Roaming\npm\node_modules\playwright`) | `NODE_PATH=C:/Users/jsh86/AppData/Roaming/npm/node_modules node script.js` |
| **Playwright Test** | 위 패키지 포함 (`@playwright/test`) | `npx playwright test` (프로젝트 내) 또는 위 NODE_PATH 방식 |
| **aria2** | WinGet Packages `aria2c.exe` | bash 직접 (전체 경로) |
| **yt-dlp** | `C:\Users\jsh86\AppData\Local\Microsoft\WinGet\Packages\yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe\yt-dlp.exe` | bash 직접 (전체 경로) |
| **ffmpeg** | `C:\Users\jsh86\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin\ffmpeg.exe` | bash 직접 (전체 경로) |
| **Tesseract OCR** | `C:\Program Files\Tesseract-OCR\tesseract.exe` | pytesseract 래퍼 (lang: eng, kor) |
| **Pillow (PIL)** | Python 패키지 (`from PIL import Image`) | 위 Python 경로 사용 |
| **steamcmd** | `C:\steamcmd\steamcmd.exe` | bash 직접 |
| **7-Zip** | `C:\Program Files\7-Zip\7z.exe` | bash 직접 (경로 따옴표 필수) |
| **Gemini CLI** | `C:\Users\jsh86\AppData\Roaming\npm\gemini` | 비대화형: `gemini -p "프롬프트"` (GEMINI_API_KEY는 settings.json env에 설정됨) |
| **Codex CLI** | `C:\Users\jsh86\AppData\Roaming\npm\codex` | 비대화형: `codex exec "프롬프트"` (exec 필수! OPENAI_API_KEY는 settings.json env, 첫 사용 시 `printenv OPENAI_API_KEY \| codex login --with-api-key`) |

WinGet 패키지 경로는 버전마다 변동 — `find` 로 탐색:
```bash
find "/c/Users/jsh86/AppData/Local/Microsoft/WinGet/Packages" -name "{exe이름}" 2>/dev/null
```

## Windows 파일시스템 제약

| 제약 | 대안 |
|------|------|
| Google Drive(G:)에 junction/symlink 생성 불가 (가상 파일시스템) | 역방향: 로컬 NTFS(C:)에 junction을 만들어 G:를 가리킴 |
| bash(MSYS2)에서 `mklink` 사용 불가 (cmd 내장 명령) | PowerShell `New-Item -ItemType Junction -Path '대상' -Value '원본'` 사용 |
| MSYS2 경로(`/c/Users/...`)와 Windows 경로(`C:\Users\...`) 불일치 | PowerShell 호출 시 Windows 경로 사용, bash 내에서는 MSYS2 경로 사용 |

