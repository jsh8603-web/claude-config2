---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# Download & Media Tools — yt-dlp + ffmpeg + aria2

on-demand. AI task/대화에서 영상/오디오 다운로드, 미디어 변환, 고속 파일 다운로드 시 Read.

## 경로 (WinGet, 버전 변동 시 find로 탐색)

```bash
# 경로 탐색
find "/c/Users/jsh86/AppData/Local/Microsoft/WinGet/Packages" -name "yt-dlp.exe" 2>/dev/null
find "/c/Users/jsh86/AppData/Local/Microsoft/WinGet/Packages" -name "ffmpeg.exe" 2>/dev/null
find "/c/Users/jsh86/AppData/Local/Microsoft/WinGet/Packages" -name "aria2c.exe" 2>/dev/null
```

## yt-dlp — 영상/오디오 다운로드

### 기본 다운로드

```bash
# 최고 화질 (기본)
yt-dlp "URL"

# 포맷 목록 조회
yt-dlp -F "URL"

# 특정 해상도 (720p 이하 최고)
yt-dlp -f "best[height<=720]" "URL"

# 1080p 영상 + 최고 오디오 병합
yt-dlp -f "bestvideo[height<=1080]+bestaudio" "URL"
```

### 오디오 추출

```bash
# MP3 (최고 품질)
yt-dlp -x --audio-format mp3 --audio-quality 0 "URL"

# AAC (더 빠름)
yt-dlp -x --audio-format aac "URL"

# FLAC (무손실)
yt-dlp -x --audio-format flac "URL"

# 비트레이트 지정
yt-dlp -x --audio-format mp3 --audio-quality 128K "URL"
```

### 자막

```bash
# 자동생성 자막 포함 다운로드
yt-dlp --write-auto-subs --write-subs --sub-lang en,ko "URL"

# 자막만 추출 (SRT)
yt-dlp --write-subs --skip-download --sub-format srt "URL"
```

### 파일명 + 재생목록

```bash
# 파일명 템플릿
yt-dlp -o "%(title)s-%(uploader)s.%(ext)s" "URL"

# 재생목록 (번호 포함)
yt-dlp -o "%(playlist_index)d-%(title)s.%(ext)s" "PLAYLIST_URL"

# 처음 10개만
yt-dlp --playlist-items 1-10 "PLAYLIST_URL"

# 이미 다운로드한 건 스킵
yt-dlp --download-archive "archive.txt" "PLAYLIST_URL"
```

### aria2 연동 (고속)

```bash
yt-dlp --downloader aria2c --downloader-args "aria2c:-x 8 -k 1M" "URL"
```

### 쿠키 (인증 필요 사이트)

```bash
# Chrome 쿠키 사용
yt-dlp --cookies-from-browser chrome "URL"

# 쿠키 파일 지정
yt-dlp --cookies "cookies.txt" "URL"
```

### 속도/크기 제한

```bash
yt-dlp --limit-rate 500K "URL"          # 속도 제한
yt-dlp --max-filesize 1G "URL"          # 최대 크기
yt-dlp --retries 3 "URL"               # 재시도
```

### 메타데이터만 (다운로드 X)

```bash
yt-dlp -j "URL"                         # JSON 출력
yt-dlp -F --simulate "URL"              # 포맷만 조회
```

---

## ffmpeg — 미디어 변환/편집

### 포맷 변환

```bash
# 무손실 컨테이너 변경 (초고속)
ffmpeg -i input.mp4 -c copy output.mkv

# WebM → MP4 (재인코딩)
ffmpeg -i input.webm -c:v libx264 -crf 23 -c:a aac output.mp4
```

### 오디오 추출

```bash
ffmpeg -i video.mp4 -q:a 0 -map a audio.mp3      # MP3 (VBR 최고)
ffmpeg -i video.mp4 -ab 128k audio.mp3            # MP3 (128kbps)
ffmpeg -i video.mp4 -map a audio.wav              # WAV (무손실)
ffmpeg -i video.mp4 -af aformat=s16:48000 audio.flac  # FLAC
```

### 영상 자르기

```bash
ffmpeg -i input.mp4 -ss 10 -to 60 -c copy out.mp4   # 10초~60초
ffmpeg -i input.mp4 -ss 5 -t 30 -c copy out.mp4     # 5초부터 30초간
ffmpeg -i input.mp4 -sseof -30 -c copy out.mp4       # 마지막 30초
```

### 해상도 변환

```bash
ffmpeg -i input.mp4 -vf scale=1280:720 -c:a copy out.mp4   # 720p
ffmpeg -i input.mp4 -vf scale=1920:1080 out.mp4             # 1080p
ffmpeg -i input.mp4 -vf scale=1280:-1 out.mp4               # 너비 기준 비율 유지
```

### 이미지 → 영상 / GIF

```bash
# 이미지 시퀀스 → 영상
ffmpeg -framerate 30 -i image_%03d.jpg -c:v libx264 -crf 23 out.mp4

# 영상 → GIF (10fps, 640px)
ffmpeg -i input.mp4 -ss 0 -t 10 -vf "fps=10,scale=640:-1" out.gif
```

### 자막 합치기

```bash
ffmpeg -i video.mp4 -i subs.srt -c:s mov_text -c:v copy -c:a copy out.mp4
```

### 볼륨 조절

```bash
ffmpeg -i input.mp4 -af "volume=0.5" out.mp4     # 50%
ffmpeg -i input.mp4 -af "volume=2.0" out.mp4     # 200%
ffmpeg -i input.mp4 -af "loudnorm" out.mp4       # 정규화
```

### 영상 + 오디오 합치기

```bash
ffmpeg -i video.mp4 -i audio.mp3 -c:v copy -c:a aac -map 0:v:0 -map 1:a:0 out.mp4
```

### 메타데이터 조회 (ffprobe)

```bash
ffprobe -v error -show_format -show_streams input.mp4
ffprobe -v error -print_format json -show_format -show_streams input.mp4
```

### 배치 변환

```bash
for file in *.mp4; do ffmpeg -i "$file" -c copy "${file%.mp4}.mkv"; done
```

---

## aria2 — 고속 파일 다운로드

### 기본 다운로드

```bash
aria2c -x 16 -k 1M "URL"                           # 16연결 고속
aria2c -x 8 -o "output.zip" "URL"                   # 파일명 지정
aria2c -x 8 -d "/d/Downloads" "URL"                 # 폴더 지정
aria2c -c -x 8 "URL"                                # 이어받기
```

### 배치 다운로드

```bash
# urls.txt (한 줄에 URL 하나)
aria2c -i urls.txt -j 5 -x 8       # 5개 동시, 각 8연결
```

### 토렌트

```bash
aria2c -x 8 file.torrent
aria2c -x 8 "magnet:?xt=urn:btih:..."
```

### 속도 제한

```bash
aria2c --max-overall-download-limit=1M "URL"    # 전체 1MB/s
aria2c --max-download-limit=500K "URL"           # 파일당 500KB/s
```

### HTTP 헤더/인증

```bash
aria2c --user-agent "Mozilla/5.0" "URL"
aria2c --referer "https://example.com" "URL"
aria2c --header "Authorization: Bearer TOKEN" "URL"
aria2c --cookie "cookies.txt" "URL"
```

---

## 실전 시나리오

### YouTube 음악 → MP3 (고속)
```bash
yt-dlp -x --audio-format mp3 --audio-quality 0 \
  --downloader aria2c --downloader-args "aria2c:-x 8" \
  -o "%(title)s.%(ext)s" "URL"
```

### 재생목록 + 자막 + 1080p
```bash
yt-dlp -f "best[height<=1080]" \
  --write-subs --write-auto-subs --sub-lang ko,en \
  -o "%(playlist_index)d-%(title)s.%(ext)s" \
  --downloader aria2c "PLAYLIST_URL"
```

### 4K → 1080p 변환 + 오디오 추출
```bash
ffmpeg -i input_4k.mp4 -vf scale=1920:1080 -c:a copy scaled.mp4
ffmpeg -i input_4k.mp4 -q:a 0 -map a audio.mp3
```
