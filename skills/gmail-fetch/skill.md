---
tags:
  - type/skill
  - domain/google
  - load/trigger
name: Gmail 메일 조회
description: |
  사용자가 "메일 가져와", "메일 조회", "최근 메일", "메일 확인해줘",
  "Gmail 동기화" 등을 요청할 때 동작하는 스킬.
  Gmail API(OAuth2)로 메일을 조회하고 Obsidian 볼트에 저장한다.
---

(root: 하네스 자동 매칭 "메일 가져와" · pc-tools.md)

# Gmail Fetch — 메일 조회 + Obsidian 저장

## 예시 요청
- "최근 메일 5개 가져와" → Inbox 최근 5개
- "from:xxx@gmail.com 메일 가져와" → 특정 발신자
- "이번 주 메일 가져와" → 날짜 필터
- "Updates 라벨 메일 가져와" → 라벨 지정

## 사전 요구사항
1. GCP Console에서 Gmail API 활성화 (`gcp1-489514` 프로젝트)
2. Gmail scope 토큰 발급 (아래 인증 절차 참조)

## 인증 파일
- Credentials: `D:/projects/common-task/gdrive-credentials.json` (Drive와 공유)
- Token: `D:/projects/common-task/gmail-token.json` (Gmail 전용, 아래 절차로 발급)
- Reauth script: `D:/projects/common-task/gmail-reauth.js`

## 패키지
- `googleapis` — `D:/projects/common-task/node_modules`에 설치됨

## 토큰 발급 절차

```javascript
// gmail-reauth.js — 최초 1회 실행 (브라우저 인증)
const { google } = require('googleapis');
const http = require('http');
const fs = require('fs');
const open = require('open'); // npm install open --no-save

const CREDS = JSON.parse(fs.readFileSync('D:/projects/common-task/gdrive-credentials.json', 'utf8'));
const oauth2Client = new google.auth.OAuth2(
  CREDS.installed.client_id,
  CREDS.installed.client_secret,
  'http://localhost:3333'
);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: ['https://www.googleapis.com/auth/gmail.readonly'],
});

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:3333');
  const code = url.searchParams.get('code');
  if (!code) { res.end('No code'); return; }

  const { tokens } = await oauth2Client.getToken(code);
  fs.writeFileSync('D:/projects/common-task/gmail-token.json', JSON.stringify(tokens, null, 2));
  res.end('Gmail token saved! Close this tab.');
  server.close();
  console.log('Token saved to gmail-token.json');
});

server.listen(3333, () => {
  console.log('Opening browser for Gmail auth...');
  open(authUrl);
});
```

## 인증 초기화 (공통)

```javascript
const { google } = require('googleapis');
const fs = require('fs');

const CREDS = JSON.parse(fs.readFileSync('D:/projects/common-task/gdrive-credentials.json', 'utf8'));
const TOKEN = JSON.parse(fs.readFileSync('D:/projects/common-task/gmail-token.json', 'utf8'));

const oauth2Client = new google.auth.OAuth2(
  CREDS.installed.client_id,
  CREDS.installed.client_secret,
  'http://localhost:3333'
);
oauth2Client.setCredentials(TOKEN);

const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
```

## 메일 조회

```javascript
// 라벨 목록
const labels = await gmail.users.labels.list({ userId: 'me' });

// 최근 메일 조회 (라벨별)
async function fetchMails({ labelIds, maxResults = 10, query = '' }) {
  const res = await gmail.users.messages.list({
    userId: 'me',
    labelIds,
    maxResults,
    q: query,
  });

  const messages = [];
  for (const msg of (res.data.messages || [])) {
    const detail = await gmail.users.messages.get({
      userId: 'me',
      id: msg.id,
      format: 'full',
    });
    messages.push(detail.data);
  }
  return messages;
}
```

## 메일 -> Markdown 변환

```javascript
function mailToMarkdown(msg) {
  const headers = msg.payload.headers;
  const get = (name) => headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || '';

  const frontmatter = [
    '---',
    `from: "${get('From')}"`,
    `to: "${get('To')}"`,
    `subject: "${get('Subject')}"`,
    `date: "${get('Date')}"`,
    `gmail_id: "${msg.id}"`,
    `labels: [${(msg.labelIds || []).map(l => `"${l}"`).join(', ')}]`,
    '---',
  ].join('\n');

  // body 추출 (text/plain 우선)
  let body = '';
  function extractBody(part) {
    if (part.mimeType === 'text/plain' && part.body?.data) {
      body += Buffer.from(part.body.data, 'base64url').toString('utf8');
    }
    if (part.parts) part.parts.forEach(extractBody);
  }
  extractBody(msg.payload);

  return `${frontmatter}\n\n# ${get('Subject')}\n\n${body}`;
}
```

## 기본 저장 경로
- "메일 가져와" 등 별도 경로 지정 없는 요청 시 기본 저장 위치: `G:/내 드라이브/obsidian_logan/80_Gmail/Inbox/`

## Obsidian 저장

```javascript
const VAULT_GMAIL = 'G:/내 드라이브/obsidian_logan/80_Gmail';

async function saveMailsToVault(labelName, mails) {
  const dir = `${VAULT_GMAIL}/${labelName}`;
  fs.mkdirSync(dir, { recursive: true });

  for (const msg of mails) {
    const md = mailToMarkdown(msg);
    const subject = msg.payload.headers.find(h => h.name === 'Subject')?.value || msg.id;
    const safe = subject.replace(/[<>:"/\\|?*]/g, '_').substring(0, 80);
    const date = new Date(parseInt(msg.internalDate)).toISOString().slice(0, 10);
    fs.writeFileSync(`${dir}/${date}_${safe}.md`, md, 'utf8');
  }
}
```

## 전체 실행 예시

```javascript
// 특정 라벨의 최근 메일 10개를 볼트에 저장
const mails = await fetchMails({ labelIds: ['INBOX'], maxResults: 10 });
await saveMailsToVault('Inbox', mails);

// 검색어로 필터링
const filtered = await fetchMails({ query: 'from:someone@example.com after:2026/03/01', maxResults: 5 });
await saveMailsToVault('Filtered', filtered);
```

## 자동화 (Agent Task)
- `task-add`로 주기적 실행 등록 가능
- 예: 매일 아침 새 메일 동기화 → `80_Gmail/` 에 저장

## 메일 발송

현재 토큰은 `gmail.readonly` + `gmail.send` scope를 포함.
재인증 스크립트: `D:/projects/common-task/gmail-send-reauth.js`

```javascript
const raw = Buffer.from(
  'To: recipient@example.com\r\n' +
  'Subject: =?UTF-8?B?' + Buffer.from('제목').toString('base64') + '?=\r\n' +
  'Content-Type: text/plain; charset=UTF-8\r\n' +
  'MIME-Version: 1.0\r\n\r\n' +
  '본문 내용'
).toString('base64url');

await gmail.users.messages.send({
  userId: 'me',
  requestBody: { raw },
});
```

### scope 재인증 필요 시
`gmail.send` scope가 없으면 발송 불가. `gmail-send-reauth.js` 실행하여 재인증:
```bash
cd D:/projects/common-task && node gmail-send-reauth.js
```
브라우저에서 Google 로그인 → 토큰 자동 저장.

## 주의사항
- token 자동 갱신: `refresh_token`이 있어 `access_token` 만료 시 자동 갱신
- Gmail API 할당량: 일 10억 unit (일반 사용은 제한 없음)
- 현재 scope: `gmail.readonly` + `gmail.send` (조회 + 발송 가능)
- GCP 프로젝트: `gcp1-489514`
