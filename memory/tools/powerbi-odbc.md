---
tags:
  - type/memory
  - domain/excel
  - load/on-demand
---

(root: excel-powerbi.md → "DirectQuery/ODBC 필요 시")

# Power BI + ODBC DirectQuery 패턴

출처: excel 프로젝트 (2026-02)

## 핵심 패턴

### MySQL ODBC 연결
- `Odbc.Query(connStr, "SQL")` 필수 (`Odbc.DataSource` + `HierarchicalNavigation=true` → 순환참조)
- ODBC 연결문자열에 `Uid`/`Pwd` 포함 금지 (PBI 자격증명 관리자 사용)
- MySQL ODBC Driver: `MySQL ODBC 9.6 Unicode Driver`

### DirectQuery 함정
- **Fact 뷰에서 Dim 기반 테이블 JOIN 금지**: Fact 뷰가 institution JOIN → DimInstitution도 institution 참조 → 순환참조. Fact 뷰는 inst_id FK만 노출
- **collation**: `utf8mb4_general_ci` 사용 (`utf8mb4_0900_ai_ci` + MySQL ODBC 9.6 → 0xC0000005 크래시)
- **DECIMAL 크래시**: `ROUND(나눗셈, 0)` → DECIMAL(17,0) → ODBC Container 크래시. `CAST(... AS SIGNED)` 사용
- **고아 테이블 금지**: 관계 0개 테이블 → DirectQuery 순환참조 유발

### PBIP 형식
- PBIR-Legacy (report.json + sections/visualContainers) 형식만 안정적
- 수동 TMDL/PBIR 변환 불가 — PBI Desktop 자체 저장만 가능
- `definition.pbism` 파일명 주의 (.bism 아님), `$schema` 필수
- 관계에 `crossFilteringBehavior: oneDirection` 명시 권장

### DAX
- `COUNTROWS(FILTER(...)) + 0` (DirectQuery BLANK 방지)

## 검증 루프
```bash
mysql -u root {db} < {프로젝트}/powerbi/views.sql
python {프로젝트}/powerbi/validate_model.py   # ERROR 0 필수
python {프로젝트}/powerbi/gen_report.py
```
