# Instructional Design — The Hive: Multi-Agent Orchestration

## Essential Questions

Every design decision, exploration, and lesson must serve at least one:

1. **What makes multi-agent coordination hard?** → Shared state, visibility into agent work, knowing when to intervene, preventing runaway costs, crash recovery. The complexity isn't in spawning — it's in orchestrating.

2. **How do you make invisible work visible?** → Every agent runs in a real terminal you can see. Sidebar status, fleet dashboards, attention cycles, live tool activity. No black boxes. The terminal is already where the work happens.

3. **How do you orchestrate systems you don't directly control?** → Task DAGs over micromanagement. Spawn → monitor → steer → recover. The orchestrator is an agent with tools, not a script. Policy over commands.

## Professional Task

After this course, learners can: **build and operate multi-agent systems that coordinate visible, steerable worker agents from a single terminal session — using cmux as the control plane for spawning, monitoring, steering, and recovering agent fleets.**

## Design Principles

### Explicit Before Discovery (LRI)
Novices need structured instruction. Discovery only works after core skills are automated. Early lessons = high support, worked examples, clear steps. Late lessons = guided independence.

### The Terminal IS the Desirable Difficulty
There's no separate UI to learn. The orchestration rig lives where the work already happens. cmux workspaces, sidebar status, and terminal output are the monitoring surface. Reading terminal state and inferring agent status IS the skill being practiced.

### Each Layer Works Alone (Composability as Pedagogy)
Every component is independently useful. You don't need the fleet dashboard to use spawn-pi. You don't need the RPC pool to use the task graph. The course follows the same layering — each module compounds on the previous, but each is complete in itself.

### Fantasy Must Clarify, Not Add Load (Multimedia Coherence)
The Hive vocabulary — workers, fleet, swarm, orchestrator — maps directly to the agent concepts. If a metaphor needs explanation, it's extraneous load. The mapping must be self-evident.

### Three Depths Per Node (4C/ID)
Each concept needs minimum:
1. **Worked example** — complete solution, study the model
2. **Completion problem** — partial solution, fill the gaps
3. **Full problem** — requirements only, solve from scratch

## The Causal Chain

Each section exists because the previous state broke:

| What Broke | What Gets Built | Essential Question Served |
|-----------|----------------|--------------------------|
| Nothing — need a baseline | cmux tools + pi-cmux extension (exists) | Q2: making work visible |
| Can see but can't spawn | `spawn_pi` tool — launch workers | Q3: orchestrating agents |
| Agents spawn but you're blind | `read_agent` / fleet tracker | Q2: visibility into work |
| Can read but can't steer | `send_agent` / `kill_agent` | Q3: steering mid-flight |
| Status requires manual checking | Fleet dashboard widget | Q2: live visibility |
| Complex tasks need dependencies | pi-tasks + task DAGs | Q1: coordination is hard |
| Everything visible but slow | RPC worker pool (headless) | Q1: throughput vs. visibility |
| Agents get stuck or crash | Supervisor: nudge → restart → abandon | Q3: recovery patterns |
| Multiple agents edit same files | File reservations + shared store | Q1: shared state problems |
| Context windows explode | Boomerang: execute → collapse | Q1: cost management |

## Series Context

Third course in a series about composable pieces of personal AI infrastructure:
1. [james-long-ai-job-scheduling](https://github.com/badass-courses/james-long-ai-job-scheduling) — launchd job scheduling ✅
2. [the-claw-minions-of-toil](https://github.com/badass-courses/course-the-claw-minions-of-toil) — agent architecture via game design (in progress)
3. **the-hive-multi-agent-orchestration** — fleet orchestration via cmux ← this
