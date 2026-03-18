# Architecture

The Hive is a 5-layer stack. Each layer works independently and compounds when combined.

## The Stack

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

## Layer 1: Pi (Agent Runtime)

Each workspace runs an independent pi process.

- **Interactive mode** — full TUI with tools, extensions, skills
- **RPC mode** (`--mode rpc`) — headless JSON-over-stdin control
- **Extension API** — 30+ lifecycle events, tool registration, EventBus
- **Session management** — fork, navigate tree, compact, export

## Layer 2: cmux Extension (Bridge) — EXISTS

The current `pi-cmux` extension. Bridges pi ↔ cmux. Handles:

- Sidebar status (Running/Idle/Needs input)
- Session naming via haiku subprocess
- Live tool activity display
- Turn summary generation
- Notification lifecycle + peon-ping
- Three tools: `cmux`, `cmux_status`, `cmux_notify`
- Worker mode (`PI_CMUX_ROLE=worker`)

**This is what we extend.** New tools: `spawn_pi`, `read_agent`, `send_agent`, `kill_agent`. Fleet tracker state. RPC worker pool management.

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

## Agent Identity

Each spawned agent gets a UUID short prefix. This ID traces through:

```
cmux workspace → pi session → task store → fleet dashboard → completion handler
```

Single key across all layers.

## Two Worker Tiers

| | Visible (spawn-pi) | Headless (RPC) |
|---|---|---|
| Use case | Complex tasks needing observation | Simple parallel tasks |
| Visibility | Full cmux workspace, switchable | Invisible, results via dashboard |
| Cost | One workspace per agent | No workspace overhead |
| Limit | ~5-8 practical | 20+ concurrent practical |
| Example | "Refactor auth system" | "Lint these 15 files" |
