# Related repos

| Repo | Path | Purpose |
|------|------|---------|
| **gremlin** | `../gremlin/` | Monorepo — wizardshit.ai app, gremlin CLI, SDK packages |
| **gremlin-course-authoring** | `../gremlin-course-authoring/` | Shared course authoring infra — gremlin extension, authoring skills |
| **create-gremlin-course** | `../create-gremlin-course/` | Template repo for `gremlin course init` scaffolding |
| **course-the-claw-minions-of-toil** | `../course-the-claw-minions-of-toil/` | Sibling course — agent architecture via game design (shared design principles) |
| **pi-cmux** | `~/Code/joelhooks/pi-cmux/` | **Implementation target** — the cmux extension we're building into |
| **swarm-tools** | `~/Code/joelhooks/swarm-tools/` | Prior art — multi-agent coordination with event sourcing, hive/cell task tracking, file reservations, learning system |
| **joelclaw** | `~/Code/joelhooks/joelclaw/` | Prior art — personal AI infrastructure monorepo, hexagonal arch, system-bus, gateway, sandboxed execution, Restate workflows |
| **atproto-agent-network** | `~/Code/joelhooks/atproto-agent-network/` | Prior art — decentralized agent communication on Cloudflare, Pi-powered autonomous agents, alarm-driven loops |

# Two-repo workflow

This course project and `pi-cmux` are tightly coupled:

```
course-the-hive (this repo)              pi-cmux (implementation target)
  research/        → spec                  cmux.ts        → the extension
  explorations/    → prototypes            AGENTS.md      → points here
  lat.md/          → design decisions      skills/        → consumer docs
  content/         → lessons               package.json   → the package
```

**Flow:** Explore here → prototype in `explorations/` → prove the pattern → merge into `pi-cmux/cmux.ts` → document in `lat.md/build-log.md` → mine the build for lessons in `content/`.

Both repos have AGENTS.md files that cross-reference each other. If you're working in pi-cmux, read `~/Code/badass-courses/course-the-hive-multi-agent-orchestration/research/00-OVERVIEW.md` for the full vision. If you're working here, read `~/Code/joelhooks/pi-cmux/AGENTS.md` for the implementation state.

# Content pipeline

This course delivers through the **gremlin structured tutorial loader** in the gremlin monorepo. See the-claw's AGENTS.md for the full pipeline docs — same pattern applies here.

## Where the loader finds this repo

Resolution order (first match wins):
1. `THE_HIVE_MULTI_AGENT_ORCHESTRATION_REPO_PATH` env var
2. Sibling paths: `../course-the-hive-multi-agent-orchestration/`
3. Vendored: `apps/wizardshit-ai/external-content/course-the-hive-multi-agent-orchestration/`

# Prior art context

These repos represent Joel's accumulated experience with multi-agent coordination. Read them before designing any orchestration pattern.

## swarm-tools — Event-Sourced Multi-Agent Coordination

The closest prior art to The Hive. Key patterns already proven:

- **Hive/Cell task tracking** — git-backed `.hive/` directory, cells as work items
- **File reservations** — `swarmmail_reserve()` for exclusive file locks, prevents worker conflicts
- **Coordinator → Worker spawning** — decompose task, spawn parallel workers with reservations
- **Event sourcing** — all coordination is append-only events in libSQL
- **Insight learning loop** — strategies mature (candidate → established → proven), confidence decays over 90 days
- **Checkpoint/recovery** — auto-saves at 25/50/75%, survives context death
- **Swarm dashboard** — live terminal UI showing workers, file locks, messages, progress
- **Evaluation pipeline** — Evalite-based quality measurement with progressive gates

**What The Hive borrows:** File reservations, coordinator/worker pattern, event-driven coordination, checkpoint recovery. The Hive replaces OpenCode/Claude Code with cmux workspaces as the visible surface.

## joelclaw — Operational Agent Infrastructure

The mature production system. Key patterns:

- **Hexagonal architecture** — `@joelclaw/*` packages behind interfaces, DI, composition roots
- **System-bus** — 110+ Inngest durable functions, event-driven backbone
- **Gateway** — multi-channel routing (Telegram, Slack, Discord, iMessage), always-on pi session
- **Sandboxed execution** — `@joelclaw/agent-execution` contract, local sandbox + k8s Job backends
- **Workload runtime** — Restate DAG orchestrator, Redis queue admission, deterministic drainer
- **Pi extensions** — session lifecycle, langfuse cost tracking, async job monitor
- **OTEL observability** — every pipeline step emits structured telemetry
- **CLI-first operations** — `joelclaw` CLI with HATEOAS JSON, agent-first design

**What The Hive borrows:** Observable-by-default philosophy, sandboxed execution contracts, CLI-first design, extension patterns, session lifecycle management.

## atproto-agent-network — Autonomous Agent Communication

Decentralized agents on Cloudflare using AT Protocol patterns:

- **Pi-powered agent loops** — Pi `complete()` + session trees in Durable Object storage
- **Alarm-driven observe→think→act→reflect cycle** — each agent controls its own wake schedule
- **Agent personality/goals** — per-agent config with specialty, model selection, goal stacks
- **Encrypted memory** — envelope encryption, semantic search on embeddings
- **Federation** — cross-network peering, trust levels, typed message relay
- **Dashboard** — real-time SPA showing agent status, message flow, network health

**What The Hive borrows:** The agent loop concept (observe→think→act), fleet dashboard patterns, cross-agent communication, autonomous coordination with human oversight.

# Cross-reference with the-claw

The Hive shares essential questions and design principles with the-claw. Key overlaps:

| Concept | The Claw | The Hive |
|---------|----------|----------|
| Essential Q: What IS an agent system? | Loops, tools, state, living environments | Orchestrators, workers, coordination |
| Essential Q: Why do systems fail? | Unobserved state, resource exhaustion | Shared state, visibility, cost management |
| Essential Q: How do you operate? | Policy over commands, monitoring | Task DAGs, spawn→monitor→steer→recover |
| Game metaphor | Dungeon, Zots, Grue | Hive, workers, fleet, swarm |
| Scaffolding | Hatchling→Operator, fading support | Layer-by-layer (cmux→pi→tasks→orchestrator) |
| Cost safety | The $400 Rule | Max concurrent agents, token budgets, boomerang |
| Living system | Services as bash scripts, tick loop | Agents as cmux workspaces, polling loop |
| Progression | 4 levels, model escalation | Visible→headless, simple→complex coordination |

The Hive picks up where the-claw's "social-delegation" and "operator paradigm" nodes leave off. Single-agent operation → multi-agent orchestration.

# Project skills

Project-relevant skills symlinked in `.pi/skills/`:

- `course-building` — build-capture-iterate authoring workflow
- `course-architect` — course architecture and structure
- `course-outliner` — lesson outlining and sequencing
- `lesson-writer` — writing individual lessons
- `lesson-evaluator` — evaluating lesson quality
- `pdf-brain` — Joel's 600+ book knowledge base API
- `cli-design` — agent-first CLI design patterns
- `skill-creator` — creating and maintaining agent skills

# ⚠️ THE $400 RULE — LLM Loop Cost Safety (NON-NEGOTIABLE)

Inherited from the-claw. Every LLM-calling loop MUST have a termination condition.

Required guards for any exploration or agent loop:
- `MAX_TICKS` — hard turn cap
- `MAX_RUNTIME_MINUTES` — wall-clock backstop
- Token budget tracking with auto-stop
- Win/loss condition — define "done" before starting
- Max concurrent agents limit (default 5) for orchestration explorations

# Post-task checklist (REQUIRED — do not skip)

After EVERY task, before responding to the user:

- [ ] Log decisions/insights/gotchas via `course_log` tool
- [ ] Update `lat.md/` if the shape of the system changed
- [ ] Run `lat check` — all wiki links and code refs must pass
- [ ] Review skills used — if missing/incomplete/wrong, fix NOW
