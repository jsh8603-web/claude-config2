---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# NirCmd — 시스템 제어 스킬

on-demand. AI task/대화에서 볼륨, 모니터, 클립보드, 창 조작, TTS, 프로세스 등 시스템 제어 시 Read.

## 실행 패턴 (필수)

bash에서 직접 호출 시 hang 발생. **PowerShell 래퍼 필수**:

```bash
powershell.exe -NoProfile -Command "Start-Process -FilePath 'C:\tools\nircmd\nircmdc.exe' -ArgumentList 'COMMAND','ARG1','ARG2' -Wait -NoNewWindow"
```

다중 단어 인수는 이중 따옴표로 감싸기:
```bash
powershell.exe -NoProfile -Command "Start-Process -FilePath 'C:\tools\nircmd\nircmdc.exe' -ArgumentList 'clipboard','set','\"hello world\"' -Wait -NoNewWindow"
```

## 볼륨 제어

| 명령 | 동작 |
|------|------|
| `setsysvolume 32768` | 볼륨 ~50% (0~65535) |
| `setsysvolume 65535` | 볼륨 100% |
| `setsysvolume 0` | 볼륨 0% |
| `changesysvolume 5000` | 볼륨 +약8% |
| `changesysvolume -5000` | 볼륨 -약8% |
| `mutesysvolume 1` | 음소거 ON |
| `mutesysvolume 0` | 음소거 OFF |
| `mutesysvolume 2` | 음소거 토글 |

퍼센트 → 값 변환: `value = percent * 655.35` (반올림)

## 오디오 장치 전환

```bash
# 기본 재생 장치 변경 (장치 이름은 사운드 설정에서 확인)
nircmdc setdefaultsounddevice "Speakers"
nircmdc setdefaultsounddevice "Headphones"
# 인덱스로도 가능 (0부터)
nircmdc setdefaultsounddevice 0
```

## 모니터 제어

| 명령 | 동작 |
|------|------|
| `monitor off` | 모니터 끄기 |
| `monitor on` | 모니터 켜기 |
| `setbrightness 50` | 밝기 50% (지원 모니터만) |
| `screensaver` | 스크린세이버 즉시 실행 |

### 해상도 변경

```bash
# 해상도 + 색 깊이 변경
nircmdc setdisplay 1920 1080 32
nircmdc setdisplay 1280 720 32
# 주사율 포함
nircmdc setdisplay 1920 1080 32 144
```

## 전원 제어

| 명령 | 동작 |
|------|------|
| `exitwin poweroff` | 즉시 종료 |
| `exitwin reboot` | 즉시 재부팅 |
| `exitwin logoff` | 로그오프 |
| `exitwin standby` | 대기 모드 |
| `exitwin hibernate` | 최대 절전 |
| `exitwin lock` | 화면 잠금 |

강제 종료 (저장 안 함 무시):
```bash
nircmdc exitwin poweroff force
nircmdc exitwin reboot force
```

지연 종료 (`initshutdown`):
```bash
# 60초 후 종료 + 메시지 표시
nircmdc initshutdown "60초 후 종료됩니다" 60
# 예약 종료 취소
nircmdc abortshutdown
```

## 클립보드

| 명령 | 동작 |
|------|------|
| `clipboard set "텍스트"` | 클립보드에 텍스트 설정 |
| `clipboard clear` | 클립보드 비우기 |
| `clipboard readfile "path"` | 파일 내용을 클립보드로 |
| `clipboard writefile "path"` | 클립보드 내용을 파일로 저장 |
| `clipboard saveimage "path.png"` | 클립보드 이미지를 PNG로 저장 |
| `clipboard copyimage "path.png"` | 이미지 파일을 클립보드로 복사 |

## 창 조작 (win 명령)

```bash
# 기본 패턴: nircmdc win {action} {find_method} "{value}"
# find_method: title, class, process, handle, ititle(대소문자 무시), stitle(부분 일치)
```

| 명령 | 동작 |
|------|------|
| `win close title "창 제목"` | 창 닫기 |
| `win close stitle "부분"` | 제목에 "부분" 포함된 창 닫기 |
| `win min title "제목"` | 최소화 |
| `win max title "제목"` | 최대화 |
| `win activate title "제목"` | 활성화 (포커스) |
| `win hide title "제목"` | 숨기기 |
| `win show title "제목"` | 숨긴 창 다시 표시 |
| `win center title "제목"` | 화면 중앙으로 |
| `win settopmost title "제목" 1` | 항상 위 ON |
| `win settopmost title "제목" 0` | 항상 위 OFF |
| `win trans title "제목" 180` | 투명도 (0=투명~255=불투명) |
| `win flash title "제목" 1 3 500` | 깜빡임 (3회, 500ms 간격) |
| `win setsize title "제목" 800 600` | 크기 변경 |
| `win move title "제목" 100 100` | 위치 이동 |

프로세스명으로 창 조작:
```bash
nircmdc win close process "notepad.exe"
nircmdc win min process "chrome.exe"
```

## 프로세스

| 명령 | 동작 |
|------|------|
| `killprocess notepad.exe` | 프로세스 종료 |
| `exec show "notepad.exe"` | 프로그램 실행 (보이게) |
| `exec hide "cmd.exe" /c dir` | 프로그램 실행 (숨겨서) |
| `execmd "dir C:\"` | cmd 명령 실행 |

## TTS 음성 출력 (speak)

```bash
# 기본 음성 출력
nircmdc speak text "Hello, this is a test"

# 속도 조절 (-10~10, 기본 0)
nircmdc speak text "느린 말하기" -3
nircmdc speak text "빠른 말하기" 5

# 볼륨 조절 (0~100)
nircmdc speak text "조용한 말하기" 0 30
nircmdc speak text "큰 말하기" 0 100

# WAV 파일로 저장
nircmdc speak file "C:\output.wav" "저장할 텍스트" 0 100
```

## 알림

| 명령 | 동작 |
|------|------|
| `beep 750 300` | 비프음 (750Hz, 300ms) |
| `trayballoon "title" "msg" icon 5000` | 트레이 알림 (5초) |

trayballoon 아이콘:
- 문자열: `icon_info`, `icon_warning`, `icon_error`
- shell32.dll 아이콘 번호: `shell32.dll,15` (폴더), `shell32.dll,1` (문서) 등

```bash
# shell32.dll 아이콘 사용
nircmdc trayballoon "알림" "메시지" shell32.dll,15 5000
```

## 지연 실행 (cmdwait)

```bash
# 5초 후 모니터 끄기
nircmdc cmdwait 5000 monitor off

# 3초 후 볼륨 0%
nircmdc cmdwait 3000 setsysvolume 0
```

## 실전 시나리오

### 프레젠테이션 모드 진입
```bash
# 볼륨 30% + 음소거 해제 + 화면 해상도 변경
nircmdc mutesysvolume 0
nircmdc setsysvolume 19661
nircmdc setdisplay 1920 1080 32
```

### 취침 타이머 (10분 후 절전)
```bash
nircmdc cmdwait 600000 exitwin standby
```

### 화면 캡처 → 파일 저장 (클립보드 경유)
```bash
# 1. 스크린샷을 클립보드에 (PrintScreen 키 등으로)
# 2. 클립보드 이미지를 파일로 저장
nircmdc clipboard saveimage "C:\temp\capture.png"
```
