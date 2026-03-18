# cmux × pi: Multi-Agent Orchestration Rig

> A spec for turning cmux into the control plane for coordinated multi-agent
> development — visible, steerable, auditable.

## The Idea

cmux is already a terminal multiplexer with 130+ CLI methods, browser surfaces,
sidebar status, notifications, and workspace management. Pi is already an
extensible coding agent with RPC mode, lifecycle events, tool registration,
session forking, and an EventBus. **pi-tasks** already provides structured task
tracking with dependency DAGs, subagent spawning via EventBus RPC, auto-cascade,
and file-locked shared task stores.

None of these systems know about each other. This spec bridges them.

## What This Enables

**You sit in one pi session (the orchestrator).** You say:

> "Deploy the new auth system across all three repos."

The orchestrator:

1. Creates a task DAG via pi-tasks (4 tasks, 3 repos + integration tests)
2. Spawns 3 worker pi sessions in separate cmux workspaces via `spawn-pi`
3. Each worker gets a focused prompt, a scoped cwd, and a model assignment
4. The fleet dashboard widget shows live status of all agents
5. cmux sidebar/tab indicators show which workspaces need attention
6. Workers complete → pi-tasks auto-cascades to the integration test task
7. You can switch to any workspace and take over at any time
8. Everything is in your terminal — not a web UI, not an abstraction layer

## Design Principles

- **Visible by default.** Every agent runs in a real cmux workspace you can see,
  read, and interact with. No invisible background processes unless you opt in.
- **Steerable.** The orchestrator can steer workers mid-flight. You can take over
  from any agent. Workers can be aborted, retried, or redirected.
- **Composable.** Each piece (cmux extension, pi-tasks, RPC bridge, fleet
  dashboard) works independently and compounds when combined.
- **Safe.** Workers load `pi-cmux` (standalone package) for full visibility —
  never `--no-extensions` blindness. `PI_CMUX_ROLE=worker` disables subprocess
  spawns while keeping sidebar/notifications/tool activity. RPC workers are
  sandboxed. Shared task stores use file locking.

## Spec Files

| File | Contents |
|------|----------|
| [01-ARCHITECTURE.md](01-ARCHITECTURE.md) | System architecture and component map |
| [02-SPAWN-PI.md](02-SPAWN-PI.md) | `spawn-pi` tool — launch worker agents in cmux |
| [03-FLEET-DASHBOARD.md](03-FLEET-DASHBOARD.md) | Live multi-agent dashboard widget |
| [04-RPC-BRIDGE.md](04-RPC-BRIDGE.md) | Headless `pi --mode rpc` worker pool |
| [05-CROSS-SESSION.md](05-CROSS-SESSION.md) | Cross-workspace event relay |
| [06-TASK-INTEGRATION.md](06-TASK-INTEGRATION.md) | pi-tasks as the orchestration backbone |
| [07-PATTERNS-STOLEN.md](07-PATTERNS-STOLEN.md) | Patterns from dmux, pi-coordination, pi-boomerang, jido_symphony |

## Prior Art / Building Blocks

- **[pi-tasks](https://github.com/tintinweb/pi-tasks)** — Task DAG, subagent
  spawning, auto-cascade, shared stores, process tracking. The task model and
  EventBus RPC pattern are directly reusable.
- **cmux extension** (joelhooks/pi-tools) — Sidebar status, lifecycle hooks,
  notification lifecycle, live tool activity.
- **dag-dispatch** — Redis pub/sub pattern for async workflow completion.
- **codex-exec** — Background process spawning with output buffering.
- **job-monitor** — TUI widget for tracking active background jobs.
- **ralph-loop** — Iterative agent loops with PRD-driven task selection.

