---
tags:
  - type/skill
  - domain/google
  - load/trigger
name: Google Drive 업로드
description: |
  사용자가 "드라이브 업로드", "구글 드라이브", "파일 업로드",
  "Drive 조회", "Drive 삭제", "드라이브 용량" 등을 요청할 때 동작하는 스킬.
  Google Drive API(OAuth2)로 파일 업로드/조회/삭제를 수행한다.
---

(root: 하네스 자동 매칭 "드라이브 업로드" · pc-tools.md)

# Google Drive (OAuth2) — 업로드 + 조회 + 삭제

## 인증 파일
- Credentials: `D:/projects/common-task/gdrive-credentials.json`
- Token (full drive): `D:/projects/common-task/gdrive-token-readonly.json` (scope: `drive`, refresh_token 포함, 자동 갱신)
- Token (upload only): `D:/projects/common-task/gdrive-token.json` (scope: `drive.file`, 이 앱이 만든 파일만)
- Reauth script: `D:/projects/common-task/gdrive-reauth.js` (scope 변경/토큰 재발급 시 실행, 브라우저 자동 오픈)

## 패키지
- `googleapis` — `D:/projects/common-task/node_modules`에 설치됨
- 다른 프로젝트에서 사용 시: `npm install googleapis --no-save`

## 인증 초기화 (공통)

```javascript
const { google } = require('googleapis');
const fs = require('fs');

const CREDS = JSON.parse(fs.readFileSync('D:/projects/common-task/gdrive-credentials.json', 'utf8'));
// full drive scope (조회/삭제 포함)
const TOKEN = JSON.parse(fs.readFileSync('D:/projects/common-task/gdrive-token-readonly.json', 'utf8'));

const oauth2Client = new google.auth.OAuth2(
  CREDS.installed.client_id,
  CREDS.installed.client_secret,
  'http://localhost:3333'
);
oauth2Client.setCredentials(TOKEN);

const drive = google.drive({ version: 'v3', auth: oauth2Client });
```

## 업로드

```javascript
async function uploadFile(filePath, folderId) {
  const path = require('path');
  const res = await drive.files.create({
    requestBody: {
      name: path.basename(filePath),
      parents: folderId ? [folderId] : [],
    },
    media: { body: fs.createReadStream(filePath) },
    fields: 'id, webViewLink',
  });
  await drive.permissions.create({
    fileId: res.data.id,
    requestBody: { role: 'reader', type: 'anyone' },
  });
  return res.data.webViewLink;
}
```

## 조회 (용량순, 오래된순, 휴지통)

```javascript
// 용량 현황
const about = await drive.about.get({ fields: 'storageQuota' });

// 큰 파일 순
const big = await drive.files.list({
  q: "mimeType != 'application/vnd.google-apps.folder' and trashed = false",
  orderBy: 'quotaBytesUsed desc',
  pageSize: 30,
  fields: 'files(id,name,size,mimeType,modifiedTime,createdTime)',
});

// 오래된 파일 순
const old = await drive.files.list({
  q: "mimeType != 'application/vnd.google-apps.folder' and trashed = false",
  orderBy: 'createdTime',
  pageSize: 20,
  fields: 'files(id,name,size,mimeType,createdTime)',
});
```

## 삭제

```javascript
// 휴지통으로 이동
await drive.files.update({ fileId: 'FILE_ID', requestBody: { trashed: true } });

// 영구 삭제
await drive.files.delete({ fileId: 'FILE_ID' });

// 휴지통 비우기
await drive.files.emptyTrash();
```

## 공유 링크 생성
- `permissions.create`로 `anyone` + `reader` 권한 부여 → `webViewLink`가 공유 링크
- 폴더 ID 지정 시 해당 폴더에 업로드 (미지정 시 루트)

## 주의사항
- token 자동 갱신: `refresh_token`이 있어 `access_token` 만료 시 자동 갱신
- 대용량 파일: resumable upload 사용 권장 (googleapis가 자동 처리)
- full drive token은 모든 파일 접근 가능 (조회/수정/삭제)
- GCP 프로젝트: `gcp1-489514`, OAuth 클라이언트: `GCP` (데스크톱 앱)
