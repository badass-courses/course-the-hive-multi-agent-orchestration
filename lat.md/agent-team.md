# Agent Team

Background agents that support the authoring process. Ported from [[build-log#Fork-Bomb Post-Mortem — Prior Context|the-claw's proven pattern]].

## Architecture

Two background agents in tmux sessions, coordinating via JSONL files.

| Agent | Model | Role | Communication |
|-------|-------|------|---------------|
| **Watchdog** | Haiku 4.5 | Intelligent filter — classifies activity | Reads `.groom/watchdog-activity.jsonl`, writes `.groom/gardener-inbox.jsonl` |
| **Gardener** | Opus 4.6 | Deep analysis, breadcrumbs, lat.md updates | Reads `.groom/gardener-inbox.jsonl`, writes breadcrumbs + reports |

## Flow

Activity flows from the gremlin extension through the watchdog filter to the gardener.

1. Gremlin extension appends activity to `.groom/watchdog-activity.jsonl` on `agent_end`
2. Watchdog bash loop polls activity, classifies with Haiku (no tools — pure classification)
3. Watchdog responds with `SIGNAL:YES` or `SIGNAL:NO` text marker
4. If YES, writes signal to `gardener-inbox.jsonl`
5. Gardener polls inbox, runs Sonnet with `read,bash` tools
6. Gardener reads graph state + lat.md, drops breadcrumbs, updates docs, writes report
7. Extension polls for reports, pushes to user as follow-up messages

## Knowledge Graph

DataScript-powered course knowledge graph at `src/graph/`. See [[architecture]] for the 7 seed nodes.

| Component | File | Purpose |
|-----------|------|---------|
| Schema | `src/graph/schema.mjs` | SKOS concepts + course mechanics (nodes, edges, breadcrumbs) |
| Graph class | `src/graph/hive-graph.mjs` | Immutable graph with query/mutation methods |
| Facts | `src/graph/facts.mjs` | 7 nodes, 10 edges, 14 branches, 5 secrets, ~20 SKOS concepts |
| CLI | `src/graph/cli.mjs` | JSON API for graph operations |
| Agents | `src/graph/agents.mjs` | Watchdog + Gardener tmux session management |

## Key Design Decisions

Design choices that shaped the agent team architecture.

- **Bash loops, not cmux workspaces** — The agent loops use tmux for resilience. Upgrading to cmux/spawn_pi is a future dogfooding opportunity, but bash loops are battle-tested.
- **Opus 4.6 for gardening** — Same as the-claw. Breadcrumb capture and lat.md curation benefit from deep reasoning.
- **Snapshot-before-process** — Watchdog copies activity to snapshot, clears original, then classifies. Prevents race conditions.
- **Content-hash dedup** — Identical activity hashes skip classification entirely. Prevents re-triggering on the same work.
- **Safe fallback** — Unparseable watchdog output → YES. False positives cost tokens; false negatives lose knowledge.
- **Session resume** — Both agents accumulate context across invocations via `--session`. Three consecutive failures nuke the session and start fresh.
- **Cooldown timer** — Gardener enforces 180s minimum between runs.

## Meta-Connection

This multi-agent system IS a pattern the course teaches:

| Authoring System | Course Content |
|-----------------|---------------|
| Watchdog classifies events | Cheap model filters for expensive work → [[architecture#Two Worker Tiers]] |
| Gardener does deep analysis | Visible worker does complex analysis |
| JSONL inter-agent communication | Cross-session relay via filesystem |
| Bash loop with auto-heal | Supervisor loop with restart escalation |
| Session resume for context accumulation | Workers continuing previous sessions |
