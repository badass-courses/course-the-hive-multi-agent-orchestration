# RPC Bridge — Headless Worker Pool

> For high-throughput parallel work that doesn't need visible workspaces.
> `pi --mode rpc` processes controlled via JSON-over-stdin.

## Why Both Visible and Headless?

| | Visible (spawn-pi) | Headless (RPC) |
|---|---|---|
| **Use case** | Complex tasks needing observation | Simple parallel tasks |
| **Visibility** | Full cmux workspace, switchable | Invisible, output via fleet dashboard |
| **Cost** | One workspace per agent | No workspace overhead |
| **Control** | Switch to workspace, type directly | JSON commands via stdin |
| **Limit** | ~5-8 workspaces practical | 20+ concurrent practical |
| **Examples** | "Refactor auth system" | "Lint these 15 files" |

## Pi's RPC Protocol (already exists)

Pi supports `--mode rpc` which reads JSON commands on stdin and emits JSON
events on stdout. The full protocol from `rpc-types.ts`:

### Commands (stdin → pi)

```typescript
// Core prompting
{ type: "prompt", message: "fix the auth bug" }
{ type: "steer", message: "also check the tests" }      // inject while streaming
{ type: "follow_up", message: "now deploy it" }          // queue for after current turn
{ type: "abort" }

// State
{ type: "get_state" }         // → RpcSessionState
{ type: "get_messages" }      // → all messages in context

// Model control
{ type: "set_model", provider: "anthropic", modelId: "claude-haiku-4-5" }

// Session control
{ type: "new_session" }
{ type: "compact" }           // trigger context compaction
{ type: "set_session_name", name: "lint-worker" }
```

### Events (pi → stdout)

Pi emits events as JSON lines:

```typescript
// Agent lifecycle
{ type: "event", event: "agent_start" }
{ type: "event", event: "agent_end", data: { messages: [...] } }

// Streaming tokens
{ type: "event", event: "message_update", data: { text: "..." } }

// Tool execution
{ type: "event", event: "tool_execution_start", data: { toolName: "bash", args: {...} } }
{ type: "event", event: "tool_execution_end", data: { toolName: "bash", result: {...} } }

// State response
{ type: "response", command: "get_state", success: true, data: { isStreaming: false, ... } }
```

## RPC Worker Pool

```typescript
interface RpcWorker {
  id: string;
  proc: ChildProcess;
  stdin: Writable;
  taskId?: string;
  status: "idle" | "working" | "completed" | "failed";
  model: string;
  cwd: string;
  lastOutput?: string;
  spawnedAt: number;
}

class RpcWorkerPool {
  private workers = new Map<string, RpcWorker>();
  private maxWorkers: number;

  constructor(maxWorkers = 10) {
    this.maxWorkers = maxWorkers;
  }

  async spawn(options: {
    prompt: string;
    cwd?: string;
    model?: string;
    taskId?: string;
    tools?: string[];
  }): Promise<string> {
    const id = crypto.randomUUID().slice(0, 8);

    const args = [
      "--mode", "rpc",
      "--model", options.model || "claude-haiku-4-5",
      "--no-extensions",  // RPC workers are headless — no cmux visibility needed
      "--no-session",     // ephemeral
    ];

    if (options.tools) {
      args.push("--tools", options.tools.join(","));
    }

    const proc = spawn("pi", args, {
      cwd: options.cwd || process.cwd(),
      stdio: ["pipe", "pipe", "ignore"],
      env: { ...process.env, PI_CMUX_CHILD: "1" },
    });

    const worker: RpcWorker = {
      id,
      proc,
      stdin: proc.stdin!,
      taskId: options.taskId,
      status: "idle",
      model: options.model || "claude-haiku-4-5",
      cwd: options.cwd || process.cwd(),
      spawnedAt: Date.now(),
    };

    // Parse stdout JSON lines
    const rl = readline.createInterface({ input: proc.stdout! });
    rl.on("line", (line) => {
      try {
        const event = JSON.parse(line);
        this.handleEvent(id, event);
      } catch {}
    });

    proc.on("close", (code) => {
      worker.status = code === 0 ? "completed" : "failed";
      this.onWorkerDone(id);
    });

    this.workers.set(id, worker);

    // Send initial prompt
    this.send(id, { type: "prompt", message: options.prompt });

    return id;
  }

  send(workerId: string, command: RpcCommand): void {
    const worker = this.workers.get(workerId);
    if (!worker) throw new Error(`Worker ${workerId} not found`);
    worker.stdin.write(JSON.stringify(command) + "\n");
  }

  private handleEvent(workerId: string, event: any): void {
    const worker = this.workers.get(workerId);
    if (!worker) return;

    switch (event.event || event.type) {
      case "agent_start":
        worker.status = "working";
        break;
      case "agent_end":
        worker.status = "completed";
        // Extract last assistant text
        const messages = event.data?.messages || [];
        const last = messages.findLast((m: any) => m.role === "assistant");
        worker.lastOutput = last?.content?.[0]?.text?.slice(0, 500);
        this.onWorkerDone(workerId);
        break;
      case "tool_execution_start":
        // Update fleet dashboard with tool activity
        break;
    }
  }

  private onWorkerDone(workerId: string): void {
    const worker = this.workers.get(workerId);
    if (!worker) return;

    // Update pi-tasks if bound to a task
    if (worker.taskId) {
      store.update(worker.taskId, {
        status: worker.status === "completed" ? "completed" : "pending",
        metadata: { result: worker.lastOutput },
      });
    }

    // Notify orchestrator via pi.sendMessage
    pi.sendMessage({
      customType: "rpc_worker_complete",
      content: [{
        type: "text",
        text: `RPC worker ${workerId} ${worker.status}: ${worker.lastOutput || "(no output)"}`,
      }],
    });
  }

  kill(workerId: string): void {
    const worker = this.workers.get(workerId);
    if (!worker) return;
    this.send(workerId, { type: "abort" });
    setTimeout(() => worker.proc.kill("SIGTERM"), 2000);
    setTimeout(() => worker.proc.kill("SIGKILL"), 7000);
  }

  killAll(): void {
    for (const id of this.workers.keys()) this.kill(id);
  }
}
```

## Tool Registration

```typescript
pi.registerTool({
  name: "rpc_spawn",
  label: "RPC Worker",
  description: "Spawn a headless pi worker for quick parallel tasks. " +
    "Cheaper than spawn-pi (no workspace). Results delivered as messages.",
  parameters: Type.Object({
    prompt: Type.String({ description: "Task prompt" }),
    cwd: Type.Optional(Type.String()),
    model: Type.Optional(Type.String({ description: "Default: claude-haiku-4-5" })),
    task_id: Type.Optional(Type.String({ description: "pi-tasks task ID" })),
    tools: Type.Optional(Type.Array(Type.String(), {
      description: "Allowed tools (default: read,bash,edit,write)"
    })),
  }),
});
```

## Cleanup

On orchestrator `session_shutdown`:

```typescript
pi.on("session_shutdown", async () => {
  rpcPool.killAll();
  // Visible agents: optionally close their workspaces
  for (const agent of fleet.values()) {
    cmuxSafe("close-workspace", "--workspace", agent.workspaceRef);
  }
});
```

