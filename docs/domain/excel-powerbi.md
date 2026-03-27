---
tags:
  - type/doc
  - domain/excel
  - load/on-demand
---

(root: CLAUDE.md → Multi-Agent/키워드 "Excel/PBI")

# Excel & Power BI 상세 규칙 (MCP/TMDL 기반)

`D:/projects/excel/CLAUDE.md` 에서 분리된 상세 규칙.

> **DirectQuery/ODBC 패턴 필요 시** → Read `~/.claude/memory/tools/powerbi-odbc.md` (순환참조 방지, PBIP 형식)

## 새 프로젝트 시작 절차

1. `excel/{프로젝트명}/` 폴더 생성
2. `sql/` → DDL + 분석 쿼리 배치
3. `CLAUDE.md` — DB 스키마 요약, 쿼리 목록
4. PBI Desktop에서 빈 보고서 생성 → `.pbip`으로 저장
5. MCP `connection_operations Connect` → PBI Desktop 연결
6. MCP로 시맨틱 모델 구성 (테이블 → 관계 → 메저)
7. `database_operations ExportToTmdlFolder` → TMDL 파일 저장

## MCP 시맨틱 모델 구성 순서

### Step 1: 연결

```
connection_operations → ListLocalInstances → Connect (dataSource: "localhost:{port}")
```

### Step 2: 테이블 생성 (M 쿼리)

```
table_operations Create → definitions: [{
  name: "DimXxx",
  mExpression: "Odbc.Query(\"Driver={MySQL ODBC 9.6 Unicode Driver};Server=localhost;Port=3306;Database={db};\", \"SELECT * FROM vw_dim_xxx\")",
  mode: "directQuery"
}]
```

### Step 3: 관계 설정

```
relationship_operations Create → definitions: [{
  fromTable: "FactXxx", fromColumn: "dim_id",
  toTable: "DimXxx", toColumn: "id",
  crossFilteringBehavior: "oneDirection",
  isActive: true
}]
```

### Step 4: DAX 메저

```
measure_operations Create → definitions: [{
  name: "메저명", tableName: "FactXxx",
  expression: "DIVIDE([A], [B]) * 100",
  formatString: "0.0"
}]
```

### Step 5: Import 모드 전환 + 데이터 Refresh

```
partition_operations Update  → mode: "import" (9개 테이블)
partition_operations Refresh → refreshType: "Full"
```

⚠ **사용자 수동 입력 필수 (MCP 자동화 불가)**:
첫 Refresh 시 PBI Desktop이 ODBC 자격증명 대화상자를 표시한다.
Refresh 실행 **전** AskUserQuestion으로 사용자에게 안내:
1. "PBI Desktop에 ODBC 자격증명 대화상자가 표시됩니다"
2. "사용자 이름: root, 비밀번호: (빈칸) 입력 후 확인"
3. 사용자가 "입력 완료" 응답 후 Refresh 실행
- 프로젝트당 1회만 필요 (이후 PBI Desktop이 캐시)
- 새 데이터 소스(다른 DB)마다 재입력 필요

### Step 6: MCP 검증

```
relationship_operations List   → 고아 테이블 확인 (관계 0개)
relationship_operations List   → 양방향 필터 확인
dax_query_operations Validate  → DAX 수식 유효성
dax_query_operations Execute   → EVALUATE 쿼리로 데이터 확인
```

### Step 7: TMDL 내보내기

```
database_operations ExportToTmdlFolder → tmdlFolderPath: "{프로젝트}/powerbi/tmdl"
```

## 에러 기록 절차

에러 수정 완료 후 이 파일(`excel-powerbi.md`)에 기록 (아래 에러 섹션별 분류).
프로젝트 CLAUDE.md에는 에러 테이블을 두지 않고 이 파일을 참조.

## MySQL charset 에러

| 에러 | 원인 | 해결 |
|------|------|------|
| `Invalid default value for 'status'` | ENUM 한글값이 euckr로 해석 | `SET NAMES utf8mb4;` |
| `Illegal mix of collations` | 클라이언트-서버 collation 불일치 | `SET NAMES utf8mb4; SET CHARACTER SET utf8mb4;` |
| `0xC0000005` ODBC Access Violation | `utf8mb4_0900_ai_ci` + ODBC 9.6 비호환 | DB+테이블 → `utf8mb4_general_ci` |

## PBI ODBC 에러

| 에러 | 원인 | 해결 |
|------|------|------|
| 순환 참조 (5→4→0) | `Odbc.DataSource` + `HierarchicalNavigation` | `Odbc.Query` + 직접 SQL로 전환 |
| ODBC 연결속성 'uid' | 연결문자열에 자격증명 포함 | `Uid=root;Pwd=;` 제거 |
| DECIMAL(17,0) 크래시 | `ROUND(나눗셈, 0)` → ODBC Container 크래시 | `CAST(... AS SIGNED)` 사용 |
| MySql.Database 내보내기 없음 | MySQL Connector/NET 미인식 | MySQL ODBC 9.6 드라이버 + Odbc.Query 전환 |

## MCP/PBI Desktop 에러

| 에러 | 원인 | 해결 |
|------|------|------|
| MySQL ODBC DirectQuery 미지원 | PBI Desktop이 MySQL ODBC 9.6을 DirectQuery 호환 원본으로 미인식 | Import 모드 사용 (partition mode: import → Full Refresh) |
| MCP 변경사항 model.bim 미반영 | MCP는 라이브 AS 인스턴스만 수정, Ctrl+S 반영 안 됨 | ExportTMSL → database 객체 추출 → model.bim 직접 작성 |
| 메저/컬럼 이름 충돌 | PBI 대소문자 무관 충돌 (ebitda 컬럼 vs EBITDA 메저) | 메저명을 다르게 지정 (예: `EBITDA합계`) |
| MCP 트랜잭션 잠금 | 열린 트랜잭션이 모든 후속 MCP 작업 차단 | PBI Desktop 완전 종료 후 재시작 |
| TMDL/PBIR 업그레이드 저장 실패 | PBI Desktop 저장 시 업그레이드 동작하지 않음 | 레거시(model.bim) 저장, TMDL은 MCP ExportToTmdlFolder |
| definition.pbir pages 속성 오류 | PBIR 스키마에 pages 속성 미정의 | $schema + version + datasetReference만 유지 |
| report.json 외부 변경 → 순환참조 | gen_report.py 재생성 → PBI 프로젝트 재로드 → M 쿼리 재평가 | MCP `partition_operations Refresh`로 데이터 재로드 |
| gen_report.py `stackedColumnChart` | PBI 내장 비주얼 타입명이 아님 | 누적 세로막대: `columnChart`, 누적 가로막대: `barChart` |
| 산점도 Fact 테이블 inst_name 없음 | Fact 뷰는 inst_id FK만 노출 | scatter_visual에 `cat_entity="DimInstitution"` 지정 |

## SQL 작성 규칙

- 한글 alias (`AS 창고명`)
- CTE(WITH) 적극 활용 (서브쿼리 중첩 대신 단계별 분리)
- `COALESCE`로 NULL 처리, `NULLIF`로 0 나눗셈 방지
- `FORMAT(금액, 0)`으로 가독성 확보
- 기간 파라미터: `SET @from_date / @to_date` 상단 선언
- 다대다 JOIN → 서브쿼리 분리 (카테시안 곱 방지)

## PBI ODBC M 쿼리 규칙

| 규칙 | 이유 |
|------|------|
| `Odbc.Query(connStr, "SQL")` 사용 (`Odbc.DataSource` 대신) | 순환참조 방지 |
| PBI 자격증명 관리자 사용 (`Uid`/`Pwd` 대신) | 보안 + PBI 표준 |
| `crossFilteringBehavior: oneDirection` | 양방향 필터 → 예측 불가 결과 |

## DirectQuery 모델링

| 규칙 | 이유 |
|------|------|
| 모든 테이블에 최소 1개 관계 설정 | 관계 0개 → 순환참조 |
| Fact 뷰는 FK만 노출 (Dim 직접 JOIN 대신) | 동일 테이블 참조 → 순환참조 |
| Dim에 JOIN 포함 (스노우플레이크 대신) | DimProject에서 `JOIN department` 직접 |
| `COUNTROWS(FILTER(...)) + 0` | BLANK 반환 방지 |
| `CAST(나눗셈 AS SIGNED)` (`ROUND` 대신) | DECIMAL(17,0) → ODBC 크래시 |

## DAX 패턴

- 비율: `DIVIDE([A], [B]) * 100` (formatString: "0.0")
- 회전율: `DIVIDE([출고], [재고])` (formatString: "0.00")
- 조건부 카운트: `COUNTROWS(FILTER(Table, 조건))`

## MCP 검증 (wf Tester Phase)

PBI 모델 작성/수정 완료 후 MCP로 검증:

### 검증 순서
1. `mysql -u root {db} < {프로젝트}/powerbi/views.sql` (뷰 재생성)
2. MCP `relationship_operations List` → 고아 테이블/양방향 필터 검출
3. MCP `dax_query_operations Validate` → 모든 메저 DAX 유효성
4. MCP `dax_query_operations Execute` → 주요 메저 EVALUATE 실행

### ERROR 시 직접 수정
MCP 검증에서 에러 발생 시:
1. 에러 분석 → MCP로 모델/views.sql 직접 수정
2. 검증 재실행
3. ERROR 0까지 반복 (최대 3회)
4. 3회 초과 시 사용자 확인

### Guardian PBI 체크리스트

Guardian 프롬프트에 PBI 프로젝트일 때 추가할 검증:
- [ ] Fact 뷰 SQL이 Dim M쿼리와 동일 베이스 테이블 JOIN 하는지
- [ ] 관계의 toColumn이 toTable에서 실제 고유값인지
- [ ] 모든 테이블에 관계 1개 이상 있는지
- [ ] M 쿼리가 Odbc.Query 패턴인지 (Odbc.DataSource 대신)
- [ ] 컬럼-메저 이름 충돌 없는지 (대소문자 무관, 예: ebitda 컬럼 vs EBITDA 메저)
- [ ] Import 모드 강제 확인 (MySQL ODBC → DirectQuery 미지원)
- [ ] definition.pbir 속성이 $schema, version, datasetReference만 포함하는지
- [ ] report.json의 entity.property가 model.bim에 존재하는지

### 검증 항목 (MCP 기반)

| # | 항목 | MCP 도구 | 심각도 |
|---|------|----------|--------|
| 1 | 고아 테이블 | relationship_operations List | ERROR |
| 2 | 양방향 필터 | relationship_operations List | WARNING |
| 3 | DAX 수식 유효성 | dax_query_operations Validate | ERROR |
| 4 | M 쿼리 패턴 | table_operations List (mExpression) | ERROR |
| 5 | 관계 키 유일성 | dax_query_operations Execute | WARNING |
| 6 | DAX BLANK (+0) | measure_operations List | WARNING |
| 7 | 그래프 순환 | relationship_operations List | ERROR |
