---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# Skill: OCR with Tesseract (pytesseract)

AI 에이전트가 화면/이미지에서 텍스트를 읽을 때 사용하는 스킬.

## 환경

| 항목 | 값 |
|------|-----|
| Python | `C:\Users\jsh86\AppData\Local\Programs\Python\Python312\python.exe` |
| Tesseract | `C:\Program Files\Tesseract-OCR\tesseract.exe` |
| 버전 | Tesseract 5.4.0, pytesseract 0.3.13, Pillow 12.1.1, OpenCV 4.13.0 |
| 언어 | eng, kor, osd |

## 필수 초기화 (모든 스크립트 상단)

```python
import pytesseract
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'
```

---

## 1. 스크린샷 특정 영역 텍스트 읽기

가장 흔한 에이전트 패턴: 화면 특정 좌표에서 텍스트 추출.

```python
import pyautogui, pytesseract, cv2, numpy as np
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

# region = (left, top, width, height)
screenshot = pyautogui.screenshot(region=(100, 200, 500, 40))

# 전처리 후 OCR
img = cv2.cvtColor(np.array(screenshot), cv2.COLOR_RGB2GRAY)
_, img = cv2.threshold(img, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
img = cv2.resize(img, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)

text = pytesseract.image_to_string(img, config='--psm 7').strip()
```

**핵심**: `--psm 7` (단일 라인)은 상태바, 알림, 에러 메시지 등 한 줄짜리 텍스트에 최적.

## 2. 이미지 전처리 파이프라인 (정확도 향상)

Tesseract는 300 DPI 이상, 흑백 이진화 이미지에서 최고 성능.

### 표준 전처리 순서

```python
import cv2, numpy as np

def preprocess_for_ocr(img_rgb, scale=2):
    """RGB 이미지 → OCR 최적화 이미지"""
    # 1. 그레이스케일
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)

    # 2. 스케일 업 (작은 텍스트 → 2~3배 확대)
    if scale > 1:
        gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)

    # 3. 노이즈 제거 (선택)
    gray = cv2.medianBlur(gray, 3)  # 소금-후추 노이즈
    # gray = cv2.GaussianBlur(gray, (3, 3), 0)  # 가우시안 노이즈

    # 4. 이진화 (Otsu 자동 임계값)
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    # 5. 반전 (배경 어두운 경우) — 흰 배경 + 검은 글씨가 표준
    # if np.mean(binary) < 127:
    #     binary = cv2.bitwise_not(binary)

    return binary
```

### 상황별 전처리

| 상황 | 추가 처리 |
|------|----------|
| 배경 그라데이션/불균일 | `cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 10)` |
| 기울어진 텍스트 | deskew 후 OCR (minAreaRect → warpAffine) |
| 매우 굵은/얇은 글자 | `cv2.erode()` / `cv2.dilate()` (모폴로지) |
| 저해상도 (< 200 DPI) | `scale=3` 이상 확대 |
| 밝은 글씨 + 어두운 배경 | `cv2.bitwise_not()` 반전 |
| PNG 투명 배경 | 알파 채널 제거: `img = img[:, :, :3]` 또는 흰 배경에 합성 |

### 적응적 이진화 (불균일 조명용)

```python
adaptive = cv2.adaptiveThreshold(
    gray, 255,
    cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
    cv2.THRESH_BINARY,
    blockSize=31,  # 홀수, 클수록 넓은 영역 평균
    C=10           # 임계값 조정 상수
)
```

## 3. 영역 크롭 후 OCR (에이전트 핵심 패턴)

전체 화면이 아닌 특정 UI 요소만 읽을 때.

```python
from PIL import Image
import pyautogui

# 방법 1: pyautogui region 직접 지정
region_img = pyautogui.screenshot(region=(x, y, w, h))
text = pytesseract.image_to_string(region_img, config='--psm 7')

# 방법 2: 전체 스크린샷 → PIL crop
full = pyautogui.screenshot()
cropped = full.crop((left, top, right, bottom))  # (x1, y1, x2, y2)
text = pytesseract.image_to_string(cropped, config='--psm 7')

# 방법 3: OpenCV로 관심 영역 추출
img_cv = cv2.cvtColor(np.array(full), cv2.COLOR_RGB2BGR)
roi = img_cv[y:y+h, x:x+w]  # numpy 슬라이싱 [rows, cols]
```

## 4. 한국어 + 영어 혼합 텍스트

```python
# lang 파라미터로 다국어 지정
text = pytesseract.image_to_string(img, lang='kor+eng')

# 또는 영어 우선
text = pytesseract.image_to_string(img, lang='eng+kor')
```

**주의사항**:
- 한국어 인식 시 글자 사이에 불필요한 공백이 삽입될 수 있음 (`안 녕 하 세 요` → 후처리로 제거)
- `lang='kor+eng'`가 `lang='eng+kor'`보다 한국어 비중 높을 때 더 나음
- 한국어 전용이면 `lang='kor'`만 사용 (eng 포함 시 오인식 증가 가능)
- 한국어 텍스트는 최소 20px 이상 글자 크기 필요, 작으면 `scale=3` 권장

### 한국어 후처리

```python
import re
def clean_korean(text):
    """한국어 OCR 결과 정리"""
    # 자모 사이 불필요 공백 제거 (한글 글자 사이)
    text = re.sub(r'(?<=[\uac00-\ud7af])\s+(?=[\uac00-\ud7af])', '', text)
    return text.strip()
```

## 5. 구조화 데이터 추출 (image_to_data)

바운딩 박스 + 신뢰도가 필요할 때 (텍스트 위치 파악, 클릭 좌표 계산).

```python
data = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)

# 반환 키: level, page_num, block_num, par_num, line_num, word_num,
#          left, top, width, height, conf, text

# 신뢰도 60% 이상 단어만 추출
for i in range(len(data['text'])):
    if int(data['conf'][i]) > 60 and data['text'][i].strip():
        x, y, w, h = data['left'][i], data['top'][i], data['width'][i], data['height'][i]
        word = data['text'][i]
        confidence = data['conf'][i]
        print(f"'{word}' at ({x},{y},{w},{h}) conf={confidence}%")

# DataFrame으로 변환 (pandas 필요)
# df = pytesseract.image_to_data(img, output_type=pytesseract.Output.DATAFRAME)
# df = df[df.conf > 60]
```

### 텍스트 위치로 클릭 좌표 계산

```python
def find_text_position(img, target_text, config='--psm 6'):
    """이미지에서 특정 텍스트의 중심 좌표 반환"""
    data = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT, config=config)
    for i in range(len(data['text'])):
        if target_text.lower() in data['text'][i].lower() and int(data['conf'][i]) > 50:
            cx = data['left'][i] + data['width'][i] // 2
            cy = data['top'][i] + data['height'][i] // 2
            return (cx, cy)
    return None
```

## 6. PSM 모드 선택 가이드

| PSM | 이름 | 용도 | 에이전트 활용 예 |
|-----|------|------|----------------|
| 3 | 자동 (기본) | 일반 문서, 여러 단락 | 전체 페이지 스캔 |
| 4 | 단일 열 | 세로 텍스트 열 | 로그 출력, 목록 |
| 6 | 단일 블록 | 한 덩어리 텍스트 | 대화상자, 팝업 |
| 7 | 단일 라인 | **가장 유용** — 한 줄 텍스트 | 상태바, 제목, 알림, 에러 메시지 |
| 8 | 단일 단어 | 한 단어 | 버튼 텍스트, 라벨 |
| 10 | 단일 문자 | 한 글자 | 아이콘 위 숫자, 뱃지 |
| 11 | Sparse | 흩어진 텍스트, 순서 무관 | 대시보드, 복잡한 UI |
| 13 | Raw line | PSM 7 + Tesseract 휴리스틱 비활성 | PSM 7이 실패할 때 대안 |

### 사용 패턴

```python
# 상태바 한 줄 읽기
text = pytesseract.image_to_string(img, config='--psm 7')

# 다이얼로그 전체 읽기
text = pytesseract.image_to_string(img, config='--psm 6')

# 대시보드 — 흩어진 텍스트 모두 수집
text = pytesseract.image_to_string(img, config='--psm 11')

# 버튼 텍스트 한 단어
text = pytesseract.image_to_string(img, config='--psm 8')

# 숫자만 읽기 (배지, 카운터)
text = pytesseract.image_to_string(img, config='--psm 10 -c tessedit_char_whitelist=0123456789')
```

## 7. 유용한 config 옵션

```python
# 숫자만 인식
config = '--psm 7 -c tessedit_char_whitelist=0123456789'

# 영문+숫자만
config = '--psm 7 -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

# LSTM 엔진 (기본, 권장)
config = '--psm 7 --oem 1'

# Legacy 엔진 (whitelist + 공백 필요 시)
config = '--psm 7 --oem 0'

# 사전 비활성화 (비단어 텍스트: 코드, ID, 일련번호)
config = '--psm 7 -c load_system_dawg=0 -c load_freq_dawg=0'
```

## 8. 일반적인 함정과 해결책

### 함정 1: 빈 결과 또는 쓰레기 출력
**원인**: 이미지가 너무 작거나, 대비 부족, 잘못된 PSM
**해결**:
- 2~3배 스케일업
- Otsu 이진화 적용
- PSM 모드 변경 (7 → 6 → 11 순서로 시도)

### 함정 2: whitelist 사용 시 공백 사라짐
**원인**: LSTM 엔진(OEM 1) + whitelist = 공백 무시
**해결**: `--oem 0` 사용 (정확도 다소 하락) 또는 whitelist에 공백 포함

### 함정 3: 한국어 글자 사이 공백 삽입
**원인**: Tesseract가 한글 자모를 개별 문자로 인식
**해결**: 후처리로 한글 글자 사이 공백 제거 (§4 clean_korean 함수)

### 함정 4: 어두운 배경 + 밝은 글씨 → 인식 실패
**원인**: Tesseract는 흰 배경 + 검은 글씨 기준
**해결**: `cv2.bitwise_not()` 반전 후 OCR

### 함정 5: PNG 투명 배경 → 인식 실패
**원인**: 알파 채널이 이진화를 방해
**해결**: 알파 제거 (`img = img.convert('RGB')` 또는 흰 배경 합성)

### 함정 6: 스크린샷 OCR에서 cp949 인코딩 에러 (Windows)
**원인**: Windows 콘솔 인코딩이 UTF-8이 아닌 cp949
**해결**: 스크립트 실행 시 `PYTHONIOENCODING=utf-8` 환경변수 설정

### 함정 7: 느린 속도 (반복 OCR)
**원인**: 매 호출마다 Tesseract 프로세스 생성
**해결**:
- 필요한 영역만 crop (전체 화면 OCR 회피)
- `tessdata_fast` 모델 사용 (약간의 정확도 손실)
- 반복 모니터링은 변경 감지 후 OCR (매 프레임 OCR 회피)

### 함정 8: 비율/숫자 혼동 (O/0, l/1, S/5)
**해결**: whitelist로 기대 문자만 허용하거나, 후처리 규칙 적용

## 9. 실전 레시피

### 에러 다이얼로그 텍스트 읽기

```python
def read_dialog(region):
    """에러/확인 다이얼로그 텍스트 추출"""
    img = pyautogui.screenshot(region=region)
    img = preprocess_for_ocr(np.array(img), scale=2)
    return pytesseract.image_to_string(img, config='--psm 6').strip()
```

### 상태바 모니터링

```python
def read_status_bar(region, interval=2):
    """상태바 텍스트를 주기적으로 읽기 (변경 감지)"""
    import time
    last_text = ''
    while True:
        img = pyautogui.screenshot(region=region)
        img = preprocess_for_ocr(np.array(img), scale=2)
        text = pytesseract.image_to_string(img, config='--psm 7').strip()
        if text != last_text:
            print(f'Status changed: {text}')
            last_text = text
        time.sleep(interval)
```

### 숫자/퍼센트 읽기

```python
def read_number(region):
    """화면 영역에서 숫자만 추출"""
    img = pyautogui.screenshot(region=region)
    img = preprocess_for_ocr(np.array(img), scale=3)
    text = pytesseract.image_to_string(
        img, config='--psm 7 -c tessedit_char_whitelist=0123456789.%'
    ).strip()
    return text
```

### 특정 텍스트가 화면에 있는지 확인

```python
def wait_for_text(target, region=None, timeout=30):
    """화면에 특정 텍스트가 나타날 때까지 대기"""
    import time
    start = time.time()
    while time.time() - start < timeout:
        img = pyautogui.screenshot(region=region)
        img_proc = preprocess_for_ocr(np.array(img), scale=2)
        text = pytesseract.image_to_string(img_proc, config='--psm 6')
        if target.lower() in text.lower():
            return True
        time.sleep(1)
    return False
```
