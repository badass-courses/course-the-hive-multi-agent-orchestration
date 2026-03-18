# Patterns Stolen from the Wild

> What we found digging through dmux, pi-coordination, pi-boomerang,
> jido_symphony, pi-verbosity-control, executor, and nicobailon's catalog.

## 1. LLM-Based Pane State Detection (dmux)

dmux's `PaneAnalyzer` is the pattern we need for fleet monitoring. Instead
of fragile regex parsing of terminal output, it captures the last 50 lines
of a pane and sends them to a cheap LLM (Gemini Flash / GPT-4o-mini via
OpenRouter) to classify the state:

```typescript
type PaneState = 'option_dialog' | 'open_prompt' | 'in_progress';
```

**Key details:**
- **Parallel model fallback** — races Gemini Flash, Grok, GPT-4o-mini via
  `Promise.any()`. First success wins. Typical latency <1s.
- **Content-hash cache** — MD5 of captured content → cached result (5s TTL).
  Identical screen = skip the API call entirely.
- **Request deduplication** — if an analysis is already in-flight for a pane,
  concurrent requests share the same Promise.
- **Two-stage analysis** — Stage 1 determines state (20 tokens). Stage 2
  extracts details only if needed: options for dialogs (360 tokens), summary
  for idle agents (180 tokens).
- **Autopilot** — when an option dialog is detected and the first option has
  no risk (`potentialHarm.hasRisk === false`), auto-sends the accept key.

**What we steal:** The fleet dashboard should use this pattern instead of
regex-based screen parsing. When a worker goes idle, the analyzer extracts
a summary for the dashboard and notification. When it detects a dialog, the
orchestrator can auto-accept or escalate to the user.

## 2. Smart Attention Service (dmux)

dmux's `DmuxAttentionService` has a much better attention model than our
simple mark-read/mark-unread:

- **Armed state** — panes only generate notifications after at least one
  `working` status is observed. Prevents startup noise.
- **Fingerprinting** — each attention event gets a fingerprint
  (`${status}:${title}:${body}`). Same fingerprint = don't re-notify.
- **Focus awareness** — three surfaces: `fully-focused` (skip notification),
  `same-window` (flash attention), `different-window` (native notification).
- **Baseline suppression** — first idle state after pane creation is stored
  as baseline, not notified. Only changes from baseline trigger attention.

**What we steal:** Replace our `mark-unread`/`mark-read` toggle with a proper
attention service that tracks per-agent armed/baseline/fingerprint state.

## 3. Full Multi-Agent Coordination (pi-coordination)

nicobailon's `pi-coordination` is a complete orchestration system already
built for pi. Key architectural ideas:

### Task Queue Model
```typescript
interface Task {
  id: string;           // TASK-XX or TASK-XX.Y (subtasks)
  priority: number;     // P0-P3
  status: TaskStatus;   // pending → claimed → complete/failed
  files?: string[];     // file reservations
  dependsOn?: string[];
  claimedBy?: string;   // worker ID
}
```

### Phase Pipeline
```
[validate] → [coordinator] → [workers] → [integration] → [review] → [fixes] → [complete]
```

Each phase is a distinct stage. The coordinator spawns workers from the task
queue, priority-aware. Workers run in parallel with dependency resolution.

### Agent Roles
- **Coordinator** (opus) — manages workflow, spawns workers
- **Workers** (sonnet) — execute tasks, one per agent
- **Reviewer** (opus) — code review after all workers complete
- **Scout** — codebase analysis for planning
- **Planner** — creates task specs from prose

### Worker Self-Review
Workers run a "fresh eyes" review pass before marking complete. Up to 5
cycles. Only proceeds when "No issues found." is returned.

### Smart Auto-Continue
When a worker fails, the system loads the previous attempt's context and
builds a continuation prompt: "Don't redo X, fix Y at line Z."

### Supervisor Loop
Monitors worker inactivity:
- **Nudge** at 3 min → "wrap it up"
- **Restart** at 5 min → kill + respawn with context
- **Abandon** after 2 restarts → mark task failed

### A2A Messaging
Workers communicate via typed messages:
- `agent_chat` — send/receive/broadcast/escalate
- `agent_sync` — contract synchronization (provide/need interfaces)
- `agent_work` — lifecycle (complete, step, add task, deviation)
- `file_reservations` — acquire/release/check file locks

### SDK vs Subprocess Workers
Two modes: subprocess (separate pi process, default) or SDK (in-process via
`createAgentSession()`). SDK mode enables steering mid-flight but shares
process (crash = everything crashes).

**What we steal:**
- The task queue + dependency resolution model is more mature than pi-tasks
- File reservations prevent multi-worker conflicts
- Supervisor loop pattern for stuck agent recovery
- The phase pipeline concept for structuring orchestration
- A2A messaging as an alternative to cmux send/read-screen
- Worker context persistence for crash recovery

## 4. Boomerang: Execute-and-Collapse (pi-boomerang)

The `/boomerang` pattern: run a task autonomously, then collapse the entire
exchange into a brief summary using `navigateTree`. The summary preserves
WHAT was done without the step-by-step details.

**Key mechanism:**
```typescript
// Before boomerang
pi.on("before_agent_start", async (event, ctx) => {
  // Inject "BOOMERANG MODE ACTIVE" into system prompt
  // Agent works fully autonomous (no clarifying questions)
});

// After boomerang
pi.on("agent_end", async (_event, ctx) => {
  // Collapse via navigateTree back to anchor point
  await commandCtx.navigateTree(targetId, { summarize: true });
});

// Custom summary via session_before_tree
pi.on("session_before_tree", async (event) => {
  // Generate structured summary from entries
  // Files read, files written, commands run, outcome
  return { summary: { summary: generatedSummary } };
});
```

**Template chaining:**
```
/boomerang /lint-fix -> /test-fix -> /commit -- "auth module"
```

Each step can specify a different model and skill via frontmatter.

**What we steal:**
- Workers should use the boomerang pattern — execute task, collapse context
- Template chaining for multi-step worker pipelines
- The `session_before_tree` hook for custom collapse summaries
- Model/skill switching per phase

## 5. Orchestrator GenServer Pattern (jido_symphony)

Elixir OTP patterns translated to our domain:

- **Polling loop with backoff** — orchestrator polls issue tracker periodically,
  dispatches to available slots
- **Process monitoring** — `Process.monitor(pid)` equivalent: track spawned
  workers, handle crashes via `:DOWN` messages
- **Token accounting** — cumulative delta tracking across sessions with
  last-reported watermarks
- **Stall detection** — if no codex activity for N ms, restart with backoff
- **Rate limit handling** — extract and track rate limits from API responses
- **Issue lifecycle** — claim → dispatch → monitor → complete/retry with
  exponential backoff and continuation retries

**What we steal:**
- The polling + dispatch + monitor loop is exactly what our fleet manager needs
- Token delta tracking (not absolute) for accurate cost across retries
- Stall detection via last activity timestamp
- Continuation retries (different from failure retries)

## 6. Provider Request Mutation (pi-verbosity-control)

The `before_provider_request` hook can mutate the API payload before it's
sent. This is useful for:
- Injecting worker-specific parameters
- Overriding model behavior for specific agents
- Adding metadata for observability

## 7. Architectural Synthesis: What the cmux Rig Should Look Like

Combining patterns from all repos, the ideal architecture is:

```
┌─ cmux Control Plane ─────────────────────────────────────────────┐
│                                                                   │
│  ┌─ Orchestrator (pi, opus) ──────────────────────────────────┐  │
│  │                                                             │  │
│  │  pi-coordination-style phase pipeline:                      │  │
│  │  [plan] → [spawn] → [monitor] → [review] → [complete]      │  │
│  │                                                             │  │
│  │  pi-tasks task queue with P0-P3 priorities + deps           │  │
│  │                                                             │  │
│  │  Fleet manager (jido_symphony polling pattern):             │  │
│  │    - spawn workers into cmux workspaces                     │  │
│  │    - monitor via dmux-style PaneAnalyzer                    │  │
│  │    - supervisor: nudge → restart → abandon                  │  │
│  │    - smart attention (armed/fingerprint/focus-aware)         │  │
│  │                                                             │  │
│  │  Dashboard widget showing all agents + task progress         │  │
│  │                                                             │  │
│  └─────────────────────────────────────────────────────────────┘  │
│                                                                   │
│  ┌─ Workers (cmux workspaces, visible) ──────────────────────┐   │
│  │                                                            │   │
│  │  Each worker loads pi-cmux (standalone package):            │   │
│  │    - sidebar status + notifications (visibility)            │   │
│  │    - tool activity reporting                                │   │
│  │    - mark-read/unread attention cycle                       │   │
│  │                                                            │   │
│  │  Boomerang mode for token efficiency:                       │   │
│  │    - execute task → collapse context → report summary       │   │
│  │                                                            │   │
│  │  A2A via shared task store (pi-tasks file locking):         │   │
│  │    - claim tasks, report progress, mark complete            │   │
│  │    - file reservations for conflict prevention              │   │
│  │                                                            │   │
│  │  Self-review before completion (pi-coordination pattern)    │   │
│  │                                                            │   │
│  └────────────────────────────────────────────────────────────┘   │
│                                                                   │
│  ┌─ RPC Pool (headless, high-throughput) ────────────────────┐   │
│  │  pi --mode rpc workers for lint, format, simple fixes      │   │
│  │  JSON-over-stdin control, no workspace overhead             │   │
│  └────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────┘
```

The key insight from pi-coordination: **the orchestrator itself is an agent
with tools**, not a script. It has `spawn_workers`, `check_status`,
`broadcast`, `escalate_to_user` as LLM-callable tools. The LLM decides
when to spawn more workers, when to intervene, when to escalate.

The key insight from dmux: **status detection should be LLM-based**, not
regex. Screen content → cheap model → structured state. This handles the
infinite variety of terminal output without brittle pattern matching.

The key insight from boomerang: **token efficiency is critical for workers**.
Execute-and-collapse keeps context windows manageable across many tasks.

The key insight from jido_symphony: **the polling/dispatch/monitor loop is
battle-tested** with proper retry backoff, stall detection, and rate limiting.
Don't reinvent — translate to TypeScript.

