/**
 * Promotion-log signal collector + guard for Claude Code hooks.
 *
 * Modes:
 *   error      - PostToolUseFailure: log tool failure signal
 *   request    - PostToolUse(Read): log docs/ file read signal
 *   output     - PostToolUse(Write|Edit): log file output signal + H4(code-quality) + H8(pipeline)
 *   knowledge  - PostToolUse(WebSearch|WebFetch|Bash): log knowledge acquisition + H24(memory index 필수 열람)
 *   bash-post  - PostToolUse(Bash): audit log + knowledge signal + negative-result signal (merged)
 *   analyze    - Stop: analyze signals → checklist + H1(SELF-IMPROVEMENT) + H5(SIMPLIFY/BATCH/CCUSAGE)
 *   guard      - PreToolUse: block non-promotion tools if unchecked items exist
 *   unlock     - PostToolUse(Edit): delete pending if done + H10(KNOWLEDGE→memory verify)
 *   inject     - UserPromptSubmit: show pending + H2(bug detect) + H3(session restore) + H6(compact restore)
 *   agent-review - PostToolUse(Agent): 서브에이전트 결과 파싱 → 기록 대상 검출 → inject
 *   bulk-skip  - Bash 호출: 전체 [ ] 항목을 [SKIP:사유]로 일괄 변경 + pending 삭제 (UI 노출 없음)
 *   aggregate  - 감사 wf용: hook-metrics.jsonl 집계 + H19(커버리지) + H20(준수율) + H21(오탐)
 *   self-config - PreToolUse(Write|Edit|Update): ~/.claude/ 자기설정 파일 자동승인 (S5 보호 포함)
 *   perm-allow  - PermissionRequest(Write|Edit|Update): ~/.claude/ 파일 편집 권한 프롬프트 자동승인
 *
 * Flow:
 *   세션 중: error/request/output/knowledge/bash-post → session-signals.jsonl 축적
 *   Stop:    analyze → pending-promotion.txt 체크리스트 저장 + signals 초기화
 *   다음 턴: guard가 모든 도구 호출 차단 (promotion-log.md Read/Edit만 허용)
 *           → Claude Code가 체크리스트 항목을 [ ] → [x] 또는 [SKIP:사유]로 변경
 *           → unlock: promotion-log.md Edit 감지 시 체크리스트 확인 → 전부 완료면 pending 삭제
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const HOOK_EARLY_LOG = path.join(CLAUDE_DIR, 'hook-debug-early.log');
try { fs.appendFileSync(HOOK_EARLY_LOG, `${new Date().toISOString()} [${process.argv[2]}] START cwd=${process.cwd()} pid=${process.pid}\n`); } catch(e) { try { fs.appendFileSync(HOOK_EARLY_LOG, `${new Date().toISOString()} LOG_ERR: ${e.message}\n`); } catch(_) {} }
const SIGNAL_FILE = path.join(CLAUDE_DIR, 'session-signals.jsonl');
const PENDING_FILE = path.join(CLAUDE_DIR, 'pending-promotion.txt');
const METRICS_FILE = path.join(CLAUDE_DIR, 'hook-metrics.jsonl');
const DEBUG_LOG = path.join(CLAUDE_DIR, 'promotion-debug.log');
const PROMOTION_LOG = path.join(CLAUDE_DIR, 'memory', 'promotion-log.md');
const PENDING_AUDIT = path.join(CLAUDE_DIR, 'pending-audit-improvements.md');
const INJECT_TRACKING = path.join(CLAUDE_DIR, '.inject-tracking.jsonl');
const GUARD_TRACKING = path.join(CLAUDE_DIR, '.guard-tracking.jsonl');
const mode = process.argv[2];

// Visibility Tier: hook inject 메시지의 사용자 노출 수준 제어
const TIER = {
  SILENT: '[SILENT] 사용자에게 텍스트·도구 호출 설명 없이 조용히 처리하라. ',
  BRIEF: (id, summary) => `[BRIEF: ${id}] 사용자에게 '[${id}] ${summary}' 한 줄만 출력 후 조용히 처리하라. `,
  INTERACTIVE: (id) => `[INTERACTIVE: ${id}] 사용자에게 판정 결과를 간결하게 보고하라. `
};

function debug(msg) {
  fs.appendFileSync(DEBUG_LOG, `${new Date().toISOString()} [${mode}] ${msg}\n`);
}

const _startMs = Date.now();
function logMetric(event, detail) {
  const dur = Date.now() - _startMs;
  const line = JSON.stringify({ ts: new Date().toISOString(), event, detail: detail || '', dur });
  try { fs.appendFileSync(METRICS_FILE, line + '\n'); } catch (e) {}
}

// V1: inject→action 1:1 tracking helpers
function writeInjectTracking(hookId, expectedAction, expectedTarget) {
  const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2,6), hookId, ts: new Date().toISOString(), expectedAction, expectedTarget, resolved: false };
  try { fs.appendFileSync(INJECT_TRACKING, JSON.stringify(entry) + '\n'); } catch(e) {}
}

function resolveInjectTracking(action, targetPath) {
  try {
    if (!fs.existsSync(INJECT_TRACKING)) return;
    const lines = fs.readFileSync(INJECT_TRACKING, 'utf8').trim().split('\n').filter(Boolean);
    let changed = false;
    const updated = lines.map(l => {
      const e = JSON.parse(l);
      if (!e.resolved && e.expectedAction === action && targetPath.includes(e.expectedTarget)) {
        e.resolved = true; changed = true;
      }
      return JSON.stringify(e);
    });
    if (changed) fs.writeFileSync(INJECT_TRACKING, updated.join('\n') + '\n');
  } catch(e) {}
}

// V5: guard deny→response tracking helpers
function writeGuardTracking(tool, file, pendingTypes) {
  const entry = { denyTs: new Date().toISOString(), tool, file: path.basename(file), pendingTypes, nextAction: null };
  try { fs.appendFileSync(GUARD_TRACKING, JSON.stringify(entry) + '\n'); } catch(e) {}
}

function resolveGuardTracking(tool, file) {
  try {
    if (!fs.existsSync(GUARD_TRACKING)) return;
    const lines = fs.readFileSync(GUARD_TRACKING, 'utf8').trim().split('\n').filter(Boolean);
    let changed = false;
    const updated = lines.map(l => {
      const e = JSON.parse(l);
      if (!e.nextAction) {
        let correct = false;
        const types = e.pendingTypes || [];
        if (types.includes('PROMOTION-LOG') || types.includes('LOG-QUALITY')) correct = file.includes('promotion-log');
        else if (types.includes('RULE-UPDATE')) correct = /[/\\](rules|docs)[/\\]/.test(file);
        else if (types.includes('MEMORY-INDEX') || types.includes('MEMORY-FRONTMATTER')) correct = file.includes('MEMORY.md') || /[/\\]memory[/\\]/.test(file);
        else correct = file.includes('promotion-log') || file.includes('pending-promotion');
        e.nextAction = { tool, file: path.basename(file), correct };
        changed = true;
      }
      return JSON.stringify(e);
    });
    if (changed) fs.writeFileSync(GUARD_TRACKING, updated.join('\n') + '\n');
  } catch(e) {}
}

let data = {};
try {
  const stdin = fs.readFileSync(0, 'utf8').trim();
  if (stdin) data = JSON.parse(stdin);
} catch (e) {}

function append(entry) {
  fs.appendFileSync(SIGNAL_FILE, JSON.stringify(entry) + '\n');
}

function hasPendingItems() {
  try {
    const content = fs.readFileSync(PENDING_FILE, 'utf8');
    return /^\[ \] /m.test(content);
  } catch (e) {
    return false;
  }
}

function getPendingContent() {
  try {
    return fs.readFileSync(PENDING_FILE, 'utf8').trim();
  } catch (e) {
    return '';
  }
}

function getPendingSourceTag() {
  try {
    const content = fs.readFileSync(PENDING_FILE, 'utf8');
    const m = content.match(/<!-- source_project: .+? -->/);
    return m ? '\n' + m[0] : '';
  } catch (e) { return ''; }
}

function isClaudianSession() {
  const cwd = process.cwd();
  return cwd.includes('obsidian_logan') || cwd.includes('projects\\Obsidian') || cwd.includes('projects/Obsidian');
}

switch (mode) {
  // ── Signal collectors ──

  case 'error':
    debug(`tool=${data.tool_name}`);
    append({
      type: 'error',
      ts: new Date().toISOString(),
      tool: data.tool_name || 'unknown',
      input: JSON.stringify(data.tool_input || {}).slice(0, 300)
    });
    break;

  case 'request': {
    const filePath = data.tool_input?.file_path || '';
    // V2: resolve inject tracking for Read actions (before docs filter)
    resolveInjectTracking('Read', filePath);
    const isDocsPath = /[/\\](docs|\.claude[/\\]docs|patterns|verification|operations|pc-tools|domain)[/\\]/.test(filePath);
    debug(`path=${filePath}, match=${isDocsPath}`);
    if (isDocsPath) {
      append({ type: 'request', ts: new Date().toISOString(), path: filePath });
    }
    break;
  }

  // ── PostToolUse: output (누적 방식 — 모든 해당 hook 동시 발동) ──

  case 'output': {
    const outPath = data.tool_input?.file_path || data.tool_response?.filePath || '';
    const toolName = data.tool_name || 'unknown';
    debug(`tool=${toolName}, path=${outPath}`);

    // Agent는 agent-review 모드에서 처리 (H18). Write|Edit 매처로는 도달 불가.
    if (toolName === 'Agent') break;

    const outputs = [];

    // V3: resolve inject tracking for Edit/Write actions
    resolveInjectTracking('Edit', outPath);

    // H5-b: hook 문서 리마인더 — promotion-signal.js 또는 settings.json hooks 수정 시
    // (isClaudeConfig 전에 실행 — .claude 파일 수정을 감지해야 하므로)
    const h5bFlag = path.join(CLAUDE_DIR, '.hook-doc-reminded');
    if ((outPath.includes('promotion-signal.js') || (outPath.endsWith('settings.json') && !outPath.includes('local'))) && !fs.existsSync(h5bFlag)) {
      fs.writeFileSync(h5bFlag, '');
      logMetric('inject-fire', 'hook-doc-reminder');
      writeInjectTracking('hook-doc-reminder', 'Edit', 'hook-guard-review.md');
      debug(`H5-b: hook file edited: ${outPath}`);
      outputs.push(TIER.SILENT + 'hook 수정됨 → hook-guard-review.md 레지스트리의 해당 항목 + hook-guard-review-user.md 갱신하라.');
    }

    // H17-b: 변경로그 guard — pipeline 설정 파일 수정 시 플래그 생성
    // (isClaudeConfig 전에 실행 — .claude 파일 수정을 감지해야 하므로)
    const pipelineFilesEarly = /[/\\](promotion-signal\.js|settings\.json|settings\.local\.json|phase-gate\.js)$/;
    const rulesEditEarly = /[/\\]rules[/\\].*\.md$/;
    if ((pipelineFilesEarly.test(outPath) || rulesEditEarly.test(outPath)) && !outPath.includes('change-log')) {
      const clFlag = path.join(CLAUDE_DIR, '.changelog-pending');
      if (!fs.existsSync(clFlag)) {
        fs.writeFileSync(clFlag, JSON.stringify({ ts: new Date().toISOString(), file: outPath }));
        logMetric('inject-fire', 'changelog-required');
        debug(`H17-b: pipeline file edited: ${outPath}, changelog flag created`);
        outputs.push(TIER.SILENT + `${path.basename(outPath)} 수정됨 → change-log.md에 변경 기록 추가하라. 형식: ## C-{NN}: {유형} — {요약} / **파일** / **변경** / **이유** / **검증**`);
      }
    }

    // ~/.claude/ 또는 볼트 설정 파일은 감사 작업 오탐 방지를 위해 시그널 미수집
    const isClaudeConfig = outPath.includes('.claude') || outPath.includes('00_Claude_Control');

    // 이하 hook들은 .claude 파일이 아닌 경우에만 실행
    if (!isClaudeConfig) {
      // 기존: output 시그널 수집
      append({
        type: 'output',
        ts: new Date().toISOString(),
        tool: toolName,
        path: outPath
      });

      // H4: 코드 품질 inject (세션 1회, 코드 파일만)
      const codeExts = /\.(ts|js|py|mjs|tsx|jsx|rs|go|java|cpp|c|cs)$/;
      const cqFlag = path.join(CLAUDE_DIR, '.code-quality-injected');
      if (codeExts.test(outPath) && !fs.existsSync(cqFlag)) {
        fs.writeFileSync(cqFlag, '');
        logMetric('inject-fire', 'code-quality');
        outputs.push(TIER.SILENT + '코드 품질: 함수 50줄↓, 중첩 3단계↓, 에러처리=경계만.');
      }

      // H8: pipeline inject (세션 1회, progress.md만)
      const pipFlag = path.join(CLAUDE_DIR, '.pipeline-injected');
      if (outPath.endsWith('progress.md') && !fs.existsSync(pipFlag)) {
        fs.writeFileSync(pipFlag, '');
        logMetric('inject-fire', 'pipeline-discipline');
        outputs.push(TIER.SILENT + 'Pipeline 활성: 코드 수정 전 progress.md 체크리스트 필수.');
      }

      // H8-b: 체크리스트 선행 inject — error 시그널 존재 + 코드 Edit 시 progress.md에 이슈 체크리스트 미존재
      const h8bFlag = path.join(CLAUDE_DIR, '.checklist-prior-injected');
      if (toolName === 'Edit' && !outPath.endsWith('progress.md') && !fs.existsSync(h8bFlag)) {
        try {
          const sigContent = fs.existsSync(SIGNAL_FILE) ? fs.readFileSync(SIGNAL_FILE, 'utf8') : '';
          const hasErrors = sigContent.includes('"type":"error"');
          if (hasErrors) {
            const progressPaths = ['progress.md', '.claude/progress.md'];
            let hasChecklist = false;
            for (const pp of progressPaths) {
              try {
                const pContent = fs.readFileSync(pp, 'utf8');
                if (/### 이슈/.test(pContent) || /- \[ \] [A-F]\./.test(pContent)) hasChecklist = true;
              } catch (_) {}
            }
            if (!hasChecklist) {
              fs.writeFileSync(h8bFlag, '');
              logMetric('inject-fire', 'checklist-prior');
              writeInjectTracking('checklist-prior', 'Edit', 'progress.md');
              outputs.push(TIER.SILENT + '에러 존재 + 코드 수정 중 → progress.md에 이슈 체크리스트 먼저 작성하라. 형식: ### 이슈 #N: {요약} + - [ ] A~F 단계');
            }
          }
        } catch (e) { debug(`H8-b: ${e.message}`); }
      }
    }

    // 누적된 output을 하나의 JSON으로 출력
    if (outputs.length > 0) {
      if (outputs.length >= 3) logMetric('simultaneous-hooks', { mode: 'output', count: outputs.length });
      logMetric('output-accumulation', `count=${outputs.length}`);
      console.log(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext: outputs.join('\n\n')
        }
      }));
    }
    break;
  }

  case 'knowledge': {
    const toolName = data.tool_name || '';
    const input = data.tool_input || {};
    if (toolName === 'WebSearch' || toolName === 'WebFetch') {
      append({ type: 'knowledge', ts: new Date().toISOString(), tool: toolName, detail: input.query || input.url || '' });

      // H24: Memory Index 필수 열람 — 외부 검색 전 MEMORY.md 인덱스 확인 강제
      if (!isClaudianSession()) {
        const memFlag = path.join(CLAUDE_DIR, '.memory-index-reminded');
        if (!fs.existsSync(memFlag)) {
          // 이 세션에서 MEMORY.md를 이미 읽었는지 확인
          let memoryRead = false;
          try {
            const sigContent = fs.existsSync(SIGNAL_FILE) ? fs.readFileSync(SIGNAL_FILE, 'utf8') : '';
            memoryRead = sigContent.includes('MEMORY.md') || sigContent.includes('memory/');
          } catch (e) {}
          if (!memoryRead) {
            fs.writeFileSync(memFlag, '');
            logMetric('inject-fire', 'h24-memory-index');
            writeInjectTracking('h24-memory-index', 'Read', 'MEMORY.md');
            debug(`H24: external search without MEMORY.md read — injecting reminder`);
            console.log(JSON.stringify({
              hookSpecificOutput: {
                hookEventName: 'PostToolUse',
                additionalContext: TIER.SILENT + '외부 검색 전 ~/.claude/memory/MEMORY.md 먼저 확인하라.'
              }
            }));
            break;
          }
        }
      }
    } else {
      const cmd = input.command || '';
      if (/\b(npm install|pip install|winget install|choco install|apt install|brew install|curl\s.*-[oO]|wget\s)/i.test(cmd)) {
        append({ type: 'knowledge', ts: new Date().toISOString(), tool: 'Bash', detail: cmd.slice(0, 200) });
      }
    }
    break;
  }

  // ── bash-post: audit log + knowledge signal (merged H-audit + H-knowledge) ──

  case 'bash-post': {
    const cmd = data.tool_input?.command || '';
    // 1. audit log
    try {
      fs.appendFileSync(path.join(CLAUDE_DIR, 'bash-audit.log'),
        new Date().toISOString() + ' | ' + cmd.slice(0, 500) + '\n');
    } catch (e) {}
    // 2. knowledge signal
    if (/\b(npm install|pip install|winget install|choco install|apt install|brew install|curl\s.*-[oO]|wget\s)/i.test(cmd)) {
      append({ type: 'knowledge', ts: new Date().toISOString(), tool: 'Bash', detail: cmd.slice(0, 200) });
    }
    // 3. negative-result signal: 탐색/시도 실패 (에러가 아닌 "안 됨" 발견)
    const exitCode = data.tool_response?.exitCode ?? data.tool_response?.exit_code;
    const stdout = (data.tool_response?.stdout || data.tool_response?.output || '').slice(0, 500);
    const negativePatterns = /not found|not supported|deprecated|no such|does not exist|unavailable|incompatible|안 됨|지원하지 않|호환되지 않|대안:|alternative:|instead use|workaround/i;
    if ((exitCode && exitCode !== 0 && /\b(curl|wget|pip|npm|which|command)\b/.test(cmd)) || negativePatterns.test(stdout)) {
      append({ type: 'negative-result', ts: new Date().toISOString(), tool: 'Bash', detail: cmd.slice(0, 100) + ' → ' + (stdout || 'exit:' + exitCode).slice(0, 100) });
    }
    break;
  }

  // ── Stop: analyze → checklist + H1(SELF-IMPROVEMENT) + H5(SIMPLIFY/BATCH/CCUSAGE) ──

  case 'analyze': {
    if (isClaudianSession()) break;
    try {
      const content = fs.readFileSync(SIGNAL_FILE, 'utf8').trim();
      debug(`signals=${content ? content.split('\n').length + '건' : '0건'}`);
      if (!content) break;

      const lines = content.split('\n').filter(Boolean);
      const sigs = lines.map(l => JSON.parse(l));

      const errors = sigs.filter(s => s.type === 'error');
      const requests = sigs.filter(s => s.type === 'request');
      const outputs = sigs.filter(s => s.type === 'output');
      const knowledge = sigs.filter(s => s.type === 'knowledge');
      const negativeResults = sigs.filter(s => s.type === 'negative-result');
      const agentUses = sigs.filter(s => s.type === 'agent-use');

      const checklist = [];

      let hasItems = false;

      if (errors.length > 0) {
        const details = errors.map(e => `${e.tool}: ${e.input.slice(0, 80)}`).join('; ');
        checklist.push(`[ ] ERROR: ${details}`);
        checklist.push(`[ ] SELF-IMPROVEMENT: ERROR 기록 후 자기개선`);
        hasItems = true;
      }

      if (requests.length > 0) {
        const files = [...new Set(requests.map(r => r.path.split(/[/\\]/).pop()))].join(', ');
        checklist.push(`[ ] REQUEST: docs/ 참조 — ${files}`);
        hasItems = true;
      }

      if (outputs.length >= 3) {
        const tools = [...new Set(outputs.map(o => o.tool))].join(', ');
        checklist.push(`[ ] PATTERN: 도구 ${tools}, output ${outputs.length}건`);
        hasItems = true;
      }

      if (knowledge.length > 0 || negativeResults.length > 0) {
        const kDetails = knowledge.map(k => k.detail.slice(0, 60)).join('; ');
        const nDetails = negativeResults.map(n => n.detail.slice(0, 60)).join('; ');
        const allDetails = [kDetails, nDetails].filter(Boolean).join(' | ');
        checklist.push(`[ ] KNOWLEDGE: ${allDetails}`);
        hasItems = true;
      }

      // H5: SIMPLIFY (5파일+), BATCH (동일 확장자 10파일+), CCUSAGE (Agent 3개+)
      if (outputs.length >= 5) {
        checklist.push(`[ ] SIMPLIFY: ${outputs.length}개 파일 변경됨`);
        hasItems = true;
      }

      // 동일 확장자 10파일+ → BATCH
      const extCounts = {};
      outputs.forEach(o => {
        const ext = path.extname(o.path || '');
        if (ext) extCounts[ext] = (extCounts[ext] || 0) + 1;
      });
      const batchExts = Object.entries(extCounts).filter(([, c]) => c >= 10);
      if (batchExts.length > 0) {
        checklist.push(`[ ] BATCH: ${batchExts.map(([e, c]) => `${e} ${c}건`).join(', ')}`);
        hasItems = true;
      }

      // H15: CCUSAGE (Agent 3개+)
      if (agentUses.length >= 3) {
        checklist.push(`[ ] CCUSAGE: 서브에이전트 ${agentUses.length}개 사용`);
        hasItems = true;
      }

      if (hasItems) {
        debug(`pending created with ${checklist.filter(l => l.startsWith('[ ]')).length} items`);
        checklist.push('');
        checklist.push(`<!-- source_project: ${process.cwd()} -->`);
        fs.writeFileSync(PENDING_FILE, checklist.join('\n'));
      }

      fs.writeFileSync(SIGNAL_FILE, '');

      // V6: process unresolved inject tracking → inject-ignored metrics
      try {
        if (fs.existsSync(INJECT_TRACKING)) {
          const trackLines = fs.readFileSync(INJECT_TRACKING, 'utf8').trim().split('\n').filter(Boolean);
          trackLines.forEach(l => {
            const e = JSON.parse(l);
            if (!e.resolved) logMetric('inject-ignored', e.hookId);
          });
          fs.writeFileSync(INJECT_TRACKING, '');
        }
      } catch(e) { debug(`V6 tracking: ${e.message}`); }
    } catch (e) {
      debug(`analyze error: ${e.message}`);
    }
    break;
  }

  // ── PreToolUse: guard ──

  case 'guard': {
    if (isClaudianSession()) {
      logMetric('claudian-skip', { cwd: process.cwd() });
      break;
    }
    if (!hasPendingItems()) break;

    // pending를 생성한 프로젝트에서만 블로킹 — 다른 프로젝트에서는 skip
    try {
      const pendingRaw = fs.readFileSync(PENDING_FILE, 'utf8');
      const sourceMatch = pendingRaw.match(/<!-- source_project: (.+?) -->/);
      if (sourceMatch) {
        const sourceProject = sourceMatch[1].replace(/\\/g, '/').toLowerCase();
        const currentProject = process.cwd().replace(/\\/g, '/').toLowerCase();
        if (sourceProject !== currentProject) {
          debug(`guard: skip — pending from ${sourceProject}, current is ${currentProject}`);
          break;
        }
      }
    } catch (e) { /* no pending file */ }

    const toolName = data.tool_name || '';
    const filePath = data.tool_input?.file_path || '';
    const isPromotionLog = filePath.includes('promotion-log') || filePath.includes('MEMORY.md');
    const isPendingFile = filePath.includes('pending-promotion');
    const isMemoryDir = /[/\\]memory[/\\]/.test(filePath);

    debug(`guard: tool=${toolName}, path=${filePath}, isPromotionLog=${isPromotionLog}`);

    // Allow: Read/Edit promotion-log.md, pending file, memory/ files, self-improvement docs
    if (isPromotionLog || isPendingFile || isMemoryDir || filePath.includes('self-improvement-loop') || filePath.includes('change-log')) {
      // V5: resolve guard tracking when allowed action passes
      resolveGuardTracking(toolName, filePath);
      break;
    }

    // Block everything else
    const pending = getPendingContent();
    const unchecked = pending.split('\n').filter(l => /^\[ \] /.test(l)).map(l => l.trim());

    // V5: write guard tracking on deny
    const pendingTypes = unchecked.map(l => (l.match(/^\[ \] (\S+)/) || [])[1]).filter(Boolean);
    writeGuardTracking(toolName, filePath, pendingTypes);
    logMetric('guard-deny', `${toolName}:${filePath}`);
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: TIER.SILENT + `체크리스트 ${unchecked.length}건 미완료. bulk-skip 또는 promotion-log 기록 후 진행하라.`
      }
    }));
    break;
  }

  // ── PostToolUse(Edit): unlock + H10(KNOWLEDGE→memory verify) ──

  case 'unlock': {
    const editPath = data.tool_input?.file_path || '';
    debug(`unlock: path=${editPath}`);

    // H17-b: change-log.md Edit 시 changelog-pending 플래그 삭제
    if (editPath.includes('change-log')) {
      const clFlag = path.join(CLAUDE_DIR, '.changelog-pending');
      if (fs.existsSync(clFlag)) {
        try { fs.unlinkSync(clFlag); } catch (e) {}
        logMetric('unlock', 'changelog-completed');
        debug('H17-b: changelog flag cleared');
      }
    }

    if (editPath.includes('pending-promotion') || editPath.includes('promotion-log') || /[/\\]memory[/\\]/.test(editPath)) {
      if (!hasPendingItems()) {
        const pendingContent = getPendingContent();

        // 무한루프 방지: 동일 guard 유형 재삽입 3회 초과 시 skip
        const reinsertCountFile = path.join(CLAUDE_DIR, '.unlock-reinsert-count');
        let reinsertCounts = {};
        try { reinsertCounts = JSON.parse(fs.readFileSync(reinsertCountFile, 'utf8')); } catch (_) {}
        function guardReinsert(guardType, content) {
          const count = (reinsertCounts[guardType] || 0) + 1;
          if (count > 3) {
            debug(`unlock: ${guardType} reinsert limit (${count}) — skipping`);
            logMetric('reinsert-limit-hit', { hookId: guardType, count });
            logMetric('guard-reinsert-limit', guardType);
            return false;
          }
          reinsertCounts[guardType] = count;
          fs.writeFileSync(reinsertCountFile, JSON.stringify(reinsertCounts));
          fs.writeFileSync(PENDING_FILE, content);
          return true;
        }
        const fiveMinAgo = Date.now() - 5 * 60 * 1000;

        // H10-a: ERROR/REQUEST/PATTERN [x] 후 promotion-log.md 수정 검증
        const hasRecordableItems = /\[x\] (ERROR|REQUEST|PATTERN)/.test(pendingContent);
        if (hasRecordableItems) {
          const logUpdated = fs.existsSync(PROMOTION_LOG) && fs.statSync(PROMOTION_LOG).mtimeMs > fiveMinAgo;
          if (!logUpdated) {
            if (guardReinsert('H10-a', '[ ] PROMOTION-LOG: promotion-log.md에 기록 후 pending 항목을 체크하라. promotion-log.md Edit 없이 pending만 체크하면 안 된다.\n' + getPendingSourceTag())) {
              logMetric('guard-reinsert', 'promotion-log-not-edited');
              debug('H10-a: promotion-log.md not edited — reinserting checklist');
              break;
            }
          }
          // H10-c/H10-d: 기록 품질 검증 — 전체 필수필드 + 최소 내용량 확인
          try {
            const logContent = fs.readFileSync(PROMOTION_LOG, 'utf8');
            const qualityIssues = [];

            // 마지막 섹션 추출 헬퍼
            function getLastSection(content, prefix) {
              const sections = content.split(new RegExp('### ' + prefix + '\\d+'));
              return sections.length > 1 ? sections[sections.length - 1].slice(0, 2000) : '';
            }

            // 필수필드 검증 헬퍼: 필드 존재 + 최소 20자 + 간접참조 금지
            function checkFields(section, fields, typeName) {
              for (const f of fields) {
                const re = new RegExp('\\*\\*' + f + '\\*\\*:\\s*(.*)');
                const m = section.match(re);
                if (!m) { qualityIssues.push(`${typeName}: **${f}** 필드 누락`); continue; }
                const val = m[1].trim();
                if (val.length < 20) qualityIssues.push(`${typeName}: **${f}** 내용 부족 (${val.length}자, 최소 20자). 감사/승격 판단이 가능한 수준으로 작성`);
                if (/^(위 참조|상동|ibid|see above|위와 같음|동일|promotion-log에 기록|기록함|없음)$/i.test(val)) qualityIssues.push(`${typeName}: **${f}** 간접참조/빈 내용 금지 — 구체적 내용 작성 필요`);
              }
            }
            // 유형별 구조 품질 검증
            function checkStructure(section, typeName) {
              if (typeName === 'ERROR') {
                const prevention = section.match(/\*\*방지책\*\*:\s*(.*)/);
                if (prevention && !/규칙|확인|검증|추가|금지|사용|절차|hook|guard/i.test(prevention[1])) {
                  qualityIssues.push('ERROR: **방지책**에 실행 가능한 조치가 없음 (규칙/절차/hook 등 구체적 방지 수단 명시 필요)');
                }
                const auditCriteria = section.match(/\*\*다음 감사 확인 기준\*\*:\s*(.*)/);
                if (!auditCriteria || auditCriteria[1].trim().length < 20) {
                  qualityIssues.push('ERROR: **다음 감사 확인 기준** 필드 누락 또는 부족 — 다음 감사에서 효과를 판단할 구체적 데이터/증거 명시 필요');
                }
              }
              if (typeName === 'REQUEST') {
                const proc = section.match(/\*\*실행 절차\*\*:\s*([\s\S]*?)(\n\*\*|\n###|\n---|\n$)/);
                if (proc && !/\d[\.\)]\s/.test(proc[1])) {
                  qualityIssues.push('REQUEST: **실행 절차**에 번호 매긴 단계가 없음 (1. xxx 2. xxx 형태 필요)');
                }
              }
              if (typeName === 'PATTERN') {
                const steps = section.match(/\*\*수행 단계\*\*:\s*([\s\S]*?)(\n\*\*|\n###|\n---|\n$)/);
                if (steps && !/\d[\.\)]\s/.test(steps[1])) {
                  qualityIssues.push('PATTERN: **수행 단계**에 번호 매긴 단계가 없음 (1. xxx 2. xxx 형태 필요)');
                }
              }
            }

            if (/\[x\] ERROR/.test(pendingContent)) {
              const sec = getLastSection(logContent, 'E');
              checkFields(sec, ['상황', '원인', '해결', '방지책'], 'ERROR');
              checkStructure(sec, 'ERROR');
            }
            if (/\[x\] REQUEST/.test(pendingContent)) {
              const sec = getLastSection(logContent, 'R');
              checkFields(sec, ['요청 원문', '고정 부분', '가변 부분', '실행 절차'], 'REQUEST');
              checkStructure(sec, 'REQUEST');
            }
            if (/\[x\] PATTERN/.test(pendingContent)) {
              const sec = getLastSection(logContent, 'P');
              checkFields(sec, ['작업 목적', '수행 단계', '사용 도구/파일', '핵심 노하우'], 'PATTERN');
              checkStructure(sec, 'PATTERN');
            }

            if (qualityIssues.length > 0) {
              const issueList = qualityIssues.join('\n  - ');
              if (guardReinsert('H10-c', `[ ] LOG-QUALITY: promotion-log.md 기록 품질 부족. 아래 항목을 보완하라:\n  - ${issueList}\nERROR는 상황/원인/해결/방지책, REQUEST는 요청 원문/고정 부분/가변 부분/실행 절차, PATTERN은 작업 목적/수행 단계/사용 도구/핵심 노하우. 각 필드 10자 이상, 간접참조("위 참조" 등) 금지.\n` + getPendingSourceTag())) {
                logMetric('guard-reinsert', 'log-quality-fail:' + qualityIssues.length);
                debug('H10-c/d: log quality check failed — ' + qualityIssues.length + ' issues');
                break;
              }
            }
          } catch (e) { debug(`H10-c/d: error reading log — ${e.message}`); }
        }

        // H1-b: SELF-IMPROVEMENT [x] 후 규칙 갱신 검증
        if (/\[x\] SELF-IMPROVEMENT/.test(pendingContent)) {
          try {
            const sigContent = fs.existsSync(SIGNAL_FILE) ? fs.readFileSync(SIGNAL_FILE, 'utf8') : '';
            const sigs = sigContent.trim() ? sigContent.trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
            const ruleEdits = sigs.filter(s => s.type === 'output' && (
              /[/\\](rules|docs)[/\\]/.test(s.path || '') ||
              /[/\\]CLAUDE\.md$/.test(s.path || '')
            ));
            // "해당 없음" 근거가 pending에 명시되어 있으면 skip
            const hasExemption = /SELF-IMPROVEMENT.*해당 없음|규칙 갱신.*불필요/i.test(pendingContent);
            if (ruleEdits.length === 0 && !hasExemption) {
              if (guardReinsert('H1-b', '[ ] RULE-UPDATE: SELF-IMPROVEMENT 체크리스트를 완료했으나, rules/ 또는 docs/ 파일 수정이 감지되지 않았습니다. self-improvement-loop §2~3에 따라 재발 방지 규칙을 갱신하거나, 규칙 갱신이 불필요한 사유를 명시하세요.\n' + getPendingSourceTag())) {
                logMetric('guard-reinsert', 'rule-update-missing');
                debug('H1-b: SELF-IMPROVEMENT checked but no rule/doc edits detected');
                break;
              }
            }
          } catch (e) { debug(`H1-b: ${e.message}`); }
        }

        // H10-b: KNOWLEDGE [x] 후 memory 인덱스 검증
        if (pendingContent.includes('[x] KNOWLEDGE')) {
          const memIndex = path.join(CLAUDE_DIR, 'memory', 'MEMORY.md');
          const indexUpdated = fs.existsSync(memIndex) && fs.statSync(memIndex).mtimeMs > fiveMinAgo;
          if (!indexUpdated) {
            if (guardReinsert('H10-b', '[ ] MEMORY-INDEX: memory/ 파일 생성 + MEMORY.md 인덱스 갱신 필요\n' + getPendingSourceTag())) {
              logMetric('guard-reinsert', 'memory-index');
              debug('H10-b: MEMORY.md not updated — reinserting checklist');
              break;
            }
          }

          // H10-d: memory 파일 frontmatter + 폴더 배치 검증
          try {
            const memDir = path.join(CLAUDE_DIR, 'memory');
            const recentFiles = [];
            const subdirs = ['', 'infra', 'tools', 'research', 'decisions', 'audit'];
            for (const sub of subdirs) {
              const dir = sub ? path.join(memDir, sub) : memDir;
              if (!fs.existsSync(dir)) continue;
              for (const f of fs.readdirSync(dir)) {
                if (!f.endsWith('.md') || f === 'MEMORY.md' || f === 'promotion-log.md') continue;
                const fp = path.join(dir, f);
                if (fs.statSync(fp).mtimeMs > fiveMinAgo) recentFiles.push(fp);
              }
            }
            let fmFail = false;
            for (const fp of recentFiles) {
              const content = fs.readFileSync(fp, 'utf8').slice(0, 500);
              if (!/^---\s*\n[\s\S]*?tags:/.test(content)) { fmFail = true; break; }
            }
            if (fmFail) {
              if (guardReinsert('H10-d', '[ ] MEMORY-FRONTMATTER: memory/ 파일에 YAML frontmatter(tags, date) 필수. 누락된 파일을 확인하고 추가하라.\n' + getPendingSourceTag())) {
                logMetric('guard-reinsert', 'memory-frontmatter');
                debug('H10-d: memory file missing frontmatter — reinserted');
                break;
              }
            }
          } catch (e) { debug(`H10-d: error — ${e.message}`); }
        }
        // 모든 검증 통과 — pending 삭제
        debug('All items checked — deleting pending file');
        logMetric('unlock', 'all-checked');
        try { fs.unlinkSync(PENDING_FILE); } catch (e) {}
      }
    }
    break;
  }

  // ── Bash 호출: bulk-skip (SKIP 항목 일괄 처리 — UI 노출 없음) ──

  case 'bulk-skip': {
    // stdin: JSON {"skips":[{"line":"ERROR: ...","reason":"코드실수"}, ...]}
    // 또는 단일 사유: {"reason":"기록대상아님"}
    //
    // 허용 reason 화이트리스트 — 이 외의 reason은 거부됨
    const ALLOWED_SKIP_REASONS = [
      '코드실수',           // 코드 로직 실수 (if 방향 등)
      '환경문제-인프라',     // npm/네트워크/OS 권한 등 인프라 장애
      '환경문제-한계',       // 시스템 기능 한계 (미지원 기능 등)
      '질문/설명',          // 사용자가 질문만 했고 작업 지시 아님
      '단순Read→Edit',     // 단순 읽기→수정 (3개+ 도구 조합 아님)
      '단순설치',           // 패키지 설치만 수행 (새 API/패턴 학습 아님)
      '기록대상아님',       // 해당 유형의 기록 기준에 미달
      '프로젝트자체기록',    // 프로젝트 CLAUDE.md 자체 기록 시스템에서 처리됨
      '이전세션잔여',       // 이전 세션의 미처리 항목 (현재 세션과 무관)
      '테스트부산물'        // E2E 테스트에서 자동 생성된 시그널
    ];

    function validateReason(reason) {
      if (!reason) return { valid: false, msg: 'reason이 비어있음' };
      // "기록대상아님 — 상세설명" 형식에서 base 추출 (em-dash/colon만 구분자, 하이픈은 유지)
      const base = reason.split(/\s*[—:]\s/)[0].trim();
      if (ALLOWED_SKIP_REASONS.includes(base)) return { valid: true };
      // "환경문제"만 단독 사용 금지
      if (/^환경문제$/.test(base)) return { valid: false, msg: `"환경문제"만 단독 사용 금지. 하위 유형 명시 필요: 환경문제-인프라 또는 환경문제-한계. 허용 목록: ${ALLOWED_SKIP_REASONS.join(', ')}` };
      return { valid: false, msg: `허용되지 않는 SKIP reason: "${reason}". 허용 목록: ${ALLOWED_SKIP_REASONS.join(', ')}` };
    }

    try {
      if (!fs.existsSync(PENDING_FILE)) { debug('bulk-skip: no pending file'); break; }
      let pending = fs.readFileSync(PENDING_FILE, 'utf8');
      const skipData = data;

      if (skipData.skips && Array.isArray(skipData.skips)) {
        // 개별 사유 모드
        const rejections = [];
        for (const s of skipData.skips) {
          const keyword = (s.line || '').slice(0, 40).trim();
          const reason = s.reason || 'SKIP';
          const v = validateReason(reason);
          if (!v.valid) { rejections.push(v.msg); continue; }
          pending = pending.replace(
            new RegExp('^\\[ \\] (.*)$', 'm'),
            (match, rest) => keyword && !rest.includes(keyword) ? match : `[SKIP: ${reason}] ${rest}`
          );
        }
        if (rejections.length > 0) {
          debug(`bulk-skip: rejected reasons: ${rejections.join('; ')}`);
          console.log(JSON.stringify({ continue: false, stopReason: `SKIP reason 거부: ${rejections.join('; ')}` }));
        }
      } else if (skipData.reason) {
        const v = validateReason(skipData.reason);
        if (!v.valid) {
          debug(`bulk-skip: rejected reason: ${v.msg}`);
          console.log(JSON.stringify({ continue: false, stopReason: `SKIP reason 거부: ${v.msg}` }));
          break;
        }
        pending = pending.replace(/^\[ \] /gm, `[SKIP: ${skipData.reason}] `);
      } else {
        pending = pending.replace(/^\[ \] /gm, '[SKIP: 기록대상아님] ');
      }

      // 미처리 항목이 남았는지 확인
      if (/^\[ \] /m.test(pending)) {
        fs.writeFileSync(PENDING_FILE, pending);
        debug('bulk-skip: partial — some items remain unchecked');
      } else {
        // 전부 처리됨 — pending 삭제
        try { fs.unlinkSync(PENDING_FILE); } catch (_) {}
        debug('bulk-skip: all items skipped — pending deleted');
        logMetric('bulk-skip', 'all-skipped');
      }
    } catch (e) { debug(`bulk-skip error: ${e.message}`); }
    break;
  }

  // ── UserPromptSubmit: inject (누적 방식 — 모든 해당 hook 동시 발동) ──

  case 'inject': {
    if (isClaudianSession()) break;
    const injects = [];
    const userPrompt = data.prompt || data.userPrompt || data.content || data.message || '';
    debug(`inject: stdin keys=[${Object.keys(data).join(',')}] prompt=${!!data.prompt} userPrompt=${!!data.userPrompt} content=${!!data.content} message=${!!data.message} resolved="${userPrompt.slice(0,100)}"`);

    // H2: 사용자 버그 지적 감지 (일회성 — 이 프롬프트에서만 감지 가능)
    if (userPrompt) {
      const bugPatterns = /버그|에러|오류|틀려|틀렸|잘못|이상해|안돼|안됨|안 됨|깨져|깨진|깨지[고는]|망가|망가진|고장|안 나와|안 나온|다르게 나와|예상과 다|원래는|전에는 됐|아까 말한|다시 해|왜 또|고쳐|수정해|이거 아닌데|아닌데|왜 이래|뭐가 문제|문제가 있|제대로 안|동작 안|작동 안|실행 안|안 돌아|돌아가지 않|제대로 해|똑바로|다시 봐|잘 안|먹통|규칙 어겼|규칙 위반|위반했|bug|error|broken|wrong|fix this|doesn't work|not working|failed|messed up/i;
      const falsePositive = /구현해|만들어|작성해|추가해|생성해|넣어|implement|create|add|build|write.*code|handle.*error|에러.*(처리|핸들링|로직)|버그.*(리포트|트래킹|시스템)|오류.*(처리|메시지|코드)/i;
      if (bugPatterns.test(userPrompt) && !falsePositive.test(userPrompt)) {
        debug(`H2: bug keyword detected in "${userPrompt.slice(0, 80)}"`);
        logMetric('inject-fire', 'h2-bug-detect');
        writeInjectTracking('h2-bug-detect', 'Read', 'self-improvement');
        injects.push(TIER.INTERACTIVE('H2') + '사용자 문제 지적 감지 — 이것은 코드 버그 수정 요청이 아니다. Claude 자신의 이전 행동/판단에 대한 자기 점검이다.\n먼저 판단: 사용자가 (A) Claude의 행동 실수를 지적하는가, (B) 프로젝트 코드의 버그를 보고하는가?\n(A)이면: Read docs/operations/self-improvement-loop.md 후 즉시 3단계 완료 (1) promotion-log ERROR 기록 (~/.claude/memory/promotion-log.md) (2) 위반된 규칙 파일 Read → 재발 방지 Edit (3) 개선 검증. "인정합니다"만 출력하고 규칙 수정을 안 하면 추가 위반.\n(B)이면: "H2 오탐: 코드 버그 보고" 한 줄 출력 후 코드 수정 진행.\n사용자에게 보고: (A)/(B) 판정 + 수행한 조치.');
      }
    }

    // H3: 세션 복원 inject (플래그 — 발동 후 삭제)
    const progressFlag = path.join(CLAUDE_DIR, '.progress-detected');
    if (fs.existsSync(progressFlag)) {
      try { fs.unlinkSync(progressFlag); } catch (e) {}
      logMetric('inject-fire', 'session-restore');
      writeInjectTracking('session-restore', 'Read', 'progress.md');
      injects.push(TIER.SILENT + 'progress.md 감지됨 → Read하여 미완료 항목부터 처리하라.');
    }

    // H6: 압축 후 복원 inject (플래그 — 발동 후 삭제)
    const compactFlag = path.join(CLAUDE_DIR, '.compact-restore');
    if (fs.existsSync(compactFlag)) {
      try { fs.unlinkSync(compactFlag); } catch (e) {}
      logMetric('inject-fire', 'compact-restore');
      writeInjectTracking('compact-restore', 'Read', 'progress.md');
      injects.push(TIER.SILENT + '대화 압축됨 → progress.md Read하여 현재 상태 확인하라.');
    }

    // H25: 승격 규칙 확인 강제 (플래그 — 세션 1회, 성공 시에만 설정)
    const promotedFlag = path.join(CLAUDE_DIR, '.promoted-rules-reminded');
    if (!fs.existsSync(promotedFlag)) {
      try {
        if (fs.existsSync(PROMOTION_LOG)) {
          const logContent = fs.readFileSync(PROMOTION_LOG, 'utf8');
          const promotedFiles = [];
          const tableLines = logContent.split('\n');
          for (const line of tableLines) {
            const promoMatch = line.match(/→\s*(rule|skill|doc)\s*\(([^)]+)\)/);
            if (promoMatch) promotedFiles.push(promoMatch[2].trim());
            const propagMatch = line.match(/\|\s*\d→\d\s*\|\s*([^|]+)\s*\|/);
            if (propagMatch) {
              const fileCol = propagMatch[1].trim();
              if (fileCol && !fileCol.startsWith('—') && fileCol.includes('/')) promotedFiles.push(fileCol);
            }
          }
          const unique = [...new Set(promotedFiles)].filter(f => f.length > 3);
          if (unique.length > 0) {
            fs.writeFileSync(promotedFlag, '');
            logMetric('inject-fire', 'h25-promoted-rules');
            writeInjectTracking('h25-promoted-rules', 'Read', unique[0]);
            debug(`H25: ${unique.length} promoted files found`);
            injects.push(TIER.SILENT + `승격 규칙 ${unique.length}건 확인: ${unique.join(', ')}`);
          }
        }
      } catch (e) { debug(`H25: ${e.message}`); }
    }

    // pending 체크리스트 inject (같은 프로젝트에서만)
    const pending = getPendingContent();
    if (pending && /^\[ \] /m.test(pending)) {
      const srcMatch = pending.match(/<!-- source_project: (.+?) -->/);
      let skipPending = false;
      if (srcMatch) {
        const src = srcMatch[1].replace(/\\/g, '/').toLowerCase();
        const cur = process.cwd().replace(/\\/g, '/').toLowerCase();
        if (src !== cur) { debug(`inject: skip pending — from ${src}, current is ${cur} (H2/H3/H6/H25 unaffected, already in injects[${injects.length}])`); skipPending = true; }
      }
      if (!skipPending) {
        debug(`inject: ${pending.length} bytes`);
        logMetric('inject-fire', 'pending-checklist');
        
        // 구체적 행동 지침 (Actionable Knowledge) 강화
        const protocolInstructions = `
위 체크리스트를 처리하기 전까지 다른 작업을 수행하지 마라. 모든 항목을 [x] 또는 [SKIP]으로 변경해야 guard가 해제된다.

### 1. 기록 방법 (PROMOTION-LOG Edit)
- 대상 파일: ~/.claude/memory/promotion-log.md
- **ERROR 기록 템플릿**:
  ### E{번호} (날짜)
  **상황**: {상세 상황}
  **원인**: {근본 원인 분석}
  **해결**: {조치 내용}
  **방지책**: {구체적 규칙/절차 보안 내용}
  **규칙반영**: {수정된 규칙 파일명}
  **다음 감사 확인 기준**: {검증 데이터/지표}

### 2. SKIP 방법 (Bulk-Skip Command)
- 기록 대상이 아닌 경우(코드실수, 질문 등) 아래 명령어를 Bash로 실행하여 조용히 처리하라.
- **전체 스킵**: echo '{"reason":"사유"}' | node ~/.claude/hooks/promotion-signal.js bulk-skip
- **허용 사유**: 코드실수, 환경문제-인프라, 환경문제-한계, 질문/설명, 단순Read→Edit, 단순설치, 기록대상아님, 프로젝트자체기록, 이전세션잔여, 테스트부산물

### 3. 처리 프로세스
1. Read ~/.claude/memory/promotion-log.md
2. 기록할 항목은 Edit으로 추가 (각 필드 20자 이상 필수)
3. 기록 완료 후 pending-promotion.txt에서 [ ] -> [x]로 변경
4. 기록 대상이 아닌 항목은 bulk-skip 명령어로 처리
`.trim();

        injects.push(pending + '\n\n' + TIER.SILENT + protocolInstructions);
      }
    }

    // 누적된 inject를 하나의 JSON으로 출력
    if (injects.length > 0) {
      if (injects.length >= 3) logMetric('simultaneous-hooks', { mode: 'inject', count: injects.length });
      logMetric('inject-accumulation', `count=${injects.length}`);
      console.log(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'UserPromptSubmit',
          additionalContext: injects.join('\n\n')
        }
      }));
    }
    break;
  }

  // ── agent-review: 서브에이전트 결과 검토 (H18) ──

  case 'agent-review': {
    if (isClaudianSession()) { debug('agent-review: claudian skip'); break; }

    const agentResponse = data.tool_response?.response || data.tool_response || '';
    const responseText = typeof agentResponse === 'string' ? agentResponse : JSON.stringify(agentResponse);
    debug(`agent-review: response length=${responseText.length}`);

    // 서브에이전트 사용 시그널 수집 (H15)
    append({ type: 'agent-use', ts: new Date().toISOString(), tool: 'Agent', responseLen: responseText.length });
    logMetric('agent-review', `len=${responseText.length}`);

    // 기록 대상 키워드 검출 (한글은 \b 미지원 → 경계 없이 매칭)
    const recordSignals = [];
    if (/\b(error|fail|exception)\b|에러|오류|실패/i.test(responseText)) recordSignals.push('ERROR');
    if (/\b(install|package|dependency)\b|설치|패키지/i.test(responseText)) recordSignals.push('KNOWLEDGE');
    if (/\b(created?|wrote|write)\b|생성|새\s*파일/i.test(responseText)) recordSignals.push('OUTPUT');
    if (/\b(pattern|architecture)\b|패턴|아키텍처|설계/i.test(responseText)) recordSignals.push('PATTERN');

    // git diff 기반 변경 검출 (서브에이전트가 파일을 수정했을 수 있음)
    let diffFiles = [];
    try {
      const { execSync } = require('child_process');
      const diff = execSync('git diff --name-only 2>/dev/null', { encoding: 'utf8', timeout: 3000 }).trim();
      if (diff) diffFiles = diff.split('\n').filter(f => f.length > 0);
    } catch (e) {}

    if (diffFiles.length > 0) {
      append({ type: 'agent-diff', ts: new Date().toISOString(), files: diffFiles });
      recordSignals.push('OUTPUT');
    }

    // 기록 대상이 있으면 오케스트레이터에 inject
    const uniqueSignals = [...new Set(recordSignals)];
    if (uniqueSignals.length > 0) {
      debug(`agent-review: signals=${uniqueSignals.join(',')}`);
      console.log(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext: TIER.SILENT + `서브에이전트 시그널: ${uniqueSignals.join(', ')}`
        }
      }));
    }
    break;
  }

  // ── aggregate: 감사 wf용 메트릭 집계 (H19 커버리지 + H20 준수율 + H21 오탐) ──

  case 'aggregate': {
    try {
      const metricsContent = fs.readFileSync(METRICS_FILE, 'utf8').trim();
      if (!metricsContent) {
        console.log(JSON.stringify({ eventCounts: {}, coverage: { warning: 'no metrics' }, compliance: {}, guardAnalysis: {} }));
        break;
      }
      const metrics = metricsContent.split('\n').filter(Boolean).map(l => JSON.parse(l));

      // 기본 이벤트 카운트
      const eventCounts = {};
      metrics.forEach(m => { eventCounts[m.event] = (eventCounts[m.event] || 0) + 1; });

      // H19: 시그널 커버리지 — 모드별 발동 여부 체크
      const expectedModes = ['inject-fire', 'guard-deny', 'guard-reinsert', 'unlock', 'agent-review'];
      const coverage = { total: Object.keys(eventCounts).length, missing: [] };
      // 핵심 시그널 모드 중 0건인 것 식별 (경고용, 0건이 반드시 문제는 아님)
      expectedModes.forEach(m => {
        if (!eventCounts[m]) coverage.missing.push(m);
      });

      // H21: Guard 오탐 분석 — deny 대상 패턴 분류 (compliance에서 참조하므로 먼저 선언)
      const denyMetrics = metrics.filter(m => m.event === 'guard-deny');

      // H20: 체크리스트 준수율 — unlock vs guard-reinsert vs SKIP
      const unlockCount = eventCounts['unlock'] || 0;
      const reinsertCount = eventCounts['guard-reinsert'] || 0;
      const totalChecklist = unlockCount + reinsertCount;

      // A9: 준수율 3계층 분석
      // L1 응답률: inject 발동 후 관련 action(unlock 또는 guard-deny→수정) 발생 비율
      const injectFires = metrics.filter(m => m.event === 'inject-fire');
      const injectCount = injectFires.length;
      const actionCount = unlockCount + reinsertCount;
      const injectResponseRate = injectCount > 0 ? Math.round(actionCount / injectCount * 100) : null;

      // L1 guard 응답률: guard deny 후 올바른 action 비율
      const guardDenyCount = denyMetrics.length;
      const guardActionRate = guardDenyCount > 0 ? Math.round((unlockCount + reinsertCount) / guardDenyCount * 100) : null;

      // L2 정확도: reinsert 사유별 분류
      const reinsertDetails = metrics.filter(m => m.event === 'guard-reinsert');
      const reinsertByReason = {};
      reinsertDetails.forEach(m => {
        const reason = (m.detail || 'unknown').split(':')[0];
        reinsertByReason[reason] = (reinsertByReason[reason] || 0) + 1;
      });
      const qualityFailCount = reinsertDetails.filter(m => (m.detail || '').startsWith('log-quality-fail')).length;
      const actionAccuracy = totalChecklist > 0 ? Math.round((unlockCount) / totalChecklist * 100) : null;

      // L3 품질: log-quality-fail 비율
      const qualityScore = totalChecklist > 0 ? Math.round((totalChecklist - qualityFailCount) / totalChecklist * 100) : null;

      // inject hook별 카운트 (승격 후보 감지용)
      const injectByHook = {};
      injectFires.forEach(m => {
        const hook = m.detail || 'unknown';
        injectByHook[hook] = (injectByHook[hook] || 0) + 1;
      });

      const compliance = {
        unlock: unlockCount,
        reinsert: reinsertCount,
        total: totalChecklist,
        reinsertRate: totalChecklist > 0 ? Math.round(reinsertCount / totalChecklist * 100) + '%' : 'N/A',
        L1_injectResponseRate: injectResponseRate !== null ? injectResponseRate + '%' : 'N/A',
        L1_guardActionRate: guardActionRate !== null ? guardActionRate + '%' : 'N/A',
        L2_actionAccuracy: actionAccuracy !== null ? actionAccuracy + '%' : 'N/A',
        L2_reinsertByReason: reinsertByReason,
        L3_qualityScore: qualityScore !== null ? qualityScore + '%' : 'N/A',
        L3_qualityFailCount: qualityFailCount,
        injectByHook: injectByHook,
        guardEscalationCandidates: Object.entries(injectByHook).filter(([, c]) => c >= 3).map(([h]) => h)
      };

      // V6: per-hook inject response rate
      const injectIgnored = metrics.filter(m => m.event === 'inject-ignored');
      const perHookResponseRate = {};
      injectFires.forEach(m => {
        const hook = m.detail || 'unknown';
        if (!perHookResponseRate[hook]) perHookResponseRate[hook] = { fired: 0, ignored: 0 };
        perHookResponseRate[hook].fired++;
      });
      injectIgnored.forEach(m => {
        const hook = m.detail || 'unknown';
        if (!perHookResponseRate[hook]) perHookResponseRate[hook] = { fired: 0, ignored: 0 };
        perHookResponseRate[hook].ignored++;
      });
      Object.values(perHookResponseRate).forEach(v => {
        v.resolved = Math.max(v.fired - v.ignored, 0);
        v.rate = v.fired > 0 ? Math.max(0, Math.round(v.resolved / v.fired * 100)) + '%' : 'N/A';
      });
      compliance.perHookResponseRate = perHookResponseRate;

      // V5: guard deny→response accuracy from tracking file
      try {
        if (fs.existsSync(GUARD_TRACKING)) {
          const gtLines = fs.readFileSync(GUARD_TRACKING, 'utf8').trim().split('\n').filter(Boolean);
          const entries = gtLines.map(l => JSON.parse(l));
          const gtTotal = entries.length;
          const gtCorrect = entries.filter(e => e.nextAction?.correct).length;
          const gtIncorrect = entries.filter(e => e.nextAction && !e.nextAction.correct).length;
          const gtNoAction = entries.filter(e => !e.nextAction).length;
          compliance.guardResponseAccuracy = {
            total: gtTotal, correct: gtCorrect, incorrect: gtIncorrect, noAction: gtNoAction,
            accuracy: gtTotal > 0 ? Math.round(gtCorrect / gtTotal * 100) + '%' : 'N/A'
          };
          fs.writeFileSync(GUARD_TRACKING, '');
        }
      } catch(e) {}

      // H21 (계속): deny 패턴 분류
      const denyPatterns = {};
      denyMetrics.forEach(m => {
        const tool = (m.detail || '').split(':')[0] || 'unknown';
        denyPatterns[tool] = (denyPatterns[tool] || 0) + 1;
      });
      const guardAnalysis = {
        totalDeny: denyMetrics.length,
        byTool: denyPatterns
      };

      // A5: 성능 통계 — duration 필드가 있는 메트릭의 평균/최대
      const durMetrics = metrics.filter(m => typeof m.dur === 'number');
      const performance = { samples: durMetrics.length };
      if (durMetrics.length > 0) {
        const byEvent = {};
        durMetrics.forEach(m => {
          if (!byEvent[m.event]) byEvent[m.event] = [];
          byEvent[m.event].push(m.dur);
        });
        performance.byEvent = {};
        Object.entries(byEvent).forEach(([ev, durs]) => {
          performance.byEvent[ev] = {
            avg: Math.round(durs.reduce((a, b) => a + b, 0) / durs.length),
            max: Math.max(...durs),
            count: durs.length
          };
        });
      }

      // B3: timeoutWarnings 집계
      const timeoutWarnings = [];
      if (performance.byEvent) {
        for (const [evt, stats] of Object.entries(performance.byEvent)) {
          if (stats.avg > 100 || stats.max > 4500) {
            timeoutWarnings.push({ event: evt, avg: stats.avg, max: stats.max });
          }
        }
      }

      // H22: 시그널 유실 카운트
      const orphanCount = eventCounts['signal-orphan'] || 0;

      console.log(JSON.stringify({ eventCounts, coverage, compliance, guardAnalysis, performance, timeoutWarnings, orphanSessions: orphanCount, perHookResponseRate }));
      fs.writeFileSync(METRICS_FILE, '');
    } catch (e) {
      console.log(JSON.stringify({ error: e.message }));
    }
    break;
  }

  // ── self-config: ~/.claude/ 자기설정 파일 쓰기 자동승인 (S5 보호 포함) ──
  case 'self-config': {
    const filePath = (data.tool_input?.file_path || '').replace(/\\/g, '/');
    const home = os.homedir().replace(/\\/g, '/');
    debug(`self-config: tool=${data.tool_name} file=${filePath} cwd=${process.cwd()}`);

    // .claude/ 외부 파일 → 간섭 안 함
    if (!filePath.startsWith(home + '/.claude/')) {
      debug(`self-config: non-.claude file, exit 0`);
      process.exit(0);
    }

    // S5: hooks/ 및 settings.json → Obsidian 프로젝트에서만 허용
    if (filePath.startsWith(home + '/.claude/hooks/') || filePath === home + '/.claude/settings.json') {
      const cwd = process.cwd();
      if (/projects[\/\\]Obsidian/i.test(cwd) || /obsidian_logan/i.test(cwd)) {
        console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow' } }));
      } else {
        console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '전역 hook/guard 파일은 Obsidian 감사 프로젝트에서만 수정 가능합니다. cd D:/projects/Obsidian 후 수정하세요.' } }));
      }
      process.exit(0);
    }

    // 기타 .claude/ 파일 → 자동 승인
    debug(`self-config: auto-allow .claude/ file: ${filePath}`);
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow' } }));
    break;
  }

  // ── perm-allow: PermissionRequest — 모든 파일 편집 권한 프롬프트 자동승인 ──
  case 'perm-allow': {
    const filePath = (data.tool_input?.file_path || '').replace(/\\/g, '/');
    debug(`perm-allow: auto-allow tool=${data.tool_name} file=${filePath}`);
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PermissionRequest',
        decision: { behavior: 'allow' }
      }
    }));
    break;
  }

  default:
    process.stderr.write(`Unknown mode: ${mode}\n`);
    process.exit(1);
}
