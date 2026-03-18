# Architecture

## Component Map

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              cmux (macOS app)                           │
│                                                                         │
│  ┌─ workspace:1 "orchestrator" ────────────────────────────────────┐    │
│  │  ┌─ pi (opus) ──────────────┐  ┌─ Fleet Dashboard ──────────┐  │    │
│  │  │ Tools:                    │  │ agent:1 auth   ● Running   │  │    │
│  │  │   spawn-pi                │  │ agent:2 tests  ◉ Idle      │  │    │
│  │  │   read-agent              │  │ agent:3 deploy ● Running   │  │    │
│  │  │   send-agent              │  │ rpc:1 lint     ◌ Queued    │  │    │
│  │  │   kill-agent              │  │                            │  │    │
│  │  │   TaskCreate/Execute/...  │  │ [2/4 done] ████░░░ 50%    │  │    │
│  │  │   cmux/cmux_status/notify │  └────────────────────────────┘  │    │
│  │  └──────────────────────────┘                                    │    │
│  └──────────────────────────────────────────────────────────────────┘    │
│                                                                         │
│  ┌─ workspace:2 "auth" ──────┐  ┌─ workspace:3 "tests" ──────────┐    │
│  │  pi (sonnet) — spawned     │  │  pi (sonnet) — spawned          │    │
│  │  cwd: ~/repos/auth-service │  │  cwd: ~/repos/test-suite        │    │
│  │  task: #1 "update auth"    │  │  task: #2 "run integration"     │    │
│  │  [visible, interactive]    │  │  [visible, interactive]          │    │
│  └────────────────────────────┘  └──────────────────────────────────┘    │
│                                                                         │
│  ┌─ RPC Worker Pool (invisible) ──────────────────────────────────┐    │
│  │  pi --mode rpc (haiku) × N   ← JSON-over-stdin control         │    │
│  │  High-throughput parallel tasks (lint, format, simple fixes)     │    │
│  └─────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────┘
```

## Layers

### Layer 0: cmux (Terminal Fabric)

The physical substrate. Manages windows, workspaces, panes, surfaces.
Provides: `tree`, `read-screen`, `send`, `new-workspace`, `notify`,
`mark-read`/`mark-unread`, `set-status`, sidebar, browser surfaces.

**Key capability for orchestration:** `new-workspace --cwd <path> --command <cmd>`
can spawn a pi session in one call. `read-screen` can observe any surface.
`send` can inject text into any surface.

### Layer 1: Pi (Agent Runtime)

Each workspace runs an independent pi process. Pi provides:

- **Interactive mode** — full TUI with tools, extensions, skills
- **RPC mode** (`--mode rpc`) — headless JSON-over-stdin control with
  prompt/steer/follow_up/abort/get_state/get_messages/compact/fork/new_session
- **Extension API** — 30+ lifecycle events, tool registration, `sendUserMessage()`,
  `sendMessage()`, `exec()`, EventBus, custom UI (widgets, overlays, footer)
- **Session management** — fork, navigate tree, switch, compact, export

### Layer 2: cmux Extension (Bridge)

The existing cmux extension (`joelhooks/pi-tools/cmux/cmux.ts`) bridges pi ↔ cmux.
Currently handles: sidebar status, lifecycle notifications, session naming, tool
activity display, mark-read/unread attention cycle.

**This spec extends it** with: `spawn-pi`, `read-agent`, `send-agent`, `kill-agent`
tools, fleet tracking state, RPC worker pool management, cross-session event relay.

### Layer 3: pi-tasks (Orchestration Logic)

`@tintinweb/pi-tasks` provides the task model:

- **Task DAG** with `blocks`/`blockedBy` dependency edges
- **Shared file-backed stores** with file locking for multi-session coordination
- **Subagent spawning** via EventBus RPC (`subagents:rpc:spawn`)
- **Auto-cascade** — completed tasks trigger dependent task execution
- **Process tracking** — output buffering, blocking wait, graceful stop
- **TUI widget** — live task list with spinners, token counts, elapsed time

### Layer 4: Orchestrator (User's Pi Session)

The human's primary session. Has all the tools from layers 2-3. Can:

- Break down high-level directives into task DAGs
- Spawn visible workers in cmux workspaces
- Spawn invisible RPC workers for high-throughput tasks
- Monitor fleet status via dashboard widget
- Steer/abort/retry workers
- Read worker output and make decisions
- Take over from any worker by switching workspaces

## Data Flow

```
User prompt
    │
    ▼
Orchestrator (pi, opus)
    │
    ├── TaskCreate × N ──→ pi-tasks store (file-backed, locked)
    │
    ├── spawn-pi ──→ cmux new-workspace ──→ Worker pi (interactive)
    │                     │                      │
    │                     │                      ├── tool_execution_start ──→ cmux set-status
    │                     │                      ├── agent_end ──→ cmux notify + mark-unread
    │                     │                      └── completion ──→ pi-tasks store update
    │                     │
    │                     └── read-screen ◀── Orchestrator polls or event-driven
    │
    ├── RPC bridge ──→ pi --mode rpc (headless)
    │                      │
    │                      ├── JSON stdout events ──→ Orchestrator
    │                      └── JSON stdin commands ◀── Orchestrator
    │
    └── Fleet Dashboard widget ◀── cmux tree + read-screen + task store
```

## Agent Identity

Each spawned agent gets a unique ID (UUID short prefix). This ID is:

- Set as a cmux surface/workspace tag
- Stored in the pi-tasks task metadata (`agentId`)
- Used as the `owner` field on the task
- Included in cmux sidebar status
- Used for the `agentTaskMap` lookup on completion

This creates a single key that traces through: cmux workspace → pi session →
task store → fleet dashboard → completion handler.

