---
tags:
  - type/skill
  - domain/google
  - load/trigger
name: Gmail SMTP 이메일 발송
description: |
  사용자가 "메일 보내줘", "이메일 발송", "메일 전송" 등을 요청할 때 동작하는 스킬.
  Gmail SMTP(nodemailer) 또는 Gmail API(OAuth2)로 이메일을 발송한다.
---

(root: 하네스 자동 매칭 "메일 보내줘")

# Gmail SMTP 이메일 발송

## 설정
- Gmail SMTP + nodemailer 사용 (Outlook COM은 Outbox 고착 이슈로 사용 금지)
- Node.js 경로: `"/c/Program Files/nodejs/node"`
- 계정: `jsh8603@gmail.com` / 앱 비밀번호: Keys/gmail-app-password.md 참조
- nodemailer 미설치 시: 해당 프로젝트에서 `npm install nodemailer --no-save`

## 발송 코드

```javascript
const nodemailer = require('nodemailer');
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: 'jsh8603@gmail.com', pass: '앱 비밀번호' }
});

await transporter.sendMail({
  from: 'jsh8603@gmail.com',
  to: '수신자@example.com',
  subject: '제목',
  text: '본문',       // 텍스트
  // html: '<p>본문</p>'  // HTML
});
```

## Gmail API 발송 (대안)
Gmail API + OAuth2로도 발송 가능 → `skills/gmail-fetch/skill.md` §메일 발송 참조
