---
tags:
  - type/doc
  - domain/pc-tool
  - load/on-demand
---

(root: pc-tools.md → 빠른 도구 선택)

# Windows UI Automation — PowerShell (접근성 API)

on-demand. AI task/대화에서 Windows 앱을 프로그래밍적으로 조작 시 Read.
별도 모듈 불필요 — .NET `System.Windows.Automation` 직접 사용.

## 실행 패턴

```bash
# 인라인
powershell.exe -NoProfile -Command "
  Add-Type -AssemblyName UIAutomationClient
  Add-Type -AssemblyName UIAutomationTypes
  # ... 코드 ...
"

# 파일
powershell.exe -NoProfile -File /tmp/ui_task.ps1
```

## 초기화 (모든 스크립트 상단)

```powershell
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root = [System.Windows.Automation.AutomationElement]::RootElement
```

## 앱/창 찾기

### 창 제목으로

```powershell
$condition = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::NameProperty,
    "Untitled - Notepad"
)
$window = $root.FindFirst([System.Windows.Automation.TreeScope]::Children, $condition)
```

### 프로세스명으로

```powershell
$allWindows = $root.FindAll(
    [System.Windows.Automation.TreeScope]::Children,
    [System.Windows.Automation.Condition]::TrueCondition
)
foreach ($w in $allWindows) {
    $proc = Get-Process -Id $w.Current.ProcessId -ErrorAction SilentlyContinue
    if ($proc.Name -eq "notepad") { $window = $w; break }
}
```

### AutomationId로

```powershell
$condition = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::AutomationIdProperty,
    "buttonClose"
)
$element = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
```

## 요소 검색

### ControlType으로

```powershell
# Edit(텍스트 입력) 타입 찾기
$condition = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Edit
)
$textBox = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
```

### 복합 조건 (AND)

```powershell
$nameCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::NameProperty, "OK"
)
$typeCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Button
)
$andCond = New-Object System.Windows.Automation.AndCondition(
    [System.Windows.Automation.Condition[]]@($nameCond, $typeCond)
)
$okBtn = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $andCond)
```

### 모든 요소 찾기

```powershell
$buttons = $window.FindAll(
    [System.Windows.Automation.TreeScope]::Descendants,
    $typeCond
)
foreach ($btn in $buttons) { Write-Host $btn.Current.Name }
```

## 조작 패턴

### 버튼 클릭 (InvokePattern)

```powershell
$pattern = $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
([System.Windows.Automation.InvokePattern]$pattern).Invoke()
```

### 텍스트 입력 (ValuePattern)

```powershell
$pattern = $textBox.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
$vp = [System.Windows.Automation.ValuePattern]$pattern
if (-not $vp.Current.IsReadOnly) {
    $vp.SetValue("입력할 텍스트")
}
# 읽기
$currentValue = $vp.Current.Value
```

### 체크박스 토글 (TogglePattern)

```powershell
$pattern = $checkbox.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
$tp = [System.Windows.Automation.TogglePattern]$pattern
$tp.Toggle()
# 상태: Off=0, On=1, Indeterminate=2
$state = $tp.Current.ToggleState
```

### 드롭다운 선택

```powershell
# 열기
$ep = [System.Windows.Automation.ExpandCollapsePattern]$dropdown.GetCurrentPattern(
    [System.Windows.Automation.ExpandCollapsePattern]::Pattern
)
$ep.Expand()

# 항목 찾기 + 선택
$itemCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::NameProperty, "Option Text"
)
$item = $dropdown.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $itemCond)
$sip = [System.Windows.Automation.SelectionItemPattern]$item.GetCurrentPattern(
    [System.Windows.Automation.SelectionItemPattern]::Pattern
)
$sip.Select()
```

## 대기 (폴링 기반)

```powershell
function Wait-ForElement {
    param(
        [System.Windows.Automation.AutomationElement]$parent,
        [System.Windows.Automation.Condition]$condition,
        [int]$timeoutMs = 10000,
        [int]$intervalMs = 200
    )
    $start = [DateTime]::Now
    while (([DateTime]::Now - $start).TotalMilliseconds -lt $timeoutMs) {
        $el = $parent.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
        if ($el) { return $el }
        [System.Threading.Thread]::Sleep($intervalMs)
    }
    return $null
}
```

## 요소 정보 조회

```powershell
Write-Host "Name: $($element.Current.Name)"
Write-Host "Type: $($element.Current.ControlType.ProgrammaticName)"
Write-Host "AutomationId: $($element.Current.AutomationId)"
Write-Host "Enabled: $($element.Current.IsEnabled)"
Write-Host "Offscreen: $($element.Current.IsOffscreen)"
```

## 트리 탐색 (디버깅용)

```powershell
function Print-Tree($el, $depth = 0) {
    $indent = "  " * $depth
    $name = if ($el.Current.Name) { $el.Current.Name } else { "(unnamed)" }
    $type = $el.Current.ControlType.ProgrammaticName
    Write-Host "$indent- [$type] $name"
    $children = $el.FindAll(
        [System.Windows.Automation.TreeScope]::Children,
        [System.Windows.Automation.Condition]::TrueCondition
    )
    foreach ($child in $children) { Print-Tree $child ($depth + 1) }
}
# 사용: Print-Tree $window
```

## 실전 패턴: 설치 마법사 자동화

```powershell
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$root = [System.Windows.Automation.AutomationElement]::RootElement

# 1. 설치 프로세스 시작
$proc = Start-Process "installer.exe" -PassThru
Start-Sleep -Seconds 3

# 2. 설치 창 찾기
$winCond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ProcessIdProperty, $proc.Id
)
$window = $root.FindFirst([System.Windows.Automation.TreeScope]::Children, $winCond)

# 3. Next 버튼 반복 클릭
for ($i = 0; $i -lt 5; $i++) {
    $nextCond = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::NameProperty, "Next"
    )
    $nextBtn = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $nextCond)
    if ($nextBtn) {
        ([System.Windows.Automation.InvokePattern]$nextBtn.GetCurrentPattern(
            [System.Windows.Automation.InvokePattern]::Pattern
        )).Invoke()
        Start-Sleep -Seconds 2
    }
}
```

## AHK vs UI Automation 선택

| 상황 | 추천 | 이유 |
|------|------|------|
| 키보드/마우스 시뮬레이션 | AHK v2 | Send/Click 간결 |
| 정확한 컨트롤 조작 | UI Automation | AutomationId로 정확 탐색 |
| 설치 마법사 (버튼만) | AHK v2 | 더 간단 |
| 복잡한 폼 (드롭다운+체크박스) | UI Automation | 패턴 기반 조작 |
| 요소 상태 확인 후 조건부 실행 | UI Automation | 속성 조회 가능 |
