# Build Log

Design decisions and insights that shaped the system. This is the garden — curated context about WHY things are the way they are.

Update this file when the shape of the system changes, not for every small decision.

## Project Initialized

**Type:** decision
**Date:** 2026-03-18

Course project scaffolded via `gremlin course init`. The Hive teaches multi-agent orchestration using cmux as the control plane for coordinated pi agent workloads.

**Key decisions:**
- Course lives in `badass-courses/course-the-hive-multi-agent-orchestration` alongside the-claw
- Implementation target is `/Users/joel/Code/joelhooks/pi-cmux` (the existing extension)
- Gist spec (8 files) dropped into `research/` as raw source material
- Gremlin course authoring infra wired via symlinks from `gremlin-course-authoring`
- Using the-claw as the structural template: explorations, lat.md, content modules

## Spec Origin

**Type:** context
**Date:** 2026-03-18

The spec was synthesized from 7+ repos: dmux, pi-coordination, pi-boomerang, jido_symphony, pi-verbosity-control, pi-tasks, and nicobailon's catalog. Key patterns stolen:

1. **LLM-based pane state detection** (dmux) — screen → cheap model → structured state
2. **Smart attention service** (dmux) — armed/fingerprint/focus-aware notifications
3. **Task queue + dependency resolution** (pi-coordination) — more mature than pi-tasks
4. **File reservations** (pi-coordination) — prevent multi-worker conflicts
5. **Supervisor loop** (pi-coordination) — nudge → restart → abandon stuck agents
6. **Execute-and-collapse** (pi-boomerang) — token efficiency for workers
7. **Polling/dispatch/monitor** (jido_symphony) — battle-tested OTP patterns

## Fork-Bomb Post-Mortem — Prior Context

**Type:** context
**Date:** 2026-03-18 (from prior session at `~/`)

The cmux extension triggered a recursive spawn loop before this course started. Root cause: helper `pi -p` subprocesses (session naming, turn summaries) loaded without `--no-extensions`, each child reloaded the cmux extension, spawned more children. Classic fork bomb.

**Three-layer fix now in place:**
1. `--no-extensions` + `--no-session` on every helper spawn
2. `PI_CMUX_CHILD=1` env guard — children bail at extension entry
3. State resets on `session_start` and `session_shutdown`

**Course relevance:** This is exactly the problem the spec's `PI_CMUX_ROLE=worker` mode solves at scale. Workers keep all visibility (sidebar, notifications, tool activity) but skip subprocess-spawning features. The fork-bomb defense becomes a lesson about recursive agent spawning — the most basic failure mode of multi-agent systems.

**Notification lifecycle refined:**
- Ripped out 30-second "interaction window" — interaction recency ≠ focus
- Now: always notify on `agent_end`, instantly clear on `input` event
- Sidebar = quiet signal (visible from other workspaces), notification = loud signal
- This attention model is the foundation the fleet dashboard builds on

## Architecture Decision: Extend pi-cmux, Don't Fork

**Type:** decision
**Date:** 2026-03-18

The orchestration tools (`spawn_pi`, `read_agent`, `send_agent`, `kill_agent`) will be added directly to the existing pi-cmux extension rather than creating a new package. Reasons:

- pi-cmux already has the cmux CLI wrapper, lifecycle hooks, and tool infrastructure
- Workers already load pi-cmux for visibility — adding orchestration tools to the same package means the orchestrator's tools are available without additional extension loading
- The `PI_CMUX_ROLE=worker` mode already gates dangerous features (subprocess spawning) — new orchestrator-only tools follow the same pattern

## Incremental Phase Plan

**Type:** decision
**Date:** 2026-03-18

The ambitious spec (7 research files, 5 layers) will ship incrementally. Each phase is a usable tool expansion:

1. **spawn_pi + companions** — Launch visible workers. 4 new tools in cmux.ts.
2. **Fleet dashboard** — TUI widget + sidebar sync. See all agents from one place.
3. **Shared task store** — Task DAGs across processes. Auto-cascade, file reservations.
4. **RPC worker pool** — Headless high-throughput workers via pi --mode rpc.
5. **Autonomous orchestration** — Supervisor loops, boomerang, LLM monitoring.

Key principle: each phase is usable the day it ships. No scaffolding that only pays off later.

Workers use normal extension auto-discovery with `PI_CMUX_ROLE=worker` guard (not explicit `-e` paths, which are brittle across installs).

## Authoring Infra: Watchdog + Gardener Ported from the-claw

**Type:** decision
**Date:** 2026-03-18

Ported the-claw's background agent team system for course authoring:

- **Knowledge graph** (`src/graph/`) — DataScript-powered graph with 7 seed nodes mapping to the 5 incremental phases + 2 foundation layers. SKOS concepts, breadcrumbs, branches, secrets.
- **Watchdog** (Haiku) — Bash loop in tmux, classifies activity, signals Gardener.
- **Gardener** (Sonnet) — Bash loop in tmux, deep analysis, breadcrumbs, lat.md updates.
- **Activity wiring** — Gremlin extension tracks file writes, commands, tool calls → signals watchdog on `agent_end`.

Uses bash loops (not cmux workspaces) for resilience. Upgrading to spawn_pi is future dogfooding.

See [[agent-team]] for the full architecture.

## Two Rendering Surfaces Discovery

**Type:** insight
**Date:** 2026-03-18

First-touch exploration of the gremlin extension's widget infrastructure revealed that pi-cmux and the gremlin extension use completely different rendering layers:

- **pi-cmux** → cmux CLI sidebar calls only (zero Pi UI APIs)
- **gremlin extension** → Pi's `ctx.ui.setWidget()` + `pi.sendMessage()`

These are independent layers that happen to coexist in the same Pi process. The fleet dashboard will be the first feature that needs to bridge them: workers broadcast via sidebar (existing), orchestrator aggregates via widget (new for pi-cmux).

The gremlin extension's agent team (watchdog/gardener tracking with ●W ●G widget indicators + report message injection) is the exact template for the fleet dashboard's rendering pattern. It's also a working prototype of the coordinator→worker orchestration loop itself — just using bash loops instead of cmux workspaces.

**Course relevance:** The upgrade from bash-loop agents → spawn_pi workspaces is a natural dogfooding progression. The authoring infrastructure IS the course content being built.

## Attention Model Stabilized — Two-State, Explicit Signals

**Type:** decision
**Date:** 2026-03-18

Five rapid iterations on cmux.ts refined the attention model from a heuristic system to an explicit two-state signal system:

**Removed:**
- `isUserActive()` — 30-second interaction window heuristic (interaction recency ≠ focus)
- `mark-read` / `mark-unread` — bounced workspace tabs, annoying
- Conditional notification suppression — tried to guess if user was watching

**Added:**
- `pi.on("input")` handler — first user-presence detection in pi-cmux
- `clearBuiltinStatus()` — suppresses cmux's built-in `claude_code` status key (platform collision)
- Always-notify policy on `agent_end`

**The stable contract:**
```
Agent runs  → sidebar: "Running" (green)    | no notification
Agent stops → sidebar: "Needs input" (blue) | macOS notification + peon-ping
User types  → sidebar: "Idle" (gray)        | clear all notifications
```

**Why this matters for fleet:** The spec proposed dmux's sophisticated three-level attention service (armed state, fingerprinting, focus-aware routing). That was deferred — the simple model works better for multi-workspace operation. With 5+ workspaces, you're almost never watching the right one, so every completion should signal. Fingerprinting/baseline suppression may return when fleet notification volume becomes a problem.

**Key gotcha:** cmux ships a built-in `claude_code` status key that overlaps with pi-cmux's custom status. Must actively clear it on every `setStatus()` call. Extensions compete with platform defaults.

**Extension size:** cmux.ts is now 1184 lines (up from ~760 at first exploration). Growth is in lifecycle hooks and notification refinement, not new tools yet.

## Phase 1 Implemented: Fleet Tools in cmux.ts (uncommitted)

**Type:** decision
**Date:** 2026-03-18

456 new lines added to cmux.ts (uncommitted working code). Phase 1 of the incremental plan is implemented:

**Five tools registered (orchestrator only, gated by `!IS_WORKER`):**
1. `spawn_pi` — Launch a worker pi agent in a cmux workspace
2. `read_agent` — Read a worker's terminal output via `cmux read-screen`
3. `send_agent` — Steer a worker mid-flight via `cmux send` + `send-key Enter`
4. `kill_agent` — Abort a worker (Ctrl-C → exit → optional workspace close)
5. `list_agents` — Show fleet status (id, workspace, model, status, elapsed time)

**Key architectural decisions that emerged:**

1. **Hive workspace pattern** — First `spawn_pi` creates a dedicated `🐝 hive` workspace. Subsequent workers split INTO it with alternating right/down directions. Workers live in a visible grid the human can switch to.

2. **Surface type gotcha** — `cmux new-workspace` creates a non-writable default surface. Must create a `terminal` type pane via `new-pane --type terminal`, then close the default. This is a significant platform quirk.

3. **Workers spawned via `cmux send`** — Not `--command` flag. The extension literally types the `pi` command into the terminal surface. This means workers are real interactive pi sessions with full TUI.

4. **Orchestrator focus preservation** — Before spawning, remembers orchestrator's workspace via `cmux identify`. After creating worker, switches back. The orchestrator never loses its place.

5. **Focus detection (third iteration)** — `isFocused()` now uses `cmux identify` to compare `caller.surface_ref === focused.surface_ref`. Three iterations: (1) 30s interaction window heuristic → (2) always-notify → (3) precise cmux focus. Notifications suppressed only when user is literally looking at the surface.

6. **Fleet tracker** — `Map<string, AgentInfo>` with fields: id, surfaceRef, workspaceRef, model, cwd, prompt (first 200 chars), status, spawnedAt. MAX_AGENTS=5 via `PI_CMUX_MAX_AGENTS` env.

7. **Session cleanup** — `session_shutdown` event kills all spawned agents (Ctrl-C + exit), clears fleet map, closes hive workspace. No orphaned processes.

**Extension size:** 1199 lines (up from ~775 post-attention-model). The 456-line growth is entirely fleet tools + fleet tracker + hive workspace management.

**What's NOT in this implementation:**
- No `ctx.ui.setWidget()` — fleet dashboard widget is Phase 2
- No pi-tasks integration — shared coordination is Phase 3
- No RPC workers — headless mode is Phase 4
- No supervisor loop — autonomous orchestration is Phase 5
- Fleet state is in-memory only — no persistence, no cross-session sharing

**AGENTS.md cross-reference:** pi-cmux now has its own AGENTS.md (commit `57c60c8`) pointing back to course-the-hive's research/ spec. The two-repo workflow is formally connected.
