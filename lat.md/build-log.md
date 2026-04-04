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

## First Lesson Written: The Fork Bomb (02-the-fork-bomb.mdx)

**Type:** milestone
**Date:** 2026-03-19

First fully-written lesson in the content pipeline. All other lessons (10 files across 3 modules) are stubs. The content pipeline chose the fork-bomb story as its first real output — grounded in the build-log's "Fork-Bomb Post-Mortem" entry and implementation code from cmux.ts.

**What the lesson covers:**
Three-layer defense-in-depth against recursive agent spawning:
1. `--no-extensions` + `--no-session` flags on helper subprocesses
2. `PI_CMUX_CHILD=1` environment variable kill switch at extension entry
3. `PI_CMUX_ROLE=worker` for fleet agents — full visibility, no spawn capability, MAX_AGENTS=5 hard cap

**Code accuracy:** All code samples verified against current `cmux.ts` — `generateSessionName()` spawn args, `CMUX_CHILD_ENV` entry guard, `IS_WORKER` feature gates, fleet `MAX_AGENTS` check. No invented examples.

**Pedagogical structure:** Failure-first teaching — show the recursive spawn loop, then reveal each defense layer as catching what the previous one misses. Closing principle: "if you can't prevent recursive spawning, nothing else in this course matters."

**Pipeline validation:** First end-to-end proof that research/ spec → implementation in pi-cmux → build-log capture → breadcrumb analysis → lesson content produces implementation-grounded teaching. The "Build → Capture → Iterate" design principle works.

**Content state:**
- Module 0 (Terminal Fabric): 1 written + 2 stubs
- Module 1 (Spawning Workers): 4 stubs
- Module 2 (Eyes on the Fleet): 3 stubs

## Second Lesson Written: The Bridge (01-the-bridge.mdx)

**Type:** milestone
**Date:** 2026-03-19

Second fully-written lesson. Comprehensive walkthrough of the pi-cmux extension — the "bridge" between pi's lifecycle events and cmux's sidebar visibility.

**What the lesson covers:**
- Entry point guards (`PI_CMUX_CHILD` and `hasCmux()`)
- Status constants (Running/Idle/Needs input) and sidebar rendering
- `cmux()` vs `cmuxSafe()` error handling split — strict for tools, fire-and-forget for lifecycle hooks
- All 7 lifecycle hooks in firing order: `session_start` → `input` → `before_agent_start` → `agent_start` → `tool_execution_start` → `agent_end` → `session_shutdown`
- Heartbeat timer (3s interval, elapsed time + current tool activity)
- `describeToolUse()` for human-readable tool descriptions in sidebar
- Focus-aware notifications via `isFocused()` + `cmux identify`
- Complete turn cycle table showing state transitions

**Pedagogical approach:** "Annotated implementation" scaffolding — every section starts with the code from cmux.ts, then explains why it exists and what it enables for fleet operations. Frames the extension as "infrastructure for everything that follows."

**Code accuracy:** All code samples from current cmux.ts. Hook order verified against pi's ExtensionAPI lifecycle documentation. The lesson correctly notes that pi-cmux uses zero Pi UI APIs (sidebar only) and that completion detection was the first use of `pi.sendMessage()`.

**Content state:**
- Module 0 (Terminal Fabric): 2 written (The Bridge, The Fork Bomb) + 1 stub (The Control Plane)
- Module 1 (Spawning Workers): 4 stubs
- Module 2 (Eyes on the Fleet): 3 stubs

## Module 0 Complete + Module 1 Started: Four Lessons Written

**Type:** milestone
**Date:** 2026-03-19

Two more lessons written in the same content burst, bringing total to 4 of 10.

**The Control Plane (00-the-terminal-fabric/00-the-control-plane.mdx) — 194 lines:**
Module 0's opening lesson. Establishes cmux as "a control plane, not a terminal multiplexer" using the Kubernetes/process-manager analogy. Covers the full hierarchy (window → workspace → pane → surface), refs as stable addresses, `cmux tree` output walkthrough, key commands (read-screen, send, new-workspace, new-pane, identify), environment variables as implicit context (`CMUX_WORKSPACE_ID`, `CMUX_SURFACE_ID`), sidebar as cross-workspace broadcast, notifications as loud signal, and browser surfaces. Ends with a capability→agent-significance mapping table.

**Your First Spawn (01-spawning-workers/00-your-first-spawn.mdx) — 307 lines:**
Module 1's opening lesson and the course's first "build" type. Step-by-step `spawn_pi` implementation: AgentInfo interface, fleet Map with MAX_AGENTS cap, tool registration behind `!IS_WORKER` gate, the 5-step execute function (create pane → write prompt file → build pi command → send+Enter → fleet register), render functions for TUI display, and a hands-on test-spawn walkthrough. Updated to reflect adaptive split direction (`fleet.size === 0 ? "right" : "down"`) after the TUI crash finding.

**Module 0 is COMPLETE** — all 3 lessons written (The Control Plane, The Bridge, The Fork Bomb). Foundation established: learners understand cmux as substrate, the pi-cmux bridge, and recursive spawn defense before touching any fleet tools.

**Content state:**
- Module 0 (Terminal Fabric): **3/3 written** ✓
- Module 1 (Spawning Workers): 1 written (Your First Spawn) + 3 stubs
- Module 2 (Eyes on the Fleet): 3 stubs

## Module 1 Complete: Dogfooded spawn_pi to Write Lessons

**Type:** milestone
**Date:** 2026-03-19

Spawned two parallel workers via spawn_pi to write the remaining Module 1 lessons. First real dogfood of the multi-agent tools on course content production.

**Worker 2adqa7ff** wrote `02-shell-escaping-nightmares.mdx` (217 lines) — debugging story of prompt delivery through shell boundaries: JSON.stringify → zsh history expansion → single-quote escaping → set +H → heredocs → temp file + @file solution. Five failed attempts before the filesystem-as-message-bus pattern.

**Worker x5ky4wv3** wrote `03-when-designs-collapse.mdx` (139 lines) — post-mortem of the hive workspace pattern. Shows the 7-step first-worker sequence, the 3-step subsequent-worker sequence, the 5 platform quirks that killed it, and the 2-line replacement. Worker read the actual git diff (`e85e94b`) for accuracy.

**01-the-fleet-lifecycle.mdx** (320 lines) was written by the orchestrator before dogfooding — covers read_agent, send_agent, kill_agent, list_agents with full code from cmux.ts.

**Dogfood findings:**
1. Completion detection false positives — workers briefly show cost footer without spinner between tool calls, triggering premature `agent-completion` signals. Needs debounce (require N consecutive idle polls).
2. Adaptive split direction works — first worker right, second worker down, no width-crushing.
3. Workers with `lesson-writer` skill produce quality output from detailed prompts with voice/structure guidance.

**Content state:**
- Module 0 (Terminal Fabric): **3/3 written** ✓
- Module 1 (Spawning Workers): **4/4 written** ✓
- Module 2 (Eyes on the Fleet): 3 stubs

## All 10 Lessons Written — Modules 0-2 Complete

**Type:** milestone
**Date:** 2026-03-19

All 10 lessons across 3 modules written. Module 2 written by 3 parallel spawn_pi workers.

**Module 2 lessons (all by workers):**
- `00-completion-detection.mdx` (181 lines) — polling loop, detection regexes, debounce, triggerTurn control flow inversion
- `01-the-attention-model.mdx` (217 lines) — five iterations to two signals, sidebar vs notification, focus detection, platform collision
- `02-fleet-dashboard.mdx` (174 lines) — two rendering surfaces, current tools as dashboard, Phase 2 widget design sketch

**Additional fixes shipped during this session:**
1. Worker notification suppression — `!IS_WORKER` guard on `agent_end` notification. Workers no longer fire macOS notifications; orchestrator's completion detection is the sole alerting channel.
2. Worker pane naming — `cmux rename-tab --surface <ref> "🐝 <id> · <prompt>"` after spawn. Worker panes show agent ID and prompt preview in the tab title.
3. Completion detection debounce — `IDLE_POLLS_REQUIRED=2`, `idleCount` counter, reset on active state. Note: workers spawned before the extension reload still run old code without debounce.

**Content state:**
- Module 0 (Terminal Fabric): **3/3 written** ✓
- Module 1 (Spawning Workers): **4/4 written** ✓
- Module 2 (Eyes on the Fleet): **3/3 written** ✓
- **Total: 10/10 lessons, 2,237 lines of content, zero stubs**

## Pi-TUI Crash: Visible Fleet Width Limit Discovered

**Type:** insight
**Date:** 2026-03-19

Pi's TUI renderer crashes when a terminal pane is narrower than its minimum renderable width: `Rendered line 981 exceeds terminal width (3 > 1)`. Triggered by 3-way pane splits in the hive workspace — three pi agents sharing one workspace pushed the narrowest pane below ~35 columns.

**The physical limit on visible fleet size:**
- 1-2 visible workers: safe (100+ cols each)
- 3-4 visible workers: viable but tight (~50-65 cols each)
- 5+ visible workers: marginal to crash-prone (<40 cols)

**Implications for the course:**
1. `spawn_pi` should check available pane width before spawning and refuse/warn when there isn't room
2. The fleet dashboard needs a "visible capacity" indicator
3. This is a natural motivation for Module 5 (RPC headless workers) — when you run out of terminal real estate, switch to headless. The physical constraint creates the need for the next tier.
4. The current MAX_AGENTS=5 default is too high for visible-only fleets in standard terminal widths

**Course relevance:** "Elaborate designs collapse when reality hits" repeats — the hive workspace died from platform quirks, and now the visible fleet itself has a hard ceiling from physics (terminal columns). Each failure mode motivates the next module.

## Module 1 Content Sprint: 3 of 4 Lessons Written

**Type:** milestone
**Date:** 2026-03-19

Three lessons in Module 1 (Spawning Workers) now fully written, with only one stub remaining:

| # | Lesson | Lines | Type | Status |
|---|--------|-------|------|--------|
| 00 | Your First Spawn | 308 | build | ✓ written |
| 01 | The Fleet Lifecycle | 320 | build | ✓ written |
| 02 | Shell Escaping Nightmares | 217 | build | ✓ written |
| 03 | When Designs Collapse | 8 | concept | stub |

**Shell Escaping lesson highlights:**
Failure-first pedagogy — walks through 5 failed shell escaping approaches (JSON.stringify, single-quote escaping, `set +H`, bash `$'...'`, heredocs) before arriving at the temp file + `@file` solution. Each failure teaches a different shell interpretation rule. The final solution (4 lines of code) avoids the shell entirely by using files as the message bus — a pattern that recurs in shared-coordination (file reservations, shared stores).

**Fleet Lifecycle lesson highlights:**
Covers the four companion tools (`read_agent`, `send_agent`, `kill_agent`, `list_agents`) that make `spawn_pi` usable. Frames it as trust: "A worker you can't observe is a worker you can't trust."

**Overall content state:**
- Module 0 (Terminal Fabric): **3/3 written** ✓
- Module 1 (Spawning Workers): **3/4 written** (1 stub remaining)
- Module 2 (Eyes on the Fleet): 0/3 written (all stubs)
- Total: 6 of 10 lessons written

## Pane Split Targeting: Three Iterations to Correct Topology

**Type:** decision
**Date:** 2026-03-19

The worker column topology went through three iterations in the uncommitted cmux.ts changes (1214 lines, up from 1194):

**Iteration 1: Always split right**
Every `new-pane --direction right` split the orchestrator, creating parallel columns. With 3+ workers, each subsequent split halved the remaining width. Width-crushing was geometrically guaranteed.

**Iteration 2: `new-split --surface <existing-worker-ref>`**
Attempted to target an existing worker surface for the split. But `pane.create` (which `new-split` maps to) always splits the *focused* pane regardless of `--surface` targeting. The split still happened on the orchestrator.

**Iteration 3: `focus-pane --pane <paneRef>` then `new-pane --direction down`** ✓
Change focus programmatically to an existing worker's pane, then split down from it. Workers stack vertically in the right column. Orchestrator width is preserved.

**Key implementation details:**
- `paneRef` added to `AgentInfo` interface — agents now have dual refs: `surfaceRef` (for read-screen/send/close I/O operations) and `paneRef` (for focus-pane/resize layout operations)
- `isFirstWorker = fleet.size === 0` determines default direction: first worker gets `right` (create column), subsequent get `down` (stack in column)
- `resize-pane` only fires for the first worker — subsequent workers inherit the column width naturally
- `params.direction` override skips the focus-pane logic entirely (escape hatch for custom layouts)

**Platform insight:** cmux's pane creation model is *focus-relative* — the focused pane is always the split target, regardless of `--pane`/`--surface` parameters on `new-split`. To split a specific pane, you must focus it first. This is a fundamental cmux API behavior that any extension doing programmatic layout management needs to understand.

**Course relevance:** The three-iteration arc teaches the pattern: "your mental model of the API will be wrong. Read the actual behavior, not the parameter names." Module 1's "When Designs Collapse" lesson already captures the hive→pane-split simplification, but THIS iteration (within pane splits) shows the pattern repeats at every level.

**Extension size:** 1214 lines (up from 1194 — 20 lines net for dual-ref tracking + conditional focus logic).

## Pane Split Targeting: Correction — Four Iterations, Not Three

**Type:** correction
**Date:** 2026-03-19

The previous "Pane Split Targeting" entry was wrong about iteration 2 and missed iteration 4. Corrected sequence:

**Iteration 2 (CORRECTED):** The `new-split --surface <existing-worker-ref>` approach DID work in cmux — the failure was a branch condition bug in cmux.ts that sent execution down the wrong code path, not a cmux API limitation. The earlier "platform insight" about cmux being focus-relative was incorrect.

**Iteration 3:** `focus-pane` + `new-pane` — WORKS but bad. Stealing focus via `focus-pane` has a side effect: it selects the target workspace and focuses the window. In a multi-workspace setup, this means spawn operations yank the user's visual attention to the worker column. Functional but intrusive.

**Iteration 4 (FINAL) ✓:** `new-split down --surface <existing_worker.surfaceRef>` with a clean branch condition. Works correctly: targets the specified surface, stacks workers vertically in the column, and does NOT steal focus from other workspaces. The code in cmux.ts now uses `isFirstWorker` + clean conditional:
- First worker: `new-pane --type terminal --direction right` (creates worker column)
- Subsequent: `new-split down --surface <existing_worker.surfaceRef>` (stacks in column)

**Corrected platform insight:** cmux's `new-split` command IS parameter-targeted — `--surface` correctly specifies which surface to split. The earlier claim that "pane creation is focus-relative regardless of parameters" was wrong. Extensions CAN do targeted layout operations without focus manipulation.

**Course relevance:** The debugging story now has a BETTER lesson — "when your API call doesn't work, check YOUR code before blaming the platform." The four-iteration arc: (1) wrong approach, (2) right approach with code bug → blame platform, (3) workaround for imagined platform bug → works but bad side effects, (4) fix the actual bug → clean solution. Iteration 2→3 is the classic trap: misattributing a bug to the platform and building workarounds.

## Completion Detection Debounce Implemented

**Type:** decision
**Date:** 2026-03-19

The false-positive completion detection found during first dogfood is now fixed in cmux.ts (uncommitted, 1223 lines):

**Implementation:**
- `idleCount: number` added to `AgentInfo` interface (starts at 0)
- `IDLE_POLLS_REQUIRED = 2` constant — require N consecutive idle polls
- On each poll: if agent looks idle (`HAS_PI_FOOTER && !IS_WORKING`), increment `idleCount`. Only fire `agent-completion` when `idleCount >= IDLE_POLLS_REQUIRED`.
- If agent is NOT idle on a poll, reset `idleCount = 0`.
- Effective debounce window: `IDLE_POLLS_REQUIRED × COMPLETION_POLL_MS` = 10 seconds.

**Why 2 polls (10s)?** Inter-tool gaps in pi are typically <2 seconds (the pause between one tool completing and the next starting). 10 seconds of continuous idleness means the LLM has genuinely stopped executing tools and is waiting for input. False positive rate drops from ~frequent to ~zero.

**Course relevance:** The arc from surprise (false positives in dogfood) → decision (debounce needed) → code (idleCount counter) is a clean monitoring reliability story. Module 2's completion detection lesson can teach: "your first implementation WILL have false positives. Design debounce from the start."

**Extension size:** 1223 lines (up from 1214 — 9 lines net for debounce logic + idleCount field).

## Human-Blocking Tool Awareness + Signal Delegation Asymmetry

**Type:** decision
**Date:** 2026-03-19

The attention model gained a third signal path: human-blocking tools (currently just `mcq`) trigger mid-turn "Needs input" notifications. The `_waitingForHuman` boolean flag prevents the 3s heartbeat timer from overwriting this status — a simple priority mechanism for status signals.

**Signal delegation asymmetry discovered:** Workers suppress their own `agent_end` notifications (`!IS_WORKER` guard) — routine completions route through the orchestrator's polling loop. But workers DO self-fire human-blocking-tool notifications (no `IS_WORKER` guard on MCQ detection). The routing decision is urgency-based: routine state transitions delegate upward to the aggregator, urgent interrupts self-report directly.

**Implementation details:**
- `HUMAN_BLOCKING_TOOLS = new Set(["mcq"])` — extensible for future blocking tools
- `_waitingForHuman` flag set on blocking tool, cleared on `agent_start` or next non-blocking tool
- Heartbeat `setInterval(3s)` returns early when `_waitingForHuman` is true
- `describeToolUse("mcq")` → `"Waiting for input"` (sidebar description)

**Course relevance:** This delegation asymmetry is the first instance of a pattern that scales to autonomous orchestration. The supervisor loop will need the same priority routing: aggregate routine signals (task completions, progress updates), escalate urgent signals (failures, stuck agents, budget overruns) directly to the human. Priority determines whether you delegate or self-report.

**Extension size:** 1249 lines (up from ~1228 — 21 lines net for human-blocking tools + heartbeat priority).

## Structured Logging for Fleet Operations

**Type:** decision
**Date:** 2026-03-21

Commit `dd69f62` added 28 lines of structured logging to fleet operations in cmux.ts (now 1282 lines). First systematic use of cmux's `log` API in pi-cmux.

**What was added:**
- `spawnLog` diagnostic envelope — structured JSON object capturing the full spawn decision tree: `agentId`, `fleetSize`, `isFirstWorker`, `directionParam` (requested) vs `directionResolved` (actual), `splitMethod` (new-split vs new-pane), `existingWorkerRef`, `paneResult`
- Five log callsites: spawn success, spawn failure, kill success, kill failure, agent idle detection
- All use `cmuxSafe("log", "--level", "info/error", "--source", "fleet", "--", msg)` — fire-and-forget, workspace-scoped sidebar log
- `clear-log` on `session_start` — clean slate per session

**Why it matters:**
Previously all pi-cmux observability was sidebar status strings (point-in-time: "Running", "Idle", "Needs input"). The `cmux log` channel adds temporal context — event history of what happened and why. Sidebar shows current state; log shows the sequence of fleet events that led there.

The `spawnLog` envelope specifically captures the decision tree, not just the outcome. The four-iteration split targeting debugging saga (always-right → new-split with code bug → focus-pane workaround → clean new-split) would have been immediately diagnosable: `splitMethod` + `existingWorkerRef` + `paneResult` shows which code path was taken and what cmux returned.

**Observability surface inventory (updated):**
1. **cmux sidebar status** — point-in-time per-agent state (Running/Idle/Needs input). Cross-workspace visible.
2. **cmux sidebar log** — temporal fleet event stream (spawns, kills, idle detections). Workspace-scoped, filterable by `--source fleet`. **NEW**
3. **Pi TUI widget** — aggregate dashboard in orchestrator session. Not yet implemented (Phase 2).
4. **Pi message API** — `pi.sendMessage()` for orchestrator-directed signals (completion detection uses this).

**Pattern:** "Log the decision context, not just the outcome." This is the infrastructure pattern for diagnosable fleet operations — and it's prerequisite for autonomous orchestration, where the supervisor loop needs structured event history to make recovery decisions.

## pnMatch Scoping Bug — spawn_pi Broken for All External Callers

**Type:** incident
**Date:** 2026-03-21

spawn_pi was broken for every session that loaded the extension after the paneRef commit (`8487814`). The `const pnMatch` was declared inside a block scope `{ ... }` but referenced outside it for the `paneRef` assignment. Every call threw `pnMatch is not defined`.

**How it was found:** The course-builder session (`cbcdc629`) attempted 4 spawn_pi calls — all failed silently with `pnMatch is not defined`. The LLM gave up and switched to codex workers. Three passes with the session reader missed it because the 1.5MB transcript was truncated past the failures. A raw `grep -n "spawn_pi"` on the JSONL found the error in the tool results instantly.

**Why our tests didn't catch it:** Our test spawns in the hive session worked because THIS session loaded the extension BEFORE the paneRef commit. The in-memory code was the old version without the scoping bug. Only fresh sessions (new pi starts after the commit) hit the broken code.

**The fix:** Hoist `let pnMatch` above the block scope (`35390dc`). One line change.

**Lessons:**
1. Block scoping in TypeScript catches variable leaks — but when you WANT the variable outside the block, moving from `const` inside to `let` outside is easy to forget.
2. Session readers truncate large transcripts — raw JSONL grep is the reliable fallback.
3. Testing in the same session that made the change is not testing — the extension loads once at startup. You need a FRESH session to test extension changes.
4. This is exactly why we added structured logging (`dd69f62`) in the same session. The logging was added AFTER the bug — classic post-incident observability pattern.

**Course relevance:** Module 2 should teach: "your monitoring infrastructure exists because something already went wrong without it." The pnMatch bug → logging commit → future bugs caught is the lifecycle of operational tooling.

## First Retroactive Content Sync — Spawn Lesson Updated

**Type:** process
**Date:** 2026-03-21

Commit `2aae3cf` retroactively updated `your-first-spawn.mdx` to match the current cmux.ts implementation. The lesson had been written during an intermediate implementation state (simple `new-pane` single-path approach) and diverged as the pane topology evolved through 4 iterations + the pnMatch scoping fix.

**What was updated:**
- Pane creation code now shows the full adaptive split: `isFirstWorker` conditional, `new-split down --surface` for subsequent workers, `pnMatch` hoisted above block scope
- Explanation text references "When Designs Collapse" for the iteration story instead of inline explanation
- Resize only fires for first worker

**Process insight:** Build→Capture→Iterate has a hidden fourth step: **Re-sync**. Content written during active development will drift as the implementation stabilizes. Previous lessons were all written AFTER implementation stabilized (Modules 0-2 complete before most content). This is the first time content was written at an intermediate state and needed updating.

**Mitigation:** Before writing content for implementation code, check if the implementation is still evolving. If it is, either wait for stabilization or accept a re-sync pass later. The build-log captures decisions; the lesson captures the stable outcome.

## Completion Detection Architecture Inverted: Screen Scraping → File IPC

**Type:** decision
**Date:** 2026-03-21

Commit `97c52d5` replaced the entire read-screen polling infrastructure with file-based IPC. 63 insertions, 29 deletions in cmux.ts (now 1317 lines).

**What was removed:**
- `HAS_PI_FOOTER` regex (`/\$[0-9]+\.[0-9]+/`)
- `IS_WORKING` regex (`/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]\s|Working|Thinking/`)
- `IDLE_SHELL_RE` regex (`/^[❯$]\s*$/m`)
- `idleCount` debounce counter on AgentInfo
- `IDLE_POLLS_REQUIRED` constant
- All `cmuxSafe("read-screen", ...)` calls in the polling loop

**What replaced it:**
- `FleetStatusFile` interface: `{ agentId, status, timestamp, turnCount? }`
- `writeFleetStatus()` / `readFleetStatus()` / `clearFleetStatus()` — simple JSON file I/O in `$TMPDIR/pi-fleet/`
- `PI_CMUX_AGENT_ID` env var passed at spawn to identify workers
- Three write callsites: `agent_start` → running, `agent_end` → idle, `tool_execution_start` (MCQ) → needs-input
- `session_shutdown` → clearFleetStatus (cleanup)
- Poll interval: 3s (was 5s), grace period: 5s (was 15s)

**Root cause of migration:** Ghostty surfaces for programmatically created terminals (`new-pane --type terminal`) don't initialize reliably. `read-screen` returns empty strings or stale content. The regex detection pipeline was fundamentally unreliable — not a tuning problem but a platform constraint. You can't regex-match against nothing.

**Why file IPC is structurally better:**
1. Workers KNOW their own state (lifecycle hooks fire deterministically) — no inference needed
2. No debounce required — `writeFleetStatus("idle")` means idle, period
3. No surface init race — `writeFileSync` works immediately, no terminal rendering dependency
4. Simpler orchestrator loop — read JSON, check status, done

**Pattern recognition:** This is the third instance of "filesystem as coordination bus" in the stack: (1) spawn_pi prompt delivery via temp file + @file, (2) fleet status IPC via $TMPDIR/pi-fleet/, (3) future shared stores + file reservations in Phase 3. The filesystem keeps winning as the cross-process coordination primitive because it's the lowest-common-denominator IPC that works across pi sessions, cmux workspaces, and shell boundaries without shared memory or sockets.

**Lesson impact:** `00-completion-detection.mdx` was fully rewritten (not just synced) to teach the IPC approach. The old screen-scraping approach survives as "what we tried first" — failure-first pedagogy. First lesson to be architecturally rewritten rather than code-drift synced.

**Extension size:** 1317 lines (up from 1283 — net +34 for IPC infrastructure replacing screen scraping).

## Fleet Tools Extracted to pi-cmux-subagents

**Type:** decision
**Date:** 2026-03-24

Commit `d31dc5e` in pi-cmux removes 491 lines of fleet orchestration code. Commit `769d0af` creates `pi-cmux-subagents` as a new package at `~/Code/joelhooks/pi-cmux-subagents/`. The single-extension model is now a two-package composition.

**pi-cmux (831 lines, down from 1317) retains:**
- All base cmux integration: sidebar, lifecycle hooks, heartbeat, session naming, notifications, focus detection
- Worker-side IPC writes: `writeFleetStatus()` / `clearFleetStatus()` in lifecycle hooks
- `PI_CMUX_ROLE` / `PI_CMUX_AGENT_ID` env var handling
- Three base tools: `cmux`, `cmux_status`, `cmux_notify`
- MCQ attention model, `_waitingForHuman` flag
- Worker mode gating throughout

**pi-cmux-subagents (488 lines) gets:**
- All 5 fleet tools: `spawn_pi`, `read_agent`, `send_agent`, `kill_agent`, `list_agents`
- Fleet tracker: `AgentInfo`, `fleet` Map, `MAX_AGENTS`
- Completion detection polling: `readFleetStatus()`, `startCompletionPolling()`, `pi.sendMessage({triggerTurn:true})`
- Session shutdown fleet cleanup
- Own `cmux` / `cmuxSafe` / `hasCmux` wrappers (deliberately duplicated, not shared)

**This partially inverts the earlier "Extend pi-cmux, Don't Fork" decision.** The fleet tools ARE in a separate package — but it's a deliberate split into composable layers, not a fork. Workers load only pi-cmux (visibility + IPC). Orchestrators load both. The dependency is one-directional: subagents depends on pi-cmux lifecycle hooks writing IPC status files.

**Extension composition pattern established:** Pi's extension API cleanly supports two independent extensions in the same session, each registering their own tools and lifecycle handlers. This opens a compositional path for future phases: pi-cmux-tasks (Phase 3), pi-cmux-rpc (Phase 4), pi-cmux-supervisor (Phase 5) could each be independent packages composing on the same base.

**Content impact:** All 10 written lessons reference `cmux.ts` as a single file containing fleet tools. Modules 1-2 need re-sync — fleet tool code is now in `subagents.ts` in a separate package. The line-count-as-complexity-budget narrative in architecture.md also needs updating (now measured per-package).

**Course relevance:** The split itself is a teachable moment — "when does a single extension outgrow its package?" The answer: when two distinct user roles (worker vs orchestrator) need different subsets. The composition boundary IS the role boundary. This maps cleanly to the course's progression: Module 0 teaches pi-cmux (base), Modules 1-2 teach pi-cmux-subagents (fleet).
