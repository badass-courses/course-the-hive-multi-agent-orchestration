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

## Phase 1 Live: spawn_pi Working End-to-End

**Type:** milestone
**Date:** 2026-03-18

spawn_pi, read_agent, send_agent, kill_agent, list_agents all working. First real multi-agent work: orchestrator fixed source-material.md + architecture.md while a spawned worker fixed course-design.md in parallel. All 25 lat check errors resolved.

**Cmux gotchas discovered:**
1. `new-workspace` surfaces aren't writable terminals (need `new-pane --type terminal`)
2. `--workspace` flag unreliable for CLI-created workspaces (must `select-workspace` first)
3. Model needs explicit provider prefix (`anthropic/claude-opus-4-6`)
4. `rename-workspace` with invalid ref silently renames wrong workspace
5. `--print` mode shows no streaming — switched to interactive mode for visible workers

**Gardener's key insight:** Completion detection is the Phase 1→2 bridge. Workers complete silently. The orchestrator needs a `setInterval` polling loop that reads worker surfaces, detects idle state, and fires `pi.sendMessage()` — infrastructure that runs alongside the LLM, not a tool the LLM calls.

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

## Phase 1 Implemented: Fleet Tools in cmux.ts

**Type:** decision
**Date:** 2026-03-18

456 new lines added to cmux.ts (committed as `eed79e2`). Phase 1 of the incremental plan is implemented:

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

## spawn_pi Reliability Hardening (Uncommitted)

**Type:** decision
**Date:** 2026-03-18

Three targeted fixes to spawn_pi after live usage revealed spec assumptions that didn't survive contact with reality:

**1. Prompt via temp file (shell escaping fix)**

The spec (02-SPAWN-PI.md) assumed `JSON.stringify(prompt)` as a trailing arg. Complex prompts with quotes, newlines, markdown code fences broke shell escaping when sent through `cmux send`. Fix: write prompt to `.pi-worker-<agentId>.md`, pass via Pi's `@file` syntax, clean up with `; rm -f`. Added `writeFileSync` import.

**2. Interactive mode replacing --print**

The spec assumed `--print` (non-interactive) mode. Reality: `--print` shows no streaming output, making workers invisible — you can't observe what they're doing via `read-screen`. Fix: removed `--print`, workers run as full interactive pi sessions with TUI. This means workers are real visible agents you can switch to and watch.

**3. Pane resizing for hive layout**

Workers spawned in the hive workspace were using default sizing (50/50 split). Fix: after `new-pane --type terminal`, extract `pane:N` ref and call `resize-pane --pane <ref> -L --amount 40` to shrink to ~1/3 width. Applied to both first-worker (new hive) and subsequent-worker (split into existing hive) paths.

**4. Single chained command**

Instead of separate `cd <dir>` and `pi ...` sends (two `cmux send` + two `send-key Enter`), now sends one chained command: `cd <dir> && PI_CMUX_ROLE=worker pi ... @<file>; rm -f <file>`. Reduces race conditions from sequential sends.

**cmux source investigation:** Discovering `resize-pane` required reading the cmux Swift source (CLI/cmux.swift). cmux has two code paths for resize: tmux-compatible (-t, -x, -y) and native (--pane, --amount, -L/-R/-U/-D). The native path is correct for programmatic extension use.

**Extension size:** 1199 lines (no net change — restructured, not expanded).

## Completion Detection Polling — Phase 1→2 Bridge Crossed

**Type:** milestone
**Date:** 2026-03-18

The completion detection gap identified as a secret-candidate breadcrumb is now LIVE code (`6f9387e`). 50 lines in cmux.ts that fundamentally change orchestrator control flow:

**Implementation:**
- `setInterval` every 5s polls each worker's surface via `cmuxSafe("read-screen", "--surface", ref, "--lines", "5")`
- Regex `/(?:^❯|\$\s*$)/m` detects shell prompt = pi exited = agent idle
- 15s `SPAWN_GRACE_MS` after spawn before checking (let pi boot)
- On detection: sets `agent.status = "idle"`, fires `pi.sendMessage({customType:"agent-completion", triggerTurn:true})`
- `triggerTurn: true` — the extension wakes the LLM, not vice versa
- Self-stops via `clearInterval` when fleet is empty

**Why this matters:**
This is pi-cmux's FIRST use of Pi's message API (`pi.sendMessage`). Previously the extension used zero Pi UI APIs — all rendering went through cmux CLI sidebar calls. The completion polling crosses the two-rendering-surface boundary identified earlier: cmux sidebar for per-workspace status (existing), Pi message API for orchestrator-directed signals (new).

The `triggerTurn` pattern inverts the typical LLM→tool control flow. Instead of the LLM calling `list_agents` to poll, the infrastructure detects completion and WAKES the LLM. This is the foundation of autonomous orchestration — the extension becomes an event loop that drives LLM decisions.

**Course relevance:** "Tools the LLM calls" vs "infrastructure that calls the LLM" is a key conceptual boundary. Most agent tutorials only teach the first. The polling loop teaches the second.

## Hive Workspace Eliminated — Simplify by Subtraction

**Type:** decision
**Date:** 2026-03-18

The `🐝 hive` workspace pattern was removed entirely (`e85e94b`). 88 net lines deleted.

**What was removed:**
- `_hiveWorkspaceRef` / `_hiveWorkspaceSurfaceCount` state tracking
- First-worker path: `new-workspace` → `rename-workspace` → `select-workspace` → `list-pane-surfaces` → `new-pane` → `resize-pane` → `close-surface` (7 sequential cmux CLI calls)
- Subsequent-worker path: `select-workspace` → `new-pane` → `resize-pane` with alternating right/down splits
- Orchestrator workspace save/restore via `cmux identify` before spawn
- Hive workspace close on `kill_agent` and `session_shutdown`

**What replaced it:**
- `new-pane --type terminal --direction right` + `resize-pane -L --amount 40`
- Workers split into the current workspace. No workspace switching.
- 2 cmux CLI calls instead of 7+.

**Why the hive failed:**
The hive workspace was designed to gather all workers in one place the human could switch to. In practice, it created complexity without proportional value:
1. `new-workspace` creates non-writable default surfaces (platform quirk)
2. `--workspace` flag unreliable for CLI-created workspaces (must `select-workspace` first)
3. Orchestrator focus save/restore added a fragile dance with `cmux identify`
4. Workers in a separate workspace were LESS visible, not more — you had to switch to see them

Same-workspace splits are simpler AND more visible. The worker appears right next to the orchestrator.

**Course relevance:** This is a pattern the course should teach explicitly — "elaborate designs collapse when reality hits." The hive workspace was extensively documented (architecture.md, build-log.md, 5+ breadcrumbs) and removed in one commit. The simplification itself is the lesson.

**Extension size:** 1194 lines (down from 1199, despite adding 50-line completion polling — the workspace removal was bigger).

## Completion Detection: Shell Prompt → Pi TUI State

**Type:** decision
**Date:** 2026-03-18

The completion polling loop was broken for interactive workers (`cab575e`). The original regex (`/(?:^❯|\$\s*$)/m`) looked for shell prompts, but workers run as interactive Pi sessions — they never exit to shell. Pi stays at its input prompt with a cost footer visible.

**New two-condition detection:**
1. **Pi footer visible** (`/\$[0-9]+\.[0-9]+/`) WITHOUT spinner chars (`/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]\s|Working|Thinking/`) = agent finished, Pi at input prompt
2. **Shell prompt** (`/^[❯$]\s*$/m`) = Pi exited back to shell (fallback)

**Why this matters:** You can't detect agent state without understanding the agent's rendering layer. "Is the agent done?" depends on whether it's a TUI (read the footer), a CLI (read the prompt), or headless (read stdout). This is the first instance of a recurring pattern: **state detection requires rendering-layer awareness.** At fleet scale with mixed visible/headless workers, the detection strategy must vary per worker type.

**Course relevance:** Module 3 (fleet dashboard) needs to teach this — adaptive state detection per worker mode, not one regex fits all.

## kill_agent: Always Close Surface

**Type:** decision
**Date:** 2026-03-18

After hive workspace elimination, kill_agent simplified (`4b78944`): now always Ctrl-C → exit → close-surface. The `close_workspace` parameter was removed — it was residue from the hive pattern where workers lived in a separate workspace that might need closing.

With all workers as pane splits in the current workspace, you always want to clean up the surface. No parameter needed. This is the second-order effect of the hive elimination: architectural simplification propagates to API simplification.
