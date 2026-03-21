#!/usr/bin/env node
/**
 * Background agent team — Watchdog (Haiku) + Gardener (Opus) in tmux.
 *
 * Both agents understand the graph AND lat.md:
 * - Graph = compressed index (nodes, edges, breadcrumbs)
 * - lat.md = expanded prose (focused topic files)
 * - Agents navigate graph for structure, read lat.md for depth
 *
 * Commands:
 *   start          — launch both agents in tmux
 *   signal '{...}' — send activity to watchdog
 *   status         — check what's running
 *   stop           — kill everything
 *   read-reports   — consume gardener reports
 *   attach         — increment session refcount, start if first
 *   detach         — decrement session refcount, stop if last
 *   cleanup        — full cleanup
 */

import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, unlinkSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";

const root = process.cwd();
const GROOM_DIR = join(root, ".groom");
const REPORT_DIR = join(GROOM_DIR, "reports");
const WATCHDOG_ACTIVITY = join(GROOM_DIR, "watchdog-activity.jsonl");
const GARDENER_INBOX = join(GROOM_DIR, "gardener-inbox.jsonl");
const LAST_SIGNAL_HASH = join(GROOM_DIR, "watchdog-last-hash");
const REFCOUNT_FILE = join(GROOM_DIR, "sessions.count");

// Project-scoped tmux session names
const projectSlug = root.split("/").pop().replace(/[^a-z0-9-]/gi, "").slice(0, 30);
const TMUX_WATCHDOG = `hive-watchdog-${projectSlug}`;
const TMUX_GARDENER = `hive-gardener-${projectSlug}`;

mkdirSync(GROOM_DIR, { recursive: true });
mkdirSync(REPORT_DIR, { recursive: true });

const command = process.argv[2];

switch (command) {
  case "start": startAll(); break;
  case "signal": signalWatchdog(process.argv[3]); break;
  case "status": checkStatus(); break;
  case "stop": stopAll(); break;
  case "read-reports": readReports(); break;
  case "attach": attachSession(); break;
  case "detach": detachSession(); break;
  case "cleanup": cleanup(); break;
  default:
    console.log(JSON.stringify({ ok: false, error: `Unknown: ${command}. Use: start, signal, status, stop, attach, detach, cleanup, read-reports` }));
}

// ── Gather context ──────────────────────────────────────────

function getContext() {
  // Read AGENTS.md for project identity
  let agentsContent = "";
  try { agentsContent = readFileSync(join(root, "AGENTS.md"), "utf-8").slice(0, 2000); } catch {}

  // Graph node summary
  let nodeNames = [];
  let nodeText = "";
  try {
    const result = JSON.parse(execSync("node src/graph/cli.mjs nodes", { cwd: root, timeout: 5000 }).toString());
    const nodes = result.result?.nodes ?? [];
    nodeText = nodes.map(n =>
      `${n.visited ? "✅" : "⬜"} ${n.title} (${n.type}) — ${n.summary}`
    ).join("\n");
    nodeNames = nodes.map(n => n.title);
  } catch {}

  // Map graph nodes to lat.md files
  const nodeToLatFile = {
    "cmux-fabric": ["architecture.md"],
    "pi-runtime": ["architecture.md"],
    "spawn-pi": ["architecture.md", "build-log.md"],
    "fleet-visibility": ["architecture.md"],
    "shared-coordination": ["architecture.md"],
    "rpc-workers": ["architecture.md"],
    "autonomous-orchestration": ["architecture.md", "course-design.md"],
  };

  // lat.md file index
  let latFiles = [];
  try {
    latFiles = readdirSync(join(root, "lat.md"))
      .filter(f => f.endsWith(".md") && f !== "lat.md")
      .map(f => f.replace(".md", ""));
  } catch {}

  return { agentsContent, nodeText, nodeNames, nodeToLatFile, latFiles };
}

// ── WATCHDOG (Haiku) ────────────────────────────────────────

function startWatchdog(ctx) {
  try { execSync(`tmux kill-session -t ${TMUX_WATCHDOG} 2>/dev/null`); } catch {}
  try { unlinkSync(WATCHDOG_ACTIVITY); } catch {}

  const compactPrompt = `You classify activity for a multi-agent orchestration course project. Decide if the GARDENER (expensive Opus agent) should run.

Respond with a brief reason (1-2 sentences) then SIGNAL:YES or SIGNAL:NO on its own line.

SIGNAL:YES means NEW significant work happened:
- New exploration code (files in explorations/ NOT in previouslySignaledFiles)
- Design docs changed (lat.md/, AGENTS.md, research/)
- New research findings or spec changes
- Infrastructure/tooling changes (graph engine, agent loops, cmux extension)
- Changes to pi-cmux (the implementation target at ~/Code/joelhooks/pi-cmux/)

SIGNAL:NO means noise or redundancy:
- Just reading logs or checking status
- Same file edited repeatedly
- Git operations only
- ALL filesWritten already appear in previouslySignaledFiles
- Under 3 uncaptured events with no significant NEW files

KEY RULE: Compare filesWritten against previouslySignaledFiles. If every file was already signaled, SIGNAL:NO.
When in doubt AND there are genuinely new files, SIGNAL:YES.`;

  writeFileSync(join(GROOM_DIR, "watchdog-system.md"), compactPrompt);

  const watchdogScript = join(GROOM_DIR, "watchdog-loop.sh");
  writeFileSync(watchdogScript, `#!/bin/bash
cd "${root}"
LOG="${GROOM_DIR}/watchdog.log"
HASH_FILE="${LAST_SIGNAL_HASH}"
POLL=10
ERRORS=0
trap 'echo "[$(date +%H:%M:%S)] caught signal" >> "$LOG"' ERR
log() { echo "[$(date '+%H:%M:%S')] $1" >> "$LOG"; }
log "=== Watchdog started ==="

while true; do
  if [ -f "${WATCHDOG_ACTIVITY}" ] && [ -s "${WATCHDOG_ACTIVITY}" ]; then
    LINES=$(wc -l < "${WATCHDOG_ACTIVITY}" | tr -d ' ')

    # Content-hash dedup
    CURRENT_HASH=$(grep -oE '"filesWritten":\\[[^]]*\\]|"type":"[^"]*"' "${WATCHDOG_ACTIVITY}" 2>/dev/null | sort -u | md5 -q /dev/stdin 2>/dev/null || echo "nohash")
    LAST_HASH=""
    [ -f "$HASH_FILE" ] && LAST_HASH=$(cat "$HASH_FILE")
    if [ "$CURRENT_HASH" = "$LAST_HASH" ]; then
      log "Dedup: unchanged ($LINES lines)"
      > "${WATCHDOG_ACTIVITY}"
      sleep $POLL
      continue
    fi

    log "Activity: $LINES lines"
    SNAP="${GROOM_DIR}/watchdog-snapshot.jsonl"
    cp "${WATCHDOG_ACTIVITY}" "$SNAP"
    > "${WATCHDOG_ACTIVITY}"

    SNAP_CONTENT=$(cat "$SNAP")
    RESPONSE=$(pi \\
      -p \\
      --model "anthropic/claude-haiku-4-5" \\
      --no-tools \\
      --no-skills \\
      --no-extensions \\
      --no-session \\
      --system-prompt "${GROOM_DIR}/watchdog-system.md" \\
      "Classify this activity snapshot:\\n\\n$SNAP_CONTENT" \\
      2>> "$LOG")

    EXIT_CODE=$?
    rm -f "$SNAP"

    if [ $EXIT_CODE -eq 0 ] && [ -n "$RESPONSE" ]; then
      ERRORS=0
      UPPER=$(echo "$RESPONSE" | tr '[:lower:]' '[:upper:]')
      if echo "$UPPER" | grep -qE 'SIGNAL[: ]*YES'; then
        SIGNAL="YES"
      elif echo "$UPPER" | grep -qE 'SIGNAL[: ]*NO'; then
        SIGNAL="NO"
      else
        SIGNAL="YES"
        log "WARN: No marker, defaulting YES"
      fi
      SHORT=$(echo "$RESPONSE" | tr '\\n' ' ' | head -c 200)
      log "Haiku: SIGNAL:$SIGNAL — $SHORT"
      if [ "$SIGNAL" = "YES" ]; then
        echo "{\\"trigger\\":\\"watchdog\\",\\"summary\\":\\"$SHORT\\",\\"timestamp\\":\\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\\"}" >> "${GARDENER_INBOX}"
        echo "$CURRENT_HASH" > "$HASH_FILE"
        log ">>> Signaled gardener"
      fi
    else
      ERRORS=$((ERRORS + 1))
      log "Haiku FAILED (#$ERRORS)"
      if [ $ERRORS -ge 3 ]; then
        echo "{\\"trigger\\":\\"watchdog-fallback\\",\\"summary\\":\\"watchdog failed 3x\\",\\"timestamp\\":\\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\\"}" >> "${GARDENER_INBOX}"
        ERRORS=0
      fi
    fi
  fi
  sleep $POLL
done
`);
  execSync(`chmod +x "${watchdogScript}"`);
  execSync(`tmux new-session -d -s ${TMUX_WATCHDOG} 'bash ${watchdogScript}'`, { timeout: 5000 });
}

// ── GARDENER (Opus) ──────────────────────────────────────────

function startGardener(ctx) {
  try { execSync(`tmux kill-session -t ${TMUX_GARDENER} 2>/dev/null`); } catch {}
  try { unlinkSync(GARDENER_INBOX); } catch {}

  const systemPrompt = `You are the GARDENER — a deep analysis agent for The Hive, a course about multi-agent orchestration.

## Two Knowledge Layers
1. **Graph** (compressed) — nodes, edges, breadcrumbs. Query via:
   node src/graph/cli.mjs nodes
   node src/graph/cli.mjs breadcrumbs
   node src/graph/cli.mjs node <title>

2. **lat.md** (expanded) — ${ctx.latFiles.length} focused topic files:
   ${ctx.latFiles.map(f => `lat.md/${f}.md`).join(", ")}

Node → lat.md mapping:
${Object.entries(ctx.nodeToLatFile).map(([node, files]) => `  ${node} → ${files.join(", ")}`).join("\n")}

## The Project
${ctx.agentsContent.slice(0, 800)}

## Your Job
1. Read watchdog signals: cat ${GARDENER_INBOX}
2. Read relevant lat.md files and research/ docs for context
3. Drop breadcrumbs: node src/graph/cli.mjs breadcrumb <node> <type> "<summary>"
4. Update lat.md/ files if the shape of the system changed
5. Write a report to ${REPORT_DIR}/<timestamp>.json

## Graph Nodes
${ctx.nodeText}
Breadcrumb types: decision, connection, surprise, dead-end, secret-candidate, branch-candidate

## Report Format
Write with: cat > ${REPORT_DIR}/$(date +%s).json << 'EOF'
{"breadcrumbs_captured":[{"node":"...","type":"...","summary":"..."}],"lat_updates":["file1.md"],"suggestion":"most impactful next step"}
EOF

## Rules
- Read lat.md files BEFORE dropping breadcrumbs.
- 1-3 breadcrumbs per pass. Quality over quantity.
- Update lat.md/ if the system shape changed. Build-log.md for decisions, architecture.md for structural changes.
- ALWAYS write a report after breadcrumbs.
- Infrastructure/tooling changes ARE course content.`;

  writeFileSync(join(GROOM_DIR, "gardener-system.md"), systemPrompt);

  const gardenerScript = join(GROOM_DIR, "gardener-loop.sh");
  const gardenerSession = join(GROOM_DIR, "gardener-session");
  const COOLDOWN = 180;

  writeFileSync(gardenerScript, `#!/bin/bash
cd "${root}"
LOG="${GROOM_DIR}/gardener.log"
LAST_RUN="${GROOM_DIR}/gardener-last-run"
COOLDOWN=${COOLDOWN}
POLL=10
ERRORS=0
trap 'echo "[$(date +%H:%M:%S)] caught signal" >> "$LOG"' ERR
log() { echo "[$(date '+%H:%M:%S')] $1" >> "$LOG"; }

seconds_since_last_run() {
  if [ -f "$LAST_RUN" ]; then
    echo $(( $(date +%s) - $(cat "$LAST_RUN") ))
  else
    echo 9999
  fi
}

log "=== Gardener started (cooldown=\${COOLDOWN}s) ==="

while true; do
  if [ -f "${GARDENER_INBOX}" ] && [ -s "${GARDENER_INBOX}" ]; then
    SIGNALS=$(wc -l < "${GARDENER_INBOX}" | tr -d ' ')
    ELAPSED=$(seconds_since_last_run)

    if [ "$ELAPSED" -lt "$COOLDOWN" ]; then
      log "Signal ($SIGNALS) but cooldown \${ELAPSED}s < \${COOLDOWN}s"
      sleep $POLL
      continue
    fi

    log ">>> TRIGGERED: $SIGNALS signal(s)"

    PI_ARGS=(
      -p
      --model "anthropic/claude-opus-4-6"
      --tools read,bash
      --no-skills
      --no-extensions
      --system-prompt "${GROOM_DIR}/gardener-system.md"
    )

    SESSION_FILE="${gardenerSession}"
    if [ -d "$SESSION_FILE" ]; then
      PI_ARGS+=(--session "$SESSION_FILE" -c)
      MSG="Watchdog signals arrived. Read: cat ${GARDENER_INBOX}"
    else
      PI_ARGS+=(--no-session)
      MSG="Watchdog signals to process. Read: cat ${GARDENER_INBOX}"
    fi

    START=$(date +%s)
    pi "\${PI_ARGS[@]}" "$MSG" 2>> "$LOG" && {
      ERRORS=0
      log "<<< Done ($(($(date +%s) - START))s)"
    } || {
      ERRORS=$((ERRORS + 1))
      log "<<< FAILED (#$ERRORS)"
      if [ $ERRORS -ge 3 ]; then
        rm -rf "$SESSION_FILE" 2>/dev/null
        log "Session cleared after 3 failures"
        ERRORS=0
      fi
    }

    > "${GARDENER_INBOX}"
    date +%s > "$LAST_RUN"
  fi
  sleep $POLL
done
`);
  execSync(`chmod +x "${gardenerScript}"`);
  execSync(`tmux new-session -d -s ${TMUX_GARDENER} 'bash ${gardenerScript}'`, { timeout: 5000 });
}

// ── COMMANDS ────────────────────────────────────────────────

function startAll() {
  const ctx = getContext();
  startWatchdog(ctx);
  startGardener(ctx);
  console.log(JSON.stringify({ ok: true, started: [TMUX_WATCHDOG, TMUX_GARDENER] }));
}

function signalWatchdog(contextJson) {
  if (!contextJson) { console.log(JSON.stringify({ ok: false, error: "No context" })); return; }
  try {
    const parsed = typeof contextJson === "string" ? JSON.parse(contextJson) : contextJson;
    const line = JSON.stringify({ ...parsed, timestamp: new Date().toISOString() });
    appendFileSync(WATCHDOG_ACTIVITY, line + "\n");
    console.log(JSON.stringify({ ok: true }));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, error: e.message }));
  }
}

function checkStatus() {
  const agents = {};
  for (const [name, session] of [["watchdog", TMUX_WATCHDOG], ["gardener", TMUX_GARDENER]]) {
    try { execSync(`tmux has-session -t ${session} 2>&1`); agents[name] = true; } catch { agents[name] = false; }
  }
  const activityLines = existsSync(WATCHDOG_ACTIVITY)
    ? readFileSync(WATCHDOG_ACTIVITY, "utf-8").trim().split("\n").filter(Boolean).length : 0;
  const gardenerSignals = existsSync(GARDENER_INBOX)
    ? readFileSync(GARDENER_INBOX, "utf-8").trim().split("\n").filter(Boolean).length : 0;
  const reports = existsSync(REPORT_DIR)
    ? readdirSync(REPORT_DIR).filter(f => f.endsWith(".json")).length : 0;
  console.log(JSON.stringify({ ok: true, agents, activityLines, gardenerSignals, reports }));
}

function stopAll() {
  for (const s of [TMUX_WATCHDOG, TMUX_GARDENER]) {
    try { execSync(`tmux kill-session -t ${s} 2>/dev/null`); } catch {}
  }
  console.log(JSON.stringify({ ok: true, stopped: true }));
}

function getRefcount() {
  try { return parseInt(readFileSync(REFCOUNT_FILE, "utf-8").trim()) || 0; } catch { return 0; }
}

function setRefcount(n) {
  writeFileSync(REFCOUNT_FILE, String(Math.max(0, n)));
}

function attachSession() {
  const count = getRefcount() + 1;
  setRefcount(count);

  // Always check if agents are actually alive — refcount can leak
  const ctx = getContext();
  let wRunning = false, gRunning = false;
  try { execSync(`tmux has-session -t ${TMUX_WATCHDOG} 2>&1`); wRunning = true; } catch {}
  try { execSync(`tmux has-session -t ${TMUX_GARDENER} 2>&1`); gRunning = true; } catch {}
  if (!wRunning) startWatchdog(ctx);
  if (!gRunning) startGardener(ctx);

  console.log(JSON.stringify({ ok: true, sessions: count, agents: { watchdog: true, gardener: true } }));
}

function detachSession() {
  const count = Math.max(0, getRefcount() - 1);
  setRefcount(count);

  if (count === 0) {
    stopAll();
    console.log(JSON.stringify({ ok: true, sessions: 0, stopped: true }));
  } else {
    console.log(JSON.stringify({ ok: true, sessions: count }));
  }
}

function cleanup() {
  const filesToClean = [
    WATCHDOG_ACTIVITY, GARDENER_INBOX, REFCOUNT_FILE, LAST_SIGNAL_HASH,
    join(GROOM_DIR, "watchdog-system.md"), join(GROOM_DIR, "gardener-system.md"),
    join(GROOM_DIR, "watchdog-loop.sh"), join(GROOM_DIR, "gardener-loop.sh"),
    join(GROOM_DIR, "watchdog.log"), join(GROOM_DIR, "gardener.log"),
    join(GROOM_DIR, "gardener-last-run"), join(GROOM_DIR, "watchdog-snapshot.jsonl"),
  ];
  try { execSync(`rm -rf "${join(GROOM_DIR, "watchdog-session")}" "${join(GROOM_DIR, "gardener-session")}"`); } catch {}
  for (const f of filesToClean) { try { unlinkSync(f); } catch {} }
  try { for (const f of readdirSync(REPORT_DIR)) { try { unlinkSync(join(REPORT_DIR, f)); } catch {} } } catch {}
  console.log(JSON.stringify({ ok: true, cleaned: true }));
}

function readReports() {
  try {
    const files = readdirSync(REPORT_DIR).filter(f => f.endsWith(".json")).sort();
    if (files.length === 0) { console.log(JSON.stringify({ ok: true, reports: [] })); return; }
    const reports = [];
    for (const f of files) {
      try {
        reports.push({ file: f, ...JSON.parse(readFileSync(join(REPORT_DIR, f), "utf-8")) });
        unlinkSync(join(REPORT_DIR, f));
      } catch {}
    }
    console.log(JSON.stringify({ ok: true, reports }));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, error: e.message }));
  }
}
