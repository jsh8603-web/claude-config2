---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# GUI Automation — AutoHotkey v2 + PyAutoGUI

on-demand. AI task/대화에서 창 조작, 키 입력, 마우스 클릭, 스크린샷 시 Read.

## AutoHotkey v2

### 실행 패턴

```bash
# 1. .ahk 파일 생성
cat > /tmp/task.ahk << 'AHKEOF'
#Requires AutoHotkey v2.0
; ... AHK 코드 ...
ExitApp
AHKEOF

# 2. 실행 (백그라운드)
"/c/Users/jsh86/AppData/Local/Programs/AutoHotkey/v2/AutoHotkey64.exe" /tmp/task.ahk &
sleep 3
```

**주의**: `--version` 등 CLI 플래그 없음. 인수는 스크립트 파일 경로만.

### 창 조작

```ahk
#Requires AutoHotkey v2.0

; 창 찾기 + 활성화
WinActivate "제목 일부"
WinWait "제목 일부", , 10  ; 10초 타임아웃
WinWaitActive "제목 일부"

; 창 조작
WinClose "제목"
WinMinimize "제목"
WinMaximize "제목"
WinMove 100, 100, 800, 600, "제목"  ; x, y, w, h

; 창 존재 확인
if WinExist("제목") {
    WinActivate
}

; 창 정보 조회
title := WinGetTitle("A")       ; 활성 창 제목
pid := WinGetPID("제목")        ; PID
class := WinGetClass("제목")    ; 클래스명
```

### 키 입력

```ahk
; 텍스트 입력 (그대로 타이핑)
Send "Hello World"

; 특수키
Send "{Enter}"
Send "{Tab}"
Send "{Escape}"
Send "{Delete}"
Send "{Space}"
Send "{Backspace}"

; 조합키
Send "^c"        ; Ctrl+C
Send "^v"        ; Ctrl+V
Send "!{F4}"     ; Alt+F4
Send "#{e}"      ; Win+E (탐색기)
Send "^+{Esc}"   ; Ctrl+Shift+Esc (작업관리자)

; 저장 안함 다이얼로그 (Alt+N = Don't Save)
Send "!n"
```

### 마우스 클릭

```ahk
Click 500, 300           ; 좌표 클릭
Click "right", 500, 300  ; 우클릭
MouseMove 500, 300       ; 이동만
```

### ControlClick (안정적 클릭 — 백그라운드 가능)

설치 마법사 등에서 `Send`보다 안정적. 창이 비활성이어도 동작:

```ahk
; 컨트롤 이름으로 클릭 (Window Spy로 확인)
ControlClick "Button1", "Setup"           ; "Setup" 창의 Button1
ControlClick "Button2", "Setup"           ; Button2
ControlClick "&Next", "Setup"             ; 텍스트로 찾기

; ClassNN으로 클릭
ControlClick "Button1", "ahk_class #32770"  ; 대화상자

; 컨트롤 텍스트 읽기
text := ControlGetText("Button1", "Setup")
```

### 프로세스 관리

```ahk
Run "notepad.exe"
WinWait "Notepad", , 10
Run "cmd /c dir > C:\temp\out.txt", , "Hide"  ; 숨겨서 실행
RunWait "cmd /c ping localhost -n 3", , "Hide"  ; 완료까지 대기

; 프로세스 존재 확인
if ProcessExist("notepad.exe") {
    ProcessClose "notepad.exe"
}
```

### 파일/폴더 선택 대화상자

```ahk
; 파일 선택
selectedFile := FileSelect("3", , "파일 선택", "텍스트 (*.txt; *.csv)")
if selectedFile != ""
    MsgBox selectedFile

; 다중 파일 선택
selectedFiles := FileSelect("M3", , "파일 선택")
; 결과: 첫 줄=폴더, 이후=파일명

; 폴더 선택
selectedDir := DirSelect(, 0, "폴더를 선택하세요")
if selectedDir != ""
    MsgBox selectedDir
```

### v2 에러 처리

```ahk
try {
    WinActivate "존재하지 않는 창"
} catch TargetError as err {
    MsgBox "창을 찾을 수 없습니다: " err.Message
}

try {
    FileRead("없는파일.txt")
} catch OSError as err {
    MsgBox "파일 에러: " err.Message
}
```

### 타이머 (반복/지연 실행)

```ahk
; 3초마다 반복 실행
SetTimer CheckWindow, 3000

CheckWindow() {
    if WinExist("다운로드 완료") {
        WinClose
        SetTimer , 0  ; 타이머 중지
    }
}

; 1회 지연 실행
SetTimer () => MsgBox("5초 경과"), -5000
```

### 실전 패턴: 설치 마법사 자동화

```ahk
#Requires AutoHotkey v2.0
Run "installer.exe"
WinWait "Setup", , 30
Sleep 1000

; ControlClick이 Send보다 안정적
try {
    ControlClick "&Next", "Setup"
    Sleep 2000
    ControlClick "&Next", "Setup"
    Sleep 2000
    ControlClick "I &Agree", "Setup"
    Sleep 2000
    ControlClick "&Install", "Setup"
    WinWait "Completing", , 120
    ControlClick "&Finish", "Setup"
} catch TargetError {
    ; 창/컨트롤 못 찾으면 Send fallback
    Send "!n"
}
ExitApp
```

---

## PyAutoGUI

### 경로 + 실행

```bash
"/c/Users/jsh86/AppData/Local/Programs/Python/Python312/python.exe" -c "
import pyautogui
# ... 코드 ...
"
```

또는 스크립트 파일:
```bash
"/c/Users/jsh86/AppData/Local/Programs/Python/Python312/python.exe" /tmp/task.py
```

### 화면 정보

```python
import pyautogui
print(pyautogui.size())      # (1920, 1080)
print(pyautogui.position())  # 현재 마우스 위치
```

### 스크린샷 + 이미지 인식

```python
import pyautogui

# 전체 스크린샷
img = pyautogui.screenshot('/tmp/screen.png')

# 영역 스크린샷
img = pyautogui.screenshot(region=(x, y, w, h))

# 이미지로 위치 찾기 (버튼 이미지 매칭)
loc = pyautogui.locateOnScreen('/tmp/button.png', confidence=0.8)
if loc:
    x, y = pyautogui.center(loc)
    pyautogui.click(x, y)

# 모든 매칭 위치 찾기 (generator)
for loc in pyautogui.locateAllOnScreen('/tmp/icon.png', confidence=0.8):
    x, y = pyautogui.center(loc)
    print(f"Found at: {x}, {y}")
```

`confidence` 사용 시 `opencv-python` 필요:
```bash
"/c/Users/jsh86/AppData/Local/Programs/Python/Python312/python.exe" -m pip install opencv-python
```

### 마우스

```python
import pyautogui

# 클릭
pyautogui.click(500, 300)
pyautogui.rightClick(500, 300)
pyautogui.doubleClick(500, 300)

# 이동 + 드래그
pyautogui.moveTo(500, 300, duration=0.5)
pyautogui.dragTo(700, 300, duration=0.5)    # 현재→목표로 드래그
pyautogui.drag(200, 0, duration=0.5)        # 상대 좌표 드래그

# 스크롤
pyautogui.scroll(3)     # 위로 3칸
pyautogui.scroll(-3)    # 아래로 3칸
pyautogui.scroll(3, x=500, y=300)  # 특정 위치에서 스크롤
```

### 키보드

```python
import pyautogui

# ASCII 타이핑 (영문/숫자만)
pyautogui.typewrite('hello', interval=0.05)

# 핫키
pyautogui.hotkey('ctrl', 'c')
pyautogui.hotkey('ctrl', 'shift', 'esc')
pyautogui.hotkey('alt', 'F4')

# 단일 키
pyautogui.press('enter')
pyautogui.press('tab')
pyautogui.press(['tab', 'tab', 'enter'])  # 연속 키
```

### 한국어 입력 (pyperclip 패턴)

`typewrite()`는 ASCII만 지원. 한글은 클립보드 경유:

```python
import pyautogui
import pyperclip

text = "한국어 텍스트"
pyperclip.copy(text)
pyautogui.hotkey('ctrl', 'v')
```

### 대화상자 (alert/confirm/prompt)

```python
import pyautogui

# 알림 (확인 버튼만)
pyautogui.alert(text='작업 완료!', title='알림')

# 확인/취소
result = pyautogui.confirm(text='계속하시겠습니까?', title='확인')
# result: 'OK' 또는 'Cancel'

# 텍스트 입력 받기
text = pyautogui.prompt(text='이름을 입력하세요:', title='입력')
# text: 입력값 또는 None (취소 시)
```

### 안전장치

```python
# 마우스를 좌상단(0,0)으로 이동 시 자동 중단 (기본 ON)
pyautogui.FAILSAFE = True

# 동작 간 기본 지연 (초)
pyautogui.PAUSE = 0.5
```

---

## AHK vs PyAutoGUI 선택 기준

| 상황 | 추천 | 이유 |
|------|------|------|
| 창 제목으로 조작 | AHK | WinActivate/WinWait 강력 |
| 키보드 입력 자동화 | AHK | Send 구문 간결 |
| 백그라운드 컨트롤 클릭 | AHK | ControlClick (창 비활성 가능) |
| 이미지 매칭으로 클릭 | PyAutoGUI | locateOnScreen 내장 |
| 스크린샷 캡처 | PyAutoGUI | screenshot() 간편 |
| 한국어 입력 | PyAutoGUI | pyperclip + Ctrl+V |
| 설치 마법사 자동화 | AHK | ControlClick + WinWait 조합 |
| 드래그 앤 드롭 | PyAutoGUI | dragTo() 직관적 |
| 스크롤 | PyAutoGUI | scroll() 내장 |
