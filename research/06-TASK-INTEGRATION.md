# pi-tasks as Orchestration Backbone

> How pi-tasks evolves from single-session task tracking to multi-agent
> coordination engine — and what to fork/extend from the existing codebase.

## What pi-tasks Already Has (v1)

| Feature | Status | Notes |
|---------|--------|-------|
| Task CRUD with IDs | ✅ | `TaskStore` with Map-backed CRUD |
| Dependency DAG | ✅ | Bidirectional `blocks`/`blockedBy` with cycle warnings |
| File-backed shared stores | ✅ | `PI_TASKS` env, file locking, stale PID detection |
| Background process tracking | ✅ | `ProcessTracker` — spawn, buffer output, wait, stop |
| Subagent spawning via EventBus | ✅ | `subagents:rpc:spawn` with scoped reply channels |
| Auto-cascade on completion | ✅ | Completed tasks trigger unblocked dependents |
| TUI widget with spinners | ✅ | Star spinner, token counts, elapsed time, blocked-by |
| System-reminder injection | ✅ | Periodic nudges via `tool_result` event |
| `/tasks` interactive command | ✅ | View, create, clear, settings panel |
| Session/project/memory scoping | ✅ | Configurable via settings or env |

## What's Missing for Multi-Agent Orchestration

### 1. cmux-Aware Task Execution

pi-tasks spawns subagents via `pi.events` (EventBus RPC to `@tintinweb/pi-subagents`).
These run as background agents within the same pi process. For the orchestration rig,
we need tasks to spawn as **separate pi processes in cmux workspaces**.

**Fork point:** Replace or augment the `spawnSubagent()` function to support
cmux-based spawning:

```typescript
// Current: EventBus RPC (in-process subagent)
const agentId = await spawnSubagent(type, prompt, options);

// New: cmux workspace spawn (out-of-process)
const agentId = await spawnCmuxAgent(prompt, {
  cwd: task.metadata?.cwd,
  model: task.metadata?.model || "claude-sonnet-4",
  workspaceName: task.subject.slice(0, 30),
});

// New: RPC worker spawn (headless out-of-process)
const agentId = await rpcPool.spawn({
  prompt,
  model: "claude-haiku-4-5",
  taskId: task.id,
});
```

**Decision: execution strategy per task.**

Add a `metadata.execution` field to tasks:

```typescript
interface TaskExecutionConfig {
  strategy: "subagent" | "workspace" | "rpc" | "manual";
  model?: string;
  cwd?: string;
  tools?: string[];
  skills?: string[];
}
```

`TaskExecute` reads this config to decide HOW to execute each task.

### 2. Fleet State in Task Store

Currently, agent state lives in the in-memory `agentTaskMap` and the fleet
tracker. For persistence across orchestrator restarts, store fleet state in
the task metadata:

```typescript
store.update(taskId, {
  metadata: {
    agentId: "a3f7b2c1",
    execution: "workspace",
    workspaceRef: "workspace:7",
    surfaceRef: "surface:12",
    spawnedAt: Date.now(),
    lastActivity: "Reading auth.ts",
    lastChecked: Date.now(),
  },
});
```

On orchestrator restart (`session_start`), scan the task store for tasks with
`status: "in_progress"` and `metadata.workspaceRef`. Verify the workspace still
exists via `cmux tree`. If it does, resume monitoring. If not, mark the task
as failed.

### 3. Shared Store Protocol

For multi-agent coordination, all agents need to use the same task store.
The orchestrator sets up the store, then passes the store path to workers:

```bash
# Orchestrator sets the env
export PI_TASKS=/path/to/shared-tasks.json

# Workers inherit it (or it's passed via spawn-pi)
cmux new-workspace --command "PI_TASKS=/path/to/shared-tasks.json pi ..."
```

Workers can then use `TaskList`/`TaskGet`/`TaskUpdate` to claim tasks,
report progress, and mark completion. The file-locked store handles concurrency.

**Worker task claim protocol:**

```
1. Worker calls TaskList → finds pending tasks
2. Worker calls TaskUpdate { taskId, status: "in_progress", owner: agentId }
3. If store.update succeeds and owner is set → task is claimed
4. Worker executes the task
5. Worker calls TaskUpdate { taskId, status: "completed" }
```

Race condition prevention: the file lock ensures only one writer at a time.
First worker to lock and update the owner field wins the claim.

### 4. Enhanced Widget for Fleet View

The existing pi-tasks widget shows task status. Extend it with fleet context:

```typescript
// Current: ◼ Update auth middleware
// Enhanced: ◼ Update auth middleware (ws:2 · sonnet · 2m 3s)

// Current: ✳ Running tests… (4m 1s · ↑ 4.1k ↓ 1.2k)
// Enhanced: ✳ Running tests… (ws:3 · sonnet · 4m 1s · ↑ 4.1k ↓ 1.2k)
```

When a task has `metadata.workspaceRef`, show the workspace ref and model.

## Implementation Plan

### Phase 1: Fork pi-tasks, add cmux spawning

1. Fork `@tintinweb/pi-tasks` into `joelhooks/pi-tools`
2. Add `metadata.execution` support to `TaskExecute`
3. Implement `spawnCmuxAgent()` using the `spawn-pi` pattern
4. Keep EventBus subagent support as fallback

### Phase 2: Fleet dashboard integration

1. Build fleet tracker that reads from task store
2. Implement `ctx.ui.setWidget("fleet", ...)` dashboard
3. Add cmux sidebar status sync for cross-workspace visibility
4. Integrate `read-screen` polling for live activity detection

### Phase 3: RPC worker pool

1. Implement `RpcWorkerPool` with JSON-over-stdin control
2. Add `rpc` execution strategy to `TaskExecute`
3. Route high-throughput tasks (lint, format, simple fixes) to RPC pool
4. Aggregate RPC results into task store

### Phase 4: Cross-session coordination

1. Workers use shared task store for claim/complete protocol
2. Orchestrator monitors store for completion events
3. Auto-cascade flows through the DAG across processes
4. Add Unix socket relay for sub-second coordination (if needed)

## What to Fork vs. Use Directly

| Component | Action | Reason |
|-----------|--------|--------|
| `TaskStore` | **Use directly** | File locking, CRUD, deps — all solid |
| `ProcessTracker` | **Use directly** | Output buffering, wait, stop — works for RPC pool |
| `TaskWidget` | **Fork/extend** | Add workspace refs, model info, fleet context |
| `TaskExecute` | **Fork/extend** | Add cmux and RPC execution strategies |
| Index (event wiring) | **Fork** | Different lifecycle hooks for cmux integration |
| `tasks-config.ts` | **Extend** | Add execution strategy defaults |
| Subagent EventBus RPC | **Keep as option** | Still useful for in-process subagents |

