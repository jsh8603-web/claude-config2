---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# 이미지 처리 — Pillow (PIL)

on-demand. AI task/대화에서 이미지 크롭/비교/주석/변환/색상분석 시 Read.
OCR은 `skill-ocr-tesseract.md` 참조.

## 기본 작업

```python
from PIL import Image

img = Image.open('image.png')
print(img.size)    # (width, height)
print(img.mode)    # 'RGB', 'RGBA', 'L'
print(img.format)  # 'PNG', 'JPEG'

# 크롭
region = img.crop((left, top, right, bottom))

# 리사이즈
resized = img.resize((800, 600), Image.LANCZOS)

# 비율 유지 리사이즈 (원본 수정)
img.thumbnail((800, 800), Image.LANCZOS)

# 회전
rotated = img.rotate(90, expand=True)

# 모드 변환
gray = img.convert('L')       # 그레이스케일
rgb = img.convert('RGB')      # RGBA → RGB (JPG 저장 전 필수)
```

## 포맷 변환

```python
from PIL import Image

img = Image.open('image.png')

# PNG → JPEG (RGBA면 RGB 변환 필수)
if img.mode == 'RGBA':
    img = img.convert('RGB')
img.save('out.jpg', 'JPEG', quality=85, optimize=True)

# PNG → WebP
img.save('out.webp', 'WebP', quality=80)
img.save('out.webp', 'WebP', lossless=True)  # 무손실

# 바이트 버퍼 (API 전송용)
import io
buf = io.BytesIO()
img.save(buf, 'JPEG', quality=75, optimize=True)
data = buf.getvalue()
```

## 스크린샷 비교 (변경 감지)

```python
from PIL import Image, ImageChops
import numpy as np

img1 = Image.open('before.png')
img2 = Image.open('after.png')
diff = ImageChops.difference(img1, img2)

# 변경 여부
bbox = diff.getbbox()  # None이면 동일
has_changed = bbox is not None

# 변경 비율
if has_changed:
    diff_array = np.array(diff)
    changed = np.count_nonzero(diff_array.sum(axis=2))
    total = diff_array.shape[0] * diff_array.shape[1]
    ratio = changed / total  # 0.01 = 1%
```

## 주석/어노테이션 (보고용)

```python
from PIL import Image, ImageDraw, ImageFont

img = Image.open('screenshot.png')
draw = ImageDraw.Draw(img)

# 사각형
draw.rectangle([100, 50, 400, 200], outline='red', width=3)

# 둥근 사각형
draw.rounded_rectangle([100, 50, 400, 200], radius=10, outline='blue', width=2)

# 텍스트
font = ImageFont.load_default(size=20)
draw.text((100, 210), 'Error here!', fill='red', font=font)

# 텍스트 + 배경 박스
text = 'Status: OK'
bbox = draw.textbbox((0, 0), text, font=font)
tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
draw.rectangle([10, 10, 10 + tw + 20, 10 + th + 10], fill='black')
draw.text((20, 12), text, fill='white', font=font)

img.save('annotated.png')
```

## 밝기/색상 분석

```python
from PIL import Image, ImageStat

img = Image.open('image.png').convert('L')
stat = ImageStat.Stat(img)
is_dark = stat.mean[0] < 128  # 평균 밝기 128 미만이면 어두움

# 주요 색상 추출
img_rgb = Image.open('image.png').convert('RGB')
small = img_rgb.resize((50, 50), Image.LANCZOS)
colors = small.getcolors(maxcolors=5000)  # [(count, (r,g,b)), ...]
if colors:
    colors.sort(reverse=True)
    top_color = colors[0][1]  # 가장 많은 색상 RGB
```

## 배치 처리

```python
from PIL import Image
from pathlib import Path

def batch_resize(src, dst, max_size=(800, 800)):
    Path(dst).mkdir(exist_ok=True)
    for p in Path(src).glob('*'):
        if p.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp', '.bmp'):
            img = Image.open(p)
            img.thumbnail(max_size, Image.LANCZOS)
            img.save(Path(dst) / p.name)

def batch_convert(src, dst, fmt='JPEG', quality=85):
    Path(dst).mkdir(exist_ok=True)
    ext = {'JPEG': '.jpg', 'PNG': '.png', 'WebP': '.webp'}[fmt]
    for p in Path(src).glob('*'):
        if p.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp', '.bmp'):
            img = Image.open(p).convert('RGB')
            img.save(Path(dst) / (p.stem + ext), fmt, quality=quality, optimize=True)
```

## 실전 시나리오

### 스크린샷 비교 → 변경 감지 → 하이라이트
```python
from PIL import Image, ImageChops, ImageDraw
import pyautogui

ref = Image.open('reference.png')
current = pyautogui.screenshot().crop((0, 0, ref.width, ref.height))
diff = ImageChops.difference(ref, current)
bbox = diff.getbbox()
if bbox:
    highlighted = current.copy()
    draw = ImageDraw.Draw(highlighted)
    draw.rectangle(bbox, outline='red', width=3)
    highlighted.save('changes.png')
```

### 이미지 압축 후 API 전송
```python
from PIL import Image
import io

img = Image.open('large.png').convert('RGB')
img.thumbnail((1200, 1200), Image.LANCZOS)
buf = io.BytesIO()
img.save(buf, 'JPEG', quality=75, optimize=True)
compressed = buf.getvalue()  # bytes → API body
```

### OCR 전처리 (Pillow 기반)
```python
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

def preprocess_for_ocr(img):
    gray = img.convert('L')
    w, h = gray.size
    scaled = gray.resize((w * 2, h * 2), Image.LANCZOS)
    enhanced = ImageEnhance.Contrast(scaled).enhance(2.0)
    binary = enhanced.point(lambda x: 255 if x > 140 else 0)
    return binary.filter(ImageFilter.SHARPEN)

# 어두운 배경 (터미널, 다크모드)
def preprocess_dark_bg(img):
    gray = img.convert('L')
    inverted = ImageOps.invert(gray)
    w, h = inverted.size
    scaled = inverted.resize((w * 2, h * 2), Image.LANCZOS)
    enhanced = ImageEnhance.Contrast(scaled).enhance(2.0)
    return enhanced.point(lambda x: 255 if x > 140 else 0)
```
