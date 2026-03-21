# Course Design

How we're structuring the course and why. This file evolves — the outline emerges through collaborative human+agent iteration.

## Professional Task

The single-sentence outcome statement that frames every design decision in this course.

> After this course, learners can: **build and operate multi-agent systems that coordinate visible, steerable worker agents from a single terminal session — spawning, monitoring, steering, and recovering agents across workspaces using cmux as the control plane.**

## Essential Questions

Three questions the course returns to repeatedly. Each maps to a cluster of lessons and tools.

1. **What makes multi-agent coordination hard?** → Shared state, visibility into agent work, knowing when to intervene vs. let it run, preventing runaway costs, crash recovery.

2. **How do you make invisible work visible?** → Every agent runs in a real terminal you can see. Sidebar status, fleet dashboards, attention cycles, live tool activity. No black boxes.

3. **How do you orchestrate systems you don't directly control?** → Task DAGs over micromanagement. Spawn → monitor → steer → recover. The orchestrator is an agent with tools, not a script.

## Design Principles

Four principles that shape how we sequence content, design tools, and structure the learner experience.

### Build → Capture → Iterate

We don't write lessons then build. We build the orchestration rig, capture every decision in [[build-log]], and mine the build for lesson material.

### Each Layer Works Alone

cmux tools → pi-cmux extension → spawn-pi → fleet dashboard → pi-tasks integration → RPC pool. Each step is useful independently. The course follows the same layering.

### The Terminal IS the UI

No web dashboards. No abstractions. Everything happens in the terminal where the work already lives. cmux sidebar shows fleet status from any workspace. You switch to a worker and take over by typing.

### Scaffolding That Fades

Early lessons show complete tool implementations with every line explained. Middle lessons leave gaps in fleet monitoring patterns. Late lessons give orchestration requirements and let the learner design the coordination protocol.

## The Causal Chain

Maps each breakdown to the tool that fixes it and the essential question it answers.

| What Broke | What Gets Built | Essential Question |
|-----------|----------------|-------------------|
| Nothing — need a baseline | cmux tools + pi-cmux extension (already exists) | Q2: making work visible |
| Can see but can't spawn | `spawn_pi` tool — launch worker agents | Q3: orchestrating agents |
| Agents spawn but you're blind | `read_agent` / fleet tracker | Q2: visibility into work |
| Can read but can't steer | `send_agent` / `kill_agent` | Q3: steering mid-flight |
| Status requires manual checking | Fleet dashboard widget | Q2: live visibility |
| Complex tasks need dependencies | pi-tasks integration + task DAGs | Q1: coordination is hard |
| Everything visible but slow | RPC worker pool (headless) | Q1: throughput vs. visibility tradeoff |
| Agents get stuck or crash | Supervisor loop: nudge → restart → abandon | Q3: recovery patterns |
| Multiple agents edit same files | File reservations + shared task store | Q1: shared state problems |
| Context windows explode | Boomerang pattern: execute → collapse | Q1: cost management |

## Outline

Seven modules arranged by the causal chain — each layer solves a real problem created by the previous one.

> **Status: ALL MODULES COMPLETE.** 10/10 lessons written (2,237 lines), zero stubs. Modules 0-2 implementation-grounded. 5 of 10 lessons authored by spawn_pi workers.

### Module 0: The Terminal Fabric ✓ WRITTEN

3 lessons (The Control Plane, The Bridge, The Fork Bomb). Establishes the cmux mental model — workspaces, surfaces, and the pi-cmux extension that makes agent work visible.

- cmux concepts: workspaces, surfaces, refs
- The pi-cmux extension: how sidebar status, notifications, tool activity work
- Worker mode and fork-bomb prevention

### Module 1: Spawning Workers ✓ WRITTEN

First tool learners build: spawning worker agents into visible cmux workspaces and controlling their lifecycle.

4 lessons written (2 by spawn_pi workers). Your First Spawn, Fleet Lifecycle, Shell Escaping, When Designs Collapse.

- `spawn_pi` tool: creating visible worker agents
- Agent identity: UUID → workspace → task → dashboard
- `read_agent` / `send_agent` / `kill_agent`
- Extension loading for workers (curated extension sets)

### Module 2: Eyes on the Fleet ✓ WRITTEN

3 lessons written (all by spawn_pi workers). Completion Detection, The Attention Model, Fleet Dashboard. Builds the fleet tracker and TUI dashboard so you can monitor all agents from one place.

- Fleet tracker: in-memory state from spawn operations
- TUI widget: live rendering of agent status
- cmux sidebar sync: fleet status visible from all workspaces
- Adaptive polling (active vs. idle agents)

### Module 3: The Task Graph (pi-tasks integration)

Introduces task DAGs, dependency resolution, and shared file-backed coordination between agents.

- Task DAGs with dependency resolution
- Shared file-backed stores with file locking
- cmux-aware task execution: workspace vs. RPC strategies
- Auto-cascade: completed tasks trigger dependents
- Worker claim protocol

### Module 4: The Headless Pool (RPC bridge)

Adds headless RPC workers for throughput — when you don't need visibility, skip the workspace.

- `pi --mode rpc` protocol: commands and events
- `RpcWorkerPool`: spawn, send, handle events, kill
- When to use visible vs. headless workers
- Fleet dashboard integration for RPC workers

### Module 5: Cross-Session Coordination

Coordination patterns across sessions: message passing, supervisor loops, and the attention service.

- cmux as message bus: send/read-screen
- Shared task store as coordination primitive
- Structured completion signals
- Supervisor loop: nudge → restart → abandon
- Attention service: armed/fingerprint/focus-aware

### Module 6: The Full Rig

The capstone — orchestrator agent with tools, phase pipelines, boomerang pattern, and full deployment.

- Orchestrator as agent with tools
- Phase pipeline: plan → spawn → monitor → review → complete
- Boomerang pattern for token efficiency
- Putting it all together: deploy across three repos

## The Skill IS the Course

The companion skill at `companion/SKILL.md` starts minimal and grows with the build. It becomes the learner's guide through building their own orchestration rig.

## Content Structure

Filesystem layout for lessons. Gremlin's structured tutorial loader reads this directory.

```
content/
  00-the-hive-multi-agent-orchestration/
    00-lesson-name.mdx
    01-lesson-name/
      index.mdx
      option-a.mdx
```
