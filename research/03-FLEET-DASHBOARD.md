# Fleet Dashboard

> A live TUI widget in the orchestrator workspace showing the state of all
> agents across all cmux workspaces.

## What It Looks Like

```
┌─ Agent Fleet ─────────────────────────────────────────────────┐
│ ● auth        workspace:2  sonnet   Reading auth.ts     2m 3s │
│ ◉ tests       workspace:3  sonnet   Idle — 47/47 pass   4m 1s │
│ ● deploy      workspace:4  sonnet   Running vercel...   1m 8s │
│ ◌ rpc:lint-1  (headless)   haiku    Queued               —    │
│ ◌ rpc:lint-2  (headless)   haiku    Queued               —    │
│                                                               │
│ Tasks: 2/4 done  ████████░░░░░░░ 50%   Agents: 3 active      │
└───────────────────────────────────────────────────────────────┘
```

## Status Icons

| Icon | Meaning |
|------|---------|
| `●` | Running — agent is streaming/executing tools |
| `◉` | Idle — agent finished, waiting for input |
| `◌` | Queued — task pending, agent not yet spawned |
| `✔` | Completed — agent finished and task marked done |
| `✗` | Failed — agent errored or was killed |

## Data Sources

The dashboard combines three data sources polled on a timer:

### 1. Fleet tracker (in-memory)

The `spawn_pi` tool registers agents in a `Map<string, AgentInfo>`:

```typescript
interface AgentInfo {
  id: string;           // Short UUID
  surfaceRef: string;   // cmux surface ref
  workspaceRef: string; // cmux workspace ref
  taskId?: string;      // pi-tasks task ID
  model: string;
  cwd: string;
  prompt: string;       // First 200 chars
  status: "starting" | "running" | "idle" | "completed" | "failed";
  spawnedAt: number;
  lastActivity?: string; // Latest tool activity from read-screen
}
```

### 2. cmux `tree` + per-workspace `read-screen`

```typescript
// Get workspace layout
const tree = cmux("tree", "--all");

// For each tracked agent, read the last few lines
for (const agent of fleet.values()) {
  const screen = cmuxSafe("read-screen", "--surface", agent.surfaceRef, "--lines", "3");
  agent.lastActivity = parseActivity(screen);
  agent.status = inferStatus(screen);
}
```

**Activity parsing heuristics:**

- If screen contains the pi spinner/streaming indicator → `running`
- If screen contains the pi input prompt → `idle`
- If screen contains an error trace → `failed`
- Extract the most recent tool use line for `lastActivity`

### 3. pi-tasks store

```typescript
const tasks = store.list();
const completedCount = tasks.filter(t => t.status === "completed").length;
const totalCount = tasks.length;
```

## Implementation

### Widget registration

```typescript
ctx.ui.setWidget("fleet", (tui, theme) => {
  return {
    render: () => renderFleetDashboard(tui, theme),
    invalidate: () => {},
  };
}, { placement: "aboveEditor" });
```

### Update loop

```typescript
const POLL_INTERVAL = 3000; // 3s when agents are active

let fleetTimer: ReturnType<typeof setInterval> | undefined;

function startFleetPolling() {
  if (fleetTimer) return;
  fleetTimer = setInterval(() => {
    updateFleetStatus();
    tui?.requestRender();
  }, POLL_INTERVAL);
}

function stopFleetPolling() {
  if (fleetTimer) {
    clearInterval(fleetTimer);
    fleetTimer = undefined;
  }
}
```

### Adaptive polling

- When agents are active: poll every 3s
- When all agents idle/completed: poll every 15s
- When no agents tracked: stop polling, hide widget

### cmux sidebar sync

In addition to the widget, update the cmux sidebar status with a compact fleet summary:

```typescript
cmuxSafe("set-status", "fleet",
  `${activeCount} agents · ${completedTasks}/${totalTasks} tasks`,
  "--icon", "person.3.fill",
  "--color", allDone ? "#34C759" : "#4C8DFF"
);
```

This is visible from ALL workspaces — you can see fleet status without
switching back to the orchestrator.

## Interaction

### Click-to-switch (future)

If cmux adds clickable regions or keybinding support in the sidebar,
the dashboard could support clicking an agent row to switch to its workspace:

```typescript
cmux("select-workspace", "--workspace", agent.workspaceRef);
```

### Keyboard shortcuts

Register shortcuts in the orchestrator for fleet management:

```typescript
pi.registerShortcut("ctrl+shift+f", {
  description: "Toggle fleet dashboard",
  handler: () => toggleFleetWidget(),
});

pi.registerShortcut("ctrl+shift+n", {
  description: "Switch to next active agent workspace",
  handler: () => {
    const next = getNextActiveAgent();
    if (next) cmux("select-workspace", "--workspace", next.workspaceRef);
  },
});
```

## Integration with pi-tasks Widget

Both pi-tasks and the fleet dashboard use `ctx.ui.setWidget()`. They coexist:

- **pi-tasks widget** (key: `"tasks"`) — shows task list with dependency state
- **Fleet dashboard** (key: `"fleet"`) — shows agent/workspace state

Both render above the editor. The fleet dashboard appears above the task list
when agents are active, creating a unified orchestration view:

```
┌─ Agent Fleet ──────────────────────────────┐  ← fleet widget
│ ● auth   ws:2  Running auth.ts      2m 3s │
│ ◉ tests  ws:3  Idle — all passing    4m 1s │
└────────────────────────────────────────────┘
● 4 tasks (1 done, 2 in progress, 1 open)      ← pi-tasks widget
  ✔ Design auth schema
  ✳ Updating auth middleware… (2m 3s · ↑ 4.1k)
  ◼ Run integration tests
  ◻ Deploy to staging › blocked by #2, #3
```

