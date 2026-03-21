# Architecture

The Hive is a 5-layer stack. Each layer works independently and compounds when combined.

## The Stack

Five layers from terminal fabric to orchestrator, each independent and composable.

```
Layer 4: Orchestrator          ← the human's pi session (opus)
Layer 3: pi-tasks              ← task DAG, shared stores, dependency resolution
Layer 2: cmux Extension        ← pi ↔ cmux bridge (EXISTS — pi-cmux)
Layer 1: Pi Agent Runtime      ← independent pi processes per workspace
Layer 0: cmux Terminal Fabric  ← workspaces, panes, surfaces, sidebar, notifications
```

## Layer 0: cmux (Terminal Fabric)

The physical substrate. Already exists as a macOS app.

- 130+ CLI methods: `tree`, `read-screen`, `send`, `new-workspace`, `notify`, sidebar
- Workspaces, panes, surfaces as first-class objects with refs (`workspace:1`, `surface:3`)
- `new-workspace --cwd <path> --command <cmd>` spawns a pi session in one call
- `read-screen` observes any surface; `send` injects text into any surface
- **v2 JSON protocol** — full parity with v1 CLI (workspace.create, pane.create, surface.split, etc). All v1 commands route through v2 internally. Future optimization path for high-throughput fleet operations via persistent socket instead of subprocess exec per call.

## Layer 1: Pi (Agent Runtime)

Each workspace runs an independent pi process.

- **Interactive mode** — full TUI with tools, extensions, skills
- **RPC mode** (`--mode rpc`) — headless JSON-over-stdin control
- **Extension API** — 30+ lifecycle events, tool registration, EventBus
- **Session management** — fork, navigate tree, compact, export

## Layer 2: cmux Extension (Bridge) — EXISTS + FLEET TOOLS (Phase 1)

The `pi-cmux` extension. Bridges pi ↔ cmux. 1249 lines, two modes:

**Shared (all sessions):**
- Sidebar status (Running/Idle/Needs input) with heartbeat timer
- Session naming via haiku subprocess (inflection-point renames)
- Live tool activity display in sidebar
- Turn summary generation
- Focus-aware notifications via `cmux identify` + peon-ping
- Three base tools: `cmux`, `cmux_status`, `cmux_notify`
- Worker mode (`PI_CMUX_ROLE=worker`) — keeps visibility, blocks spawning

**Orchestrator only (`!IS_WORKER`):**
- `spawn_pi` — split a visible worker pane in the current workspace (prompt via @file, interactive TUI, pane resizing)
- `read_agent` — read a worker's terminal output via `cmux read-screen`
- `send_agent` — steer a worker mid-flight via `cmux send`
- `kill_agent` — abort a worker (Ctrl-C → exit → close-surface, always cleans up pane)
- `list_agents` — show fleet status (id, workspace, model, status, elapsed)
- Fleet tracker: `Map<string, AgentInfo>`, MAX_AGENTS=5 (env-configurable)
- Spawn mechanics: Worker column topology. First worker: `new-pane --type terminal --direction right` + `resize-pane -L --amount 40` (creates worker column ~1/3 width). Subsequent workers: `new-split down --surface <existing-worker-surfaceRef>` (stack vertically in the worker column without stealing focus). Four iterations: (1) always-right → width crush, (2) `new-split` with buggy branch condition → wrong path, (3) `focus-pane` + `new-pane` → works but steals focus across workspaces, (4) `new-split --surface` with clean condition → correct stacking, no focus steal. AgentInfo tracks `surfaceRef` (for read-screen/send/close/split-targeting) and `paneRef` (for layout operations). Prompt → temp .md file → `@file` ref → single chained `cd && pi; rm` command via `cmux send`.
- Session cleanup: `session_shutdown` kills all agents, clears fleet

**Completion detection (LIVE).** Polling loop runs alongside the LLM — `setInterval(5s)` reads last 5 lines of each worker surface via `read-screen`. Two-condition detection: (1) Pi footer visible (`$0.175` cost pattern) WITHOUT spinner chars (`⠋⠙⠹...` or Working/Thinking) = pi at input prompt, agent finished its turn; (2) fallback: bare shell prompt (`❯` or `$` alone on line) = pi exited to shell. Critical fix (`cab575e`): original regex assumed workers exit to shell, but interactive workers stay in Pi's TUI — they never show a shell prompt during normal operation. You have to read the TUI rendering to detect idle state. When detected: marks agent idle, fires `pi.sendMessage({customType:"agent-completion", triggerTurn:true})` into the orchestrator session. The `triggerTurn` flag wakes the LLM — infrastructure-initiated turns, not LLM-initiated polls. 15s grace period after spawn for pi boot. **Debounce:** `IDLE_POLLS_REQUIRED=2` — agents must appear idle for 2 consecutive polls (10s) before completion fires, preventing false positives from brief inter-tool gaps. Per-agent `idleCount` counter resets on any active-work detection. Self-stops when fleet is empty. This is pi-cmux's first use of Pi's message API (previously sidebar-only).

## Layer 3: pi-tasks (Orchestration Logic) — EXTEND

`@tintinweb/pi-tasks` already provides:

- Task DAG with `blocks`/`blockedBy` dependency edges
- Shared file-backed stores with file locking
- Subagent spawning via EventBus RPC
- Auto-cascade (completed tasks trigger dependents)
- Process tracking, TUI widget

**Needs:** cmux-aware task execution, fleet state in task metadata, shared store protocol for multi-agent coordination.

## Layer 4: Orchestrator (User's Pi Session) — BUILD

The human's primary session with all tools from layers 2-3:

- Break down directives into task DAGs
- Spawn visible workers in cmux workspaces
- Spawn invisible RPC workers for throughput tasks
- Monitor fleet via dashboard widget
- Steer/abort/retry workers
- Take over from any worker by switching workspaces

## Key Insight

The orchestrator is an agent with tools, not a script. `spawn_workers`, `check_status`, `broadcast`, `escalate_to_user` are LLM-callable tools. The LLM decides when to spawn, intervene, or escalate.

## Knowledge Graph Nodes

The course maps to 7 seed nodes in the DataScript graph (`src/graph/`):

| Node | Type | Layer | Phase | Summary |
|------|------|-------|-------|---------|
| cmux-fabric | spine | 0 | — | Terminal multiplexer as agent substrate |
| pi-runtime | spine | 1 | — | Pi as the agent runtime |
| spawn-pi | spine | 2 | 1 | Launch visible workers in cmux workspaces |
| fleet-visibility | explorable | 2 | 2 | Monitor agents across workspaces |
| shared-coordination | explorable | 3 | 3 | Task DAGs, shared stores, auto-cascade |
| rpc-workers | explorable | 2 | 4 | Headless workers via pi --mode rpc |
| autonomous-orchestration | capstone | 4 | 5 | Supervisor loops, boomerang, phase pipelines |

See [[agent-team]] for the graph engine and background agents that maintain it.

## Agent Identity

Each spawned agent gets a UUID short prefix. This ID traces through:

```
cmux workspace → pi session → task store → fleet dashboard → completion handler
```

Single key across all layers.

## Two Worker Tiers

Visible workers for complex tasks, headless RPC workers for cheap parallel bulk work.

| | Visible (spawn-pi) | Headless (RPC) |
|---|---|---|
| Use case | Complex tasks needing observation | Simple parallel tasks |
| Visibility | Same-workspace pane split, directly observable | Invisible, results via dashboard |
| Cost | One pane per agent (same workspace) | No workspace overhead |
| Limit | ~2-3 safe, 4+ width-limited (Pi TUI crashes below ~35 cols) | 20+ concurrent practical |
| Example | "Refactor auth system" | "Lint these 15 files" |

## Two Rendering Surfaces (discovered 2026-03-18)

Fleet visibility needs to bridge two separate rendering layers that don't currently know about each other:

### 1. cmux sidebar — Cross-Workspace Broadcast

Visible from any workspace — the quiet signal that doesn't require switching context.

- pi-cmux renders ALL status through `cmux sidebar <key> <value>` CLI calls
- Visible from any workspace (switch workspaces, see other agents' sidebar)
- Per-workspace: each agent shows its OWN status (Running/Idle/Needs input, tool activity, session name)
- ~1283 lines of extension code (grew from ~760 during attention model refinement → ~1199 with fleet tools → ~1194 after hive workspace simplification → ~1249 with debounce + human-blocking tools → ~1283 with structured fleet logging and pnMatch scoping fix)

### 2. Pi TUI Widget — In-Session Aggregate View

Only visible inside the orchestrator session — the rich, detailed fleet view.

- Pi's `ctx.ui.setWidget()` API renders inline in the current session
- Only visible in the session that registered it
- The gremlin extension demonstrates this: phase indicator, agent team dots (●W ●G), lat check status
- Also: `pi.sendMessage()` injects messages into the session (gardener reports use this)

### Why This Matters for Fleet Dashboard
The fleet dashboard needs BOTH surfaces:
- **Each worker** broadcasts its status to cmux sidebar (already works via pi-cmux)
- **The orchestrator** aggregates all workers' status into a widget in ITS session (Phase 2 — requires `ctx.ui.setWidget()` which pi-cmux doesn't use yet)
- **Fleet alerts** (completions, failures, stuck agents) arrive via `pi.sendMessage()` into the orchestrator session — **BRIDGED** by completion polling (`pi.sendMessage({customType:"agent-completion", triggerTurn:true})`)

The completion polling loop (`6f9387e`) crossed the first bridge: pi-cmux now uses `pi.sendMessage()` to wake the orchestrator when workers finish. Remaining: `ctx.ui.setWidget()` for the aggregate dashboard view. The gremlin extension's `renderWidget()` pattern is the template for that.

## Per-Workspace Attention Contract (updated 2026-03-19)

The attention model is a three-state system with two paths into "Needs input":

```
                              agent_end
┌─────────────┐ ─────────────────────────────────→ ┌───────────────┐
│   Running   │                                    │  Needs Input  │
│  (green ●)  │ ──── blocking tool (MCQ) ────────→ │  (blue 🔔)    │
└─────────────┘       (mid-turn interrupt)         └───────────────┘
      ↑                                                   │
      │            before_agent_start                     │ pi.on("input")
      │                                                   ↓
      │                                            ┌──────────────┐
      └──────────── before_agent_start ──────────  │     Idle     │
                                                   │   (gray ○)   │
                                                   └──────────────┘
```

**Signals per transition:**
- **Running:** sidebar status only (quiet). Heartbeat timer (3s) updates tool activity + elapsed time.
- **Needs Input (agent_end):** sidebar + macOS notification + peon-ping (loud). Turn complete.
- **Needs Input (blocking tool):** sidebar + macOS notification + peon-ping (urgent, mid-turn). `_waitingForHuman` flag prevents heartbeat from overwriting status. Clears on next non-blocking tool or `agent_start`.
- **Idle:** clear sidebar + clear notifications (reset)

**Signal delegation asymmetry (fleet):** Workers suppress their own `agent_end` notifications (`!IS_WORKER` guard) — the orchestrator's completion polling is the sole channel for routine completions. But workers DO self-fire human-blocking-tool notifications (no `!IS_WORKER` guard on MCQ detection). Routing decision: routine state transitions delegate upward, urgent interrupts self-report. Priority determines the delegation path.

**Key design choice:** Focus detection via `cmux identify` — checks if `caller.surface_ref === focused.surface_ref`. Third iteration: (1) 30s interaction window → (2) always-notify → (3) precise cmux focus check. Notifications suppressed ONLY when the user is literally looking at the surface. For fleet: each worker checks its own focus independently.

**Platform gotcha:** cmux has a built-in `claude_code` status key. Extensions must call `clearBuiltinStatus()` on every `setStatus()` to prevent collision.

This per-workspace contract is the foundation for fleet aggregation — the orchestrator will poll or subscribe to all workspace sidebar states.
