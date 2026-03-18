# `spawn-pi` Tool

> The highest-leverage addition. Lets the orchestrator create worker agents
> in visible cmux workspaces with a single tool call.

## Interface

```typescript
pi.registerTool({
  name: "spawn_pi",
  label: "Spawn Pi Agent",
  description: "Spawn a new pi agent in a cmux workspace. The agent runs " +
    "in a visible terminal you can switch to at any time.",
  parameters: Type.Object({
    prompt: Type.String({ description: "Initial prompt for the agent" }),
    cwd: Type.Optional(Type.String({ description: "Working directory (default: current)" })),
    model: Type.Optional(Type.String({ description: "Model to use (default: claude-sonnet-4)" })),
    task_id: Type.Optional(Type.String({ description: "pi-tasks task ID to bind to this agent" })),
    workspace_name: Type.Optional(Type.String({ description: "cmux workspace label" })),
    direction: Type.Optional(Type.Union([
      Type.Literal("workspace"),  // new workspace (default)
      Type.Literal("right"),      // split right in current workspace
      Type.Literal("down"),       // split down in current workspace
    ])),
    skills: Type.Optional(Type.Array(Type.String(), {
      description: "Skill names to load (e.g., ['next-best-practices'])"
    })),
    session: Type.Optional(Type.String({
      description: "Session file to continue (for resuming previous work)"
    })),
  }),
});
```

## Behavior

### 1. Create the surface

```typescript
if (direction === "workspace" || !direction) {
  // New workspace
  const result = cmux("new-workspace", "--cwd", cwd);
  // Parse workspace/surface refs from result
} else {
  // Split in current workspace
  const result = cmux("new-split", direction);
}
```

### 2. Build the pi command

```typescript
const piArgs = [
  "pi",
  "--model", model || "claude-sonnet-4",
  "--print",  // non-interactive: run prompt and keep running for follow-ups
];

if (skills?.length) {
  for (const skill of skills) piArgs.push("--skill", skill);
}
if (session) {
  piArgs.push("--continue", session);
}

// Prompt goes via stdin after launch, or as trailing arg
piArgs.push(JSON.stringify(prompt));
```

### 3. Send the command

```typescript
cmux("send", "--surface", surfaceRef, piArgs.join(" ") + "\n");
```

### 4. Register in fleet tracker

```typescript
const agentId = crypto.randomUUID().slice(0, 8);
fleet.set(agentId, {
  surfaceRef,
  workspaceRef,
  taskId: task_id,
  model,
  cwd,
  prompt: prompt.slice(0, 200),
  status: "starting",
  spawnedAt: Date.now(),
});
```

### 5. Bind to pi-tasks (if task_id provided)

```typescript
if (task_id) {
  store.update(task_id, {
    status: "in_progress",
    owner: agentId,
    metadata: { agentId, surfaceRef, workspaceRef },
  });
}
```

### 6. Monitor for completion

Two strategies:

**Strategy A: Screen polling** (simpler, works today)
```typescript
// Poll every 5s
setInterval(() => {
  const screen = cmuxSafe("read-screen", "--surface", surfaceRef, "--lines", "5");
  if (screen?.includes("waiting for input") || screen?.includes("$")) {
    fleet.get(agentId).status = "idle";
    if (task_id) store.update(task_id, { status: "completed" });
    // Notify orchestrator
    pi.sendMessage({
      customType: "agent_complete",
      content: [{ type: "text", text: `Agent ${agentId} completed task #${task_id}` }],
    });
  }
}, 5000);
```

**Strategy B: cmux notification relay** (cleaner, requires cmux hook)
Each worker's cmux extension already calls `notify` + `mark-unread` on `agent_end`.
The orchestrator's extension listens for cmux notification events (if cmux supports
event subscription — otherwise falls back to polling).

## Return Value

```json
{
  "agent_id": "a3f7b2c1",
  "workspace": "workspace:7",
  "surface": "surface:12",
  "task_id": "3",
  "status": "launched"
}
```

## Companion Tools

### `read_agent` — Read a worker's state

```typescript
parameters: Type.Object({
  agent_id: Type.String({ description: "Agent ID from spawn_pi" }),
  lines: Type.Optional(Type.Number({ description: "Lines to read (default: 30)" })),
})

// Implementation: cmux read-screen --surface <surfaceRef> --lines <n>
// Parse output to extract: last assistant response, status, model info
```

### `send_agent` — Steer a worker mid-flight

```typescript
parameters: Type.Object({
  agent_id: Type.String({ description: "Agent ID" }),
  message: Type.String({ description: "Message to send" }),
})

// Implementation: cmux send --surface <surfaceRef> "<message>\n"
// For RPC workers: { type: "steer", message } via stdin
```

### `kill_agent` — Abort a worker

```typescript
parameters: Type.Object({
  agent_id: Type.String({ description: "Agent ID" }),
  cleanup: Type.Optional(Type.Boolean({ description: "Close the workspace too" })),
})

// Implementation: cmux send-key --surface <surfaceRef> C-c
// Then optionally: cmux close-workspace --workspace <workspaceRef>
```

## Extension Loading for Workers

**Workers are real pi sessions with curated extensions — not lobotomized
`--no-extensions` drones.** The extension system is an asset. The orchestrator
decides which extensions each worker gets.

### Curated Extension Sets

The `spawn_pi` tool accepts an `extensions` parameter — a list of extension
paths or package names to load. The orchestrator picks the right set per task:

```bash
# Full-featured worker (most tasks)
pi -e pi-cmux/cmux.ts \
   -e pi-tasks/index.ts \
   -e agent-secrets/agent-secrets.ts \
   --model claude-sonnet-4 \
   "refactor the auth middleware"

# Lightweight worker (lint, format)
pi -e pi-cmux/cmux.ts \
   --tools read,bash \
   --model claude-haiku-4-5 \
   "lint src/ and fix all errors"

# Worker with MCQ for interactive decisions
pi -e pi-cmux/cmux.ts \
   -e mcq/index.ts \
   --model claude-sonnet-4 \
   "set up the new project — ask me about stack choices"
```

`--no-extensions` only disables auto-discovery (prevents the pi-tools
megapackage from loading everything). Explicit `-e` paths still load.

### Extension Presets

Common combinations for `spawn_pi`:

| Preset | Extensions | Use Case |
|--------|-----------|----------|
| `standard` | pi-cmux, pi-tasks, agent-secrets | Most work |
| `minimal` | pi-cmux | Lint, format, simple fixes |
| `interactive` | pi-cmux, mcq | Tasks needing user choices |
| `full` | *(all of pi-tools)* | Orchestrator-grade agents |

### Worker Mode (`PI_CMUX_ROLE=worker`)

pi-cmux detects `PI_CMUX_ROLE=worker` and adjusts:

| Feature | Orchestrator | Worker |
|---------|-------------|--------|
| Sidebar status + tool activity | ✅ | ✅ |
| Notifications on agent_end | ✅ | ✅ (focus-aware) |
| mark-read/mark-unread | ✅ | ✅ |
| cmux tools | ✅ | ✅ |
| Session naming (subprocess) | ✅ | ❌ |
| Turn summary (subprocess) | ✅ | ❌ |

Worker mode keeps ALL visibility while disabling the two features that spawn
child `pi` processes. The fork-bomb risk is eliminated without losing anything.

### Additional Safety

- The orchestrator tracks all spawned surfaces and cleans up on `session_shutdown`.
- Max concurrent agent limit (configurable, default 5) prevents runaway spawning.
- Workers can be sandboxed via `--tools read,bash` for restricted operations.
- `PI_CMUX_CHILD=1` env guard remains as belt-and-suspenders for haiku spawns.

