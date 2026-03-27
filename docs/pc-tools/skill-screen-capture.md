---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# 화면 녹화/스크린샷 — ffmpeg gdigrab + dshow

on-demand. AI task/대화에서 화면 녹화, 스크린샷(ffmpeg), 오디오 캡처 시 Read.
PyAutoGUI 스크린샷과 별개 — ffmpeg는 동영상 녹화 + 특정 윈도우 캡처가 강점.

## ffmpeg 경로

```bash
FFMPEG="/c/Users/jsh86/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1-full_build/bin/ffmpeg.exe"
```

## 화면 녹화 (gdigrab)

### 전체 데스크톱
```bash
"$FFMPEG" -f gdigrab -framerate 30 -i desktop -c:v libx264 -preset ultrafast output.mp4
```

### 특정 윈도우 (제목으로)
```bash
"$FFMPEG" -f gdigrab -framerate 30 -i title="Calculator" output.mp4
```

### 특정 영역
```bash
"$FFMPEG" -f gdigrab -framerate 30 -offset_x 100 -offset_y 200 -video_size 1280x720 -i desktop output.mp4
```

### 시간 제한 녹화
```bash
# 10초만 녹화
"$FFMPEG" -f gdigrab -framerate 30 -t 10 -i desktop -c:v libx264 -preset ultrafast output.mp4
```

### 주요 옵션

| 옵션 | 설명 | 기본값 |
|------|------|--------|
| `-framerate 30` | 캡처 fps | ~29.97 |
| `-draw_mouse 0` | 마우스 커서 숨기기 | 1 (표시) |
| `-show_region 1` | 캡처 영역 화면에 표시 | 0 |
| `-video_size WxH` | 영역 크기 | 전체화면 |
| `-t 30` | 녹화 시간 (초) | 무제한 |
| `-y` | 기존 파일 덮어쓰기 | 묻기 |

## 스크린샷 (단일 프레임)

PyAutoGUI 없이 ffmpeg만으로 캡처:

```bash
# 전체 화면
"$FFMPEG" -f gdigrab -framerate 1 -i desktop -frames:v 1 -y /tmp/screenshot.png

# 특정 윈도우
"$FFMPEG" -f gdigrab -framerate 1 -i title="Calculator" -frames:v 1 -y /tmp/calc.png

# 특정 영역
"$FFMPEG" -f gdigrab -framerate 1 -offset_x 0 -offset_y 0 -video_size 1920x1080 -i desktop -frames:v 1 -y /tmp/region.png
```

## 오디오 캡처 (dshow)

### 사전 조건: Stereo Mix 활성화
시스템 오디오 캡처에 필요:
1. 제어판 > 소리 > 녹음 탭
2. 우클릭 "사용할 수 없는 장치 표시"
3. Stereo Mix 우클릭 → "사용"

### 디바이스 목록 확인
```bash
"$FFMPEG" -list_devices true -f dshow -i dummy 2>&1
```

### 시스템 오디오 녹음
```bash
"$FFMPEG" -f dshow -i audio="Stereo Mix (Realtek High Definition Audio)" -acodec libmp3lame output.mp3
```

### 마이크 녹음
```bash
"$FFMPEG" -f dshow -i audio="Microphone (Realtek High Definition Audio)" -acodec aac output.m4a
```

### 화면 + 오디오 동시
```bash
"$FFMPEG" -f gdigrab -framerate 30 -i desktop \
  -f dshow -i audio="Stereo Mix (Realtek High Definition Audio)" \
  -c:v libx264 -preset ultrafast -c:a aac output.mp4
```

### 음성 인식용 WAV (16kHz mono)
```bash
"$FFMPEG" -f dshow -i audio="Stereo Mix (Realtek High Definition Audio)" \
  -acodec pcm_s16le -ar 16000 -ac 1 -t 120 recording.wav
```

## NVIDIA 하드웨어 가속 (이 PC 사용 가능)

CPU 부하 거의 없이 GPU 인코딩:

```bash
# NVENC 녹화 (60fps도 가능)
"$FFMPEG" -f gdigrab -framerate 60 -i desktop \
  -c:v h264_nvenc -preset p4 -b:v 8M output.mp4

# NVENC + 오디오
"$FFMPEG" -f gdigrab -framerate 30 -i desktop \
  -f dshow -i audio="Stereo Mix (Realtek High Definition Audio)" \
  -c:v h264_nvenc -preset p4 -b:v 5M -c:a aac -b:a 128k recording.mp4
```

NVENC 프리셋: `-preset p1`(최고 속도) ~ `-preset p7`(최고 품질)

## 코덱 선택 가이드

| 코덱 | CPU 부하 | 품질 | 용도 |
|------|---------|------|------|
| `libx264 -preset ultrafast` | 낮음 | 보통 | 빠른 녹화 |
| `libx264 -preset veryfast` | 중간 | 좋음 | 일반 녹화 (권장) |
| `h264_nvenc -preset p4` | 매우 낮음 | 좋음 | GPU 있을 때 최적 |

CRF (품질 제어): `-crf 23` (기본, 0=무손실, 51=최저). 화면 녹화 23~28 권장.

## 실전 AI 에이전트 시나리오

### 자동화 실행 증거 캡처
```bash
"$FFMPEG" -f gdigrab -framerate 5 -t 60 -i desktop \
  -c:v libx264 -preset ultrafast -crf 28 -y /tmp/evidence.mp4
```
저프레임(5fps) + 시간 제한(60초) + 높은 CRF(28) = 최소 리소스

### 화면 상태 확인용 스크린샷
```bash
"$FFMPEG" -f gdigrab -framerate 1 -i desktop -frames:v 1 -y /tmp/check.png
```

### 특정 앱 동작 녹화
```bash
"$FFMPEG" -f gdigrab -framerate 15 -t 30 -i title="Chrome" \
  -c:v libx264 -preset ultrafast -y /tmp/app_record.mp4
```
