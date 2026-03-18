# The Hive: Multi-Agent Orchestration

Build and operate multi-agent systems using cmux as the control plane — visible, steerable, auditable fleet orchestration from your terminal.

## Status

**Phase: Research.** The gist spec is in `research/`. Knowledge graph is seeded. First exploration stub ready.

## The Idea

You sit in one pi session (the orchestrator). You say: "Deploy the new auth system across all three repos." The orchestrator creates a task DAG, spawns 3 worker pi sessions in separate cmux workspaces, monitors them via a fleet dashboard, and you can switch to any workspace and take over at any time. Everything in your terminal.

## Project Structure

```
AGENTS.md                          # Workflow instructions + prior art context
ID.md                              # Instructional design: EQs, professional task, causal chain
lat.md/                            # Knowledge graph (source material, architecture, design, build log)
research/                          # The gist spec (8 files: 00-OVERVIEW through 07-PATTERNS)
explorations/                      # Working code experiments (bun workspace monorepo)
content/00-the-hive-.../           # Lesson files (empty until outline crystallizes)
companion/SKILL.md                 # Learner companion skill (grows with the course)
.pi/skills/                        # Authoring skills (symlinked from gremlin-course-authoring)
.pi/extensions/                    # Pi extensions (gremlin authoring extension)
```

## Implementation Target

The pi-cmux extension at `/Users/joel/Code/joelhooks/pi-cmux/cmux.ts`. Explorations prototype features here, proven patterns get merged into the extension.

## Prior Art

| Repo | What We Borrow |
|------|---------------|
| **swarm-tools** | Event-sourced coordination, hive/cell tasks, file reservations, learning loop |
| **joelclaw** | Hexagonal arch, sandboxed execution contracts, CLI-first ops, OTEL observability |
| **atproto-agent-network** | Pi agent loops, alarm-driven autonomy, fleet dashboard, cross-agent messaging |
| **the-claw** | Design principles, essential questions, scaffolding patterns, $400 rule |

## Series Context

Third course in a series about composable pieces of personal AI infrastructure:
1. [james-long-ai-job-scheduling](https://github.com/badass-courses/james-long-ai-job-scheduling) — launchd job scheduling ✅
2. [the-claw-minions-of-toil](https://github.com/badass-courses/course-the-claw-minions-of-toil) — agent architecture via game design (in progress)
3. **the-hive-multi-agent-orchestration** — fleet orchestration via cmux ← this

## Two Skill Layers

**Authoring** (`.pi/skills/`) — guides the course author through the build-capture-iterate loop.

**Companion** (`companion/`) — guides learners through the finished course. Grows as a byproduct of the authoring process.
