# Cross-Session Event Relay

> How agents in different cmux workspaces communicate without shared memory.

## The Problem

Each pi process is independent. Pi's `EventBus` is per-process. When agent A
in workspace:2 completes a task, agent B in workspace:1 doesn't know about it.

## Three Relay Mechanisms

### 1. cmux as Message Bus (simplest, recommended)

cmux surfaces can send text to each other. The orchestrator can inject messages
into worker sessions:

```typescript
// Orchestrator tells worker to do something
cmux("send", "--surface", worker.surfaceRef, "Now run the integration tests\n");

// Orchestrator reads worker output
const screen = cmux("read-screen", "--surface", worker.surfaceRef, "--lines", "20");
```

This is crude but effective. The orchestrator polls workers periodically and
can steer them based on what it sees. No new infrastructure required.

**Enhancement: structured completion signals.** Workers can echo a structured
completion marker that the orchestrator's polling loop detects:

```typescript
// Worker's session_shutdown or agent_end hook writes a marker
cmuxSafe("log", "--source", "worker", "--", JSON.stringify({
  type: "agent_complete",
  agentId,
  taskId,
  status: "completed",
  summary: lastAssistantText.slice(0, 200),
}));
```

The orchestrator's extension polls `cmux sidebar-state` for log entries
from other workspaces.

### 2. Shared Task Store (already built)

pi-tasks supports `project`-scoped stores and `PI_TASKS` env variable for
shared file paths. Multiple pi sessions can coordinate via the same task file:

```bash
# All workers use the same task list
export PI_TASKS=sprint-1
```

The file store uses file locking (O_EXCL + stale PID detection). Any session
can read/write tasks. The orchestrator creates tasks, workers pick them up
and mark them complete.

**This is the pi-tasks way.** No custom relay needed — the store IS the
shared state. Workers poll the store (pi-tasks already re-reads on every
`get()` and `list()` for file-backed stores).

```
Orchestrator                     Worker A                    Worker B
    │                                │                           │
    ├── TaskCreate #1,#2,#3 ───────▶ tasks.json                 │
    │                                │                           │
    │                           read tasks.json ◀────────────────┤
    │                                │                 pick #2   │
    │                                │                 update → tasks.json
    │                                │                           │
    │◀─── read tasks.json ──────────│                           │
    │   (#2 completed!)              │                           │
    │   cascade → spawn #3           │                           │
```

### 3. Unix Socket / Redis Pub-Sub (highest throughput)

For real-time event relay, use a side-channel:

**Unix socket approach:**
```typescript
// Orchestrator creates a Unix socket
const server = net.createServer((conn) => {
  conn.on("data", (data) => {
    const event = JSON.parse(data.toString());
    handleWorkerEvent(event);
  });
});
server.listen("/tmp/pi-fleet-${sessionId}.sock");

// Workers connect and send events
const sock = net.connect("/tmp/pi-fleet-${sessionId}.sock");
sock.write(JSON.stringify({ type: "complete", taskId: "3" }));
```

**Redis pub-sub approach** (already used by dag-dispatch):
```typescript
// Orchestrator subscribes
subscriber.subscribe("pi-fleet:events");
subscriber.on("message", (channel, message) => {
  const event = JSON.parse(message);
  handleWorkerEvent(event);
});

// Workers publish
publisher.publish("pi-fleet:events", JSON.stringify({
  type: "agent_end",
  agentId,
  taskId,
  summary,
}));
```

## Recommended Approach

**Start with mechanism 2 (shared task store).** It's already built, battle-tested
with file locking, and requires zero new infrastructure. The orchestrator polls
the task store (it already does this via `store.list()`), and workers update
their task status via the same store.

**Add mechanism 1 (cmux send/read) for steering.** When the orchestrator needs
to redirect a worker or inject new instructions, it uses `cmux send`. When it
needs to read worker output for decision-making, it uses `cmux read-screen`.

**Graduate to mechanism 3 (Unix socket) only if polling latency matters.** For
most development workflows, 3-5 second polling is fine. Real-time relay is
overkill until you're running 10+ agents and need sub-second coordination.

## Event Types

Regardless of relay mechanism, standardize on event types:

```typescript
interface FleetEvent {
  type: "agent_start" | "agent_end" | "task_complete" | "task_failed" |
        "tool_activity" | "needs_input" | "error";
  agentId: string;
  taskId?: string;
  workspaceRef?: string;
  timestamp: number;
  data?: {
    summary?: string;
    toolName?: string;
    error?: string;
  };
}
```

