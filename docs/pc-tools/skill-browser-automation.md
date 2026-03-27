---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# Browser Automation — Playwright (Node.js)

on-demand. AI task/대화에서 웹 자동화(로그인, 폼, 스크래핑, 다운로드) 시 Read.

## 실행 패턴 (필수)

```bash
# NODE_PATH 설정 필수
NODE_PATH="C:/Users/jsh86/AppData/Roaming/npm/node_modules" node /tmp/script.js
```

## 기본 템플릿

```javascript
const { chromium } = require('playwright');

(async () => {
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--disable-blink-features=AutomationControlled']
    });
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);

    // ... 작업 ...

    await context.close();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
  }
})();
```

headed 모드 (디버깅): `headless: false, slowMo: 100`

## 페이지 네비게이션 + 대기

```javascript
// 페이지 이동
await page.goto('https://example.com');
await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });

// 요소 대기
await page.waitForSelector('div.loaded', { timeout: 10000 });
await page.waitForSelector('div.spinner', { state: 'hidden' }); // 사라질 때까지

// JS 조건 대기
await page.waitForFunction(() => document.querySelectorAll('.item').length >= 10);

// URL 변경 대기
await page.waitForURL('**/dashboard');
```

## 폼 입력 + 제출

```javascript
// 텍스트 입력
await page.fill('input[name="email"]', 'user@example.com');
await page.fill('textarea[name="msg"]', '내용');

// 천천히 타이핑 (봇 탐지 회피)
await page.locator('input[name="code"]').type('ABC123', { delay: 50 });

// 드롭다운
await page.selectOption('select[name="country"]', 'KR');

// 체크박스/라디오
await page.check('input[type="checkbox"][name="agree"]');
await page.click('input[type="radio"][value="opt-b"]');

// 파일 업로드
await page.locator('input[type="file"]').setInputFiles('/path/to/file.txt');

// 제출
await page.click('button[type="submit"]');
```

## 로그인 세션 저장/재사용 (storageState)

```javascript
// 로그인 후 세션 저장
await page.goto('https://example.com/login');
await page.fill('input[name="user"]', 'myuser');
await page.fill('input[name="pass"]', 'mypass');
await page.click('button:has-text("Login")');
await page.waitForURL('**/dashboard');

const state = await context.storageState();
require('fs').writeFileSync('/tmp/auth.json', JSON.stringify(state));

// 다음 실행 시 세션 재사용
const context = await browser.newContext({
  storageState: '/tmp/auth.json'
});
```

## 파일 다운로드

```javascript
const context = await browser.newContext({ acceptDownloads: true });
const page = await context.newPage();

const downloadPromise = page.waitForEvent('download');
await page.click('a:has-text("Download")');
const download = await downloadPromise;

await download.saveAs(`/tmp/${download.suggestedFilename}`);
```

## 스크린샷

```javascript
await page.screenshot({ path: '/tmp/screen.png' });                    // 뷰포트
await page.screenshot({ path: '/tmp/full.png', fullPage: true });      // 전체 페이지
const el = await page.$('div.card');
await el.screenshot({ path: '/tmp/card.png' });                        // 특정 요소
```

## 쿠키 / localStorage

```javascript
// 쿠키 설정
await context.addCookies([{
  name: 'token', value: 'abc', domain: 'example.com', path: '/'
}]);
const cookies = await context.cookies();

// localStorage
await page.evaluate(() => localStorage.setItem('key', 'value'));
const val = await page.evaluate(() => localStorage.getItem('key'));
```

## 멀티 탭 / 팝업

```javascript
// 새 탭 대기
const newPagePromise = context.waitForEvent('page');
await page.click('a[target="_blank"]');
const newPage = await newPagePromise;
await newPage.waitForLoadState();

// alert/confirm 자동 처리
page.on('dialog', dialog => dialog.accept());
```

## 에러 + 재시도

```javascript
async function retry(fn, max = 3, delay = 1000) {
  for (let i = 1; i <= max; i++) {
    try { return await fn(); }
    catch (e) {
      if (i === max) throw e;
      console.log(`Retry ${i}/${max}`);
      await new Promise(r => setTimeout(r, delay * i));
    }
  }
}

// 에러 시 스크린샷
try {
  await page.goto(url);
} catch (e) {
  await page.screenshot({ path: `/tmp/error_${Date.now()}.png` });
  throw e;
}
```

## 데이터 추출 (스크래핑)

```javascript
// 텍스트 추출
const title = await page.textContent('h1');
const items = await page.$$eval('.item', els => els.map(e => e.textContent));

// 속성 추출
const href = await page.getAttribute('a.link', 'href');
const srcs = await page.$$eval('img', els => els.map(e => e.src));

// 테이블 추출
const rows = await page.$$eval('table tr', trs =>
  trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent))
);
```
