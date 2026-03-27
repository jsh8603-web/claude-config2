---
tags:
  - type/memory
  - domain/automation
  - load/on-demand
date: 2026-03-25
---

(root: file-standards.md → 태그 3축 "태그 체계 변경 시")

# Obsidian 태그 체계 리서치 결과

## 핵심 결론

### Frontmatter vs 본문 태그
- **Frontmatter `tags:` 통일** 권장
- 본문 `#tag` 혼용 시 관리 어려움
- Properties 뷰에서 일괄 관리 가능
- Dataview 쿼리와 호환성 최고

### 중첩 태그
- `#project/website` 형태로 계층 구조 가능
- 태그 패널에서 트리형 접기/펼치기
- 상위 태그 검색 시 하위 태그 포함 (`tag:#domain` → `domain/coding`, `domain/google` 전부)

### 3축 분류 체계 (채택)
1. **type/** — 문서 종류 (rule, doc, skill, agent, prompt, key, output-style, memory)
2. **domain/** — 분야 (design-pattern, verification, coding, pc-tool, automation, google, git, infra, excel)
3. **load/** — 로드 시점 (always, on-demand, trigger)

### Tags vs Folders vs Links
- **폴더**: 프로젝트/파일 유형별 1차 분류
- **태그**: 교차 분류 (하나의 파일이 여러 관점에서 검색 가능)
- **링크**: 구체적 관계 표현 (MOC, 상호 참조)
- 세 가지를 병행하는 게 최선

### 태그 관리 원칙
- 파일당 2~4개 태그 (과하면 안 붙이게 됨)
- 월 1회 태그 감사 (미사용 태그 정리, 오타 수정)
- 태그 체계 변경 시 문서화 (이 파일 업데이트)

## 참조 소스
- [Folders vs linking vs tags—definitive guide](https://forum.obsidian.md/t/folders-vs-linking-vs-tags-the-definitive-guide-extremely-short-read-this/78468)
- [How to Use Tags in Obsidian Markdown](https://desktopcommander.app/blog/2026/01/29/how-to-use-tags-in-obsidian-markdown/)
- [Tags vs Links: Which Should You Use?](https://planettash.com/2025/05/28/obsidian-tags-vs-links-which-should-you-use/)
