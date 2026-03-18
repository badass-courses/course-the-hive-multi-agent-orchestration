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
