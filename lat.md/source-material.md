# Source Material

The design spec for the orchestration rig. 8 files from a single gist, synthesizing patterns from 7+ existing repos.

## The Gist

**Source**: https://gist.github.com/joelhooks/11aea283acfd5a7f50e596bc63bbdd28

All files live in `research/00-OVERVIEW.md` through `research/07-PATTERNS-STOLEN.md`.

| File | What It Covers |
|------|---------------|
| [[00-OVERVIEW|research/00-OVERVIEW.md]] | Vision — orchestrator spawns visible worker agents in cmux workspaces |
| [[01-ARCHITECTURE|research/01-ARCHITECTURE.md]] | 5-layer stack: cmux → pi → cmux extension → pi-tasks → orchestrator |
| [[02-SPAWN-PI|research/02-SPAWN-PI.md]] | `spawn_pi` / `read_agent` / `send_agent` / `kill_agent` tools |
| [[03-FLEET-DASHBOARD|research/03-FLEET-DASHBOARD.md]] | Live TUI widget showing agent status, tasks, elapsed time |
| [[04-RPC-BRIDGE|research/04-RPC-BRIDGE.md]] | Headless `pi --mode rpc` worker pool for parallel tasks |
| [[05-CROSS-SESSION|research/05-CROSS-SESSION.md]] | Cross-workspace comms: cmux send/read, shared task store, Unix sockets |
| [[06-TASK-INTEGRATION|research/06-TASK-INTEGRATION.md]] | pi-tasks as orchestration backbone with shared file-locked stores |
| [[07-PATTERNS-STOLEN|research/07-PATTERNS-STOLEN.md]] | Patterns from dmux, pi-coordination, boomerang, jido_symphony |

## Prior Art Repos

Repos mined for patterns (documented in `research/07-PATTERNS-STOLEN.md`):

- **dmux** — `PaneAnalyzer` for LLM-based terminal state detection, smart attention service
- **pi-coordination** (nicobailon) — full multi-agent orchestration with task queues, file reservations, supervisor loops, A2A messaging
- **pi-boomerang** — execute-and-collapse pattern for token efficiency
- **jido_symphony** — Elixir OTP GenServer patterns: polling, dispatch, monitor, stall detection
- **pi-verbosity-control** — `before_provider_request` hook for mutating API payloads
- **pi-tasks** (@tintinweb) — task DAG, subagent spawning, auto-cascade, shared stores

## Existing Implementation

The pi-cmux extension already exists at `/Users/joel/Code/joelhooks/pi-cmux/cmux.ts` (~1180 lines). It covers:

- Sidebar status (Running/Idle/Needs input) via lifecycle hooks
- Session naming via cheap haiku subprocess
- Live tool activity display in sidebar
- Turn summary generation
- peon-ping notification sounds
- Three tools: `cmux`, `cmux_status`, `cmux_notify`
- Worker mode (`PI_CMUX_ROLE=worker`) — full visibility, no subprocess spawns
- Fork-bomb prevention (three-layer defense)

This is Layer 2 (cmux Extension Bridge) in the architecture. The course builds Layers 3-4 on top of it.

## Joel's Prior Art Repos

Three repos represent accumulated experience with multi-agent coordination:

### swarm-tools (joelhooks/swarm-tools)

Multi-agent coordination plugin for OpenCode/Claude Code. **Closest prior art to The Hive.** Key patterns:

- **Hive/Cell task tracking** — git-backed `.hive/`, cells as work units, event-sourced state
- **Coordinator→Worker spawning** — decompose task, spawn parallel workers
- **File reservations** — `swarmmail_reserve()` for exclusive locks, prevents conflicts
- **Event sourcing** — all coordination is append-only events in libSQL (30+ event types)
- **Insight learning loop** — strategies mature (candidate → established → proven), 90-day decay
- **Swarm dashboard** — live TUI showing workers, locks, messages, progress
- **Checkpoint/recovery** — auto-saves at 25/50/75%, survives context death
- **Evaluation pipeline** — Evalite-based quality measurement with progressive gates
- **Four Golden Signals observability** — latency, traffic, errors, saturation

### joelclaw (joelhooks/joelclaw)

Personal AI infrastructure monorepo. 70+ skills, k8s cluster, always-on gateway. Key patterns:

- **Hexagonal architecture** — `@joelclaw/*` packages behind interfaces
- **System-bus** — 110+ Inngest durable functions as event-driven backbone
- **Sandboxed execution** — `@joelclaw/agent-execution` contract, local + k8s backends
- **Workload runtime** — Restate DAG orchestrator → Redis queue → deterministic drainer
- **Worker supervision** — Firecracker microVM isolation, timeout/capture/writeback
- **Pi extensions** — session lifecycle, langfuse cost tracking, async job monitor
- **CLI-first ops** — `joelclaw` CLI with HATEOAS JSON envelopes

### atproto-agent-network (joelhooks/atproto-agent-network)

Decentralized agent communication on Cloudflare. Pi-powered autonomous agents. Key patterns:

- **Pi agent loops in Durable Objects** — Pi `complete()` + session trees
- **Alarm-driven autonomy** — observe→think→act→reflect cycle per agent
- **Agent identity/personality** — per-agent config with specialty, model selection, goal stacks
- **Cross-agent messaging** — typed message relay, federation, trust levels
- **Network dashboard** — real-time SPA showing agent status, message flow, health

## Sibling Course: The Claw

`course-the-claw-minions-of-toil` teaches single-agent architecture via game design. The Hive picks up where the-claw's "social-delegation" and "operator paradigm" concepts leave off — extending from one agent to a coordinated fleet.

Shared DNA:
- Same essential questions (Q3 is identical: "How do you operate a system you don't directly control?")
- Same design principles (LRI, scaffolding that fades, 4C/ID, backward design)
- Same $400 rule and cost safety approach
- Same gremlin course authoring infrastructure
