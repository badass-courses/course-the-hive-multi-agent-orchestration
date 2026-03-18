/**
 * The Hive knowledge graph as DataScript-transactable facts.
 *
 * Source of truth. The companion, authoring tools, and agents all
 * load these facts into a DataScript DB and query it.
 *
 * Research references → research/{nn}-*.md
 * Prior art → AGENTS.md (swarm-tools, joelclaw, atproto-agent-network, pi-cmux)
 */

// ─── NODES ───────────────────────────────────────────────────────

export const nodes = [
  {
    ":db/id": "cmux-fabric",
    "node/title": "cmux-fabric",
    "node/type": "spine",
    "node/status": "seed",
    "node/layer": 0,
    "node/summary": "Terminal multiplexer as agent substrate. Workspaces, surfaces, sidebar, notifications.",
    "node/entry-for": [
      "understand the control plane",
      "new to cmux",
      "terminal-based agent orchestration",
    ],
  },
  {
    ":db/id": "pi-runtime",
    "node/title": "pi-runtime",
    "node/type": "spine",
    "node/status": "seed",
    "node/layer": 1,
    "node/summary": "Pi as the agent runtime. Extensions, tools, lifecycle events, RPC mode, sessions.",
    "node/entry-for": [
      "understand pi extension API",
      "build agent tools",
      "new to pi architecture",
    ],
  },
  {
    ":db/id": "spawn-pi",
    "node/title": "spawn-pi",
    "node/type": "spine",
    "node/status": "seed",
    "node/layer": 2,
    "node/phase": 1,
    "node/summary": "Launch visible worker agents in cmux workspaces. The highest-leverage single tool.",
    "node/entry-for": [
      "run multiple agents",
      "delegate work",
      "build multi-agent tools",
    ],
  },
  {
    ":db/id": "fleet-visibility",
    "node/title": "fleet-visibility",
    "node/type": "explorable",
    "node/status": "seed",
    "node/layer": 2,
    "node/phase": 2,
    "node/summary": "Monitor agents across workspaces. Dashboard widget, sidebar sync, attention model.",
    "node/entry-for": [
      "see what agents are doing",
      "build dashboards",
      "agent monitoring",
    ],
  },
  {
    ":db/id": "shared-coordination",
    "node/title": "shared-coordination",
    "node/type": "explorable",
    "node/status": "seed",
    "node/layer": 3,
    "node/phase": 3,
    "node/summary": "Task DAGs, shared stores, file locking, auto-cascade across processes.",
    "node/entry-for": [
      "coordinate multiple agents",
      "build task systems",
      "prevent agent conflicts",
    ],
  },
  {
    ":db/id": "rpc-workers",
    "node/title": "rpc-workers",
    "node/type": "explorable",
    "node/status": "seed",
    "node/layer": 2,
    "node/phase": 4,
    "node/summary": "Headless high-throughput workers via pi --mode rpc. JSON-over-stdin control.",
    "node/entry-for": [
      "run cheap parallel tasks",
      "batch operations",
      "headless agents",
    ],
  },
  {
    ":db/id": "autonomous-orchestration",
    "node/title": "autonomous-orchestration",
    "node/type": "capstone",
    "node/status": "seed",
    "node/layer": 4,
    "node/phase": 5,
    "node/summary": "Supervisor loops, boomerang collapse, LLM monitoring, phase pipelines. Walk away and it steers itself.",
    "node/entry-for": [
      "build autonomous systems",
      "orchestrate without babysitting",
      "the full vision",
    ],
  },
];

// ─── EDGES ───────────────────────────────────────────────────────

export const edges = [
  // Foundation: cmux → pi (the layers)
  { "edge/from": "cmux-fabric", "edge/to": "pi-runtime",
    "edge/type": "prerequisite",
    "edge/reason": "can't run agent runtimes without the terminal fabric" },

  // pi → spawn-pi (can't spawn workers without understanding the runtime)
  { "edge/from": "pi-runtime", "edge/to": "spawn-pi",
    "edge/type": "prerequisite",
    "edge/reason": "spawning agents requires understanding pi's extension API and lifecycle" },

  // spawn-pi enhances everything above it
  { "edge/from": "spawn-pi", "edge/to": "fleet-visibility",
    "edge/type": "enhances",
    "edge/reason": "monitoring makes sense once you have agents to monitor" },
  { "edge/from": "spawn-pi", "edge/to": "shared-coordination",
    "edge/type": "enhances",
    "edge/reason": "coordination becomes necessary with multiple workers" },
  { "edge/from": "spawn-pi", "edge/to": "rpc-workers",
    "edge/type": "enhances",
    "edge/reason": "headless workers are the lightweight complement to visible ones" },

  // Fleet visibility + coordination → autonomous
  { "edge/from": "fleet-visibility", "edge/to": "autonomous-orchestration",
    "edge/type": "prerequisite",
    "edge/reason": "can't automate what you can't see" },
  { "edge/from": "shared-coordination", "edge/to": "autonomous-orchestration",
    "edge/type": "prerequisite",
    "edge/reason": "autonomous orchestration needs a task DAG to drive" },

  // Cross-cutting
  { "edge/from": "rpc-workers", "edge/to": "autonomous-orchestration",
    "edge/type": "enhances",
    "edge/reason": "bulk headless work enables full automation pipelines" },
  { "edge/from": "fleet-visibility", "edge/to": "shared-coordination",
    "edge/type": "combines-with",
    "edge/reason": "dashboard enriched with task context; tasks enriched with agent status" },

  // cmux directly enhances fleet visibility
  { "edge/from": "cmux-fabric", "edge/to": "fleet-visibility",
    "edge/type": "enhances",
    "edge/reason": "sidebar, notifications, read-screen are the raw visibility primitives" },
];

// ─── BRANCHES ────────────────────────────────────────────────────

export const branches = [
  // spawn-pi branches
  { "branch/node": "spawn-pi", "branch/slug": "workspace-spawn",
    "branch/title": "Workspace Spawn",
    "branch/summary": "Each worker gets a full cmux workspace — maximum visibility" },
  { "branch/node": "spawn-pi", "branch/slug": "split-spawn",
    "branch/title": "Split Spawn",
    "branch/summary": "Workers as pane splits — visible side-by-side, same workspace" },
  { "branch/node": "spawn-pi", "branch/slug": "session-resume",
    "branch/title": "Session Resume",
    "branch/summary": "Workers can --continue a previous session for accumulated context" },

  // fleet-visibility branches
  { "branch/node": "fleet-visibility", "branch/slug": "regex-heuristics",
    "branch/title": "Regex Screen Parsing",
    "branch/summary": "Detect agent state from terminal output with pattern matching" },
  { "branch/node": "fleet-visibility", "branch/slug": "llm-classification",
    "branch/title": "LLM Pane Analysis (dmux pattern)",
    "branch/summary": "Send last 50 lines to cheap model for structured state classification" },
  { "branch/node": "fleet-visibility", "branch/slug": "smart-attention",
    "branch/title": "Smart Attention Service",
    "branch/summary": "Armed state, fingerprinting, focus-aware notifications (dmux pattern)" },

  // shared-coordination branches
  { "branch/node": "shared-coordination", "branch/slug": "file-store",
    "branch/title": "File-Backed Task Store",
    "branch/summary": "pi-tasks with file locking — proven, zero dependencies" },
  { "branch/node": "shared-coordination", "branch/slug": "unix-socket",
    "branch/title": "Unix Socket Relay",
    "branch/summary": "Sub-second event relay for real-time coordination" },
  { "branch/node": "shared-coordination", "branch/slug": "file-reservations",
    "branch/title": "File Reservations",
    "branch/summary": "Exclusive file locks prevent multi-worker conflicts (swarm-tools pattern)" },

  // rpc-workers branches
  { "branch/node": "rpc-workers", "branch/slug": "json-stdin",
    "branch/title": "JSON-over-stdin Control",
    "branch/summary": "Direct pi --mode rpc with prompt/steer/abort commands" },
  { "branch/node": "rpc-workers", "branch/slug": "worker-pool",
    "branch/title": "Worker Pool with Routing",
    "branch/summary": "Pool manager routes tasks to idle workers by model/capability" },

  // autonomous-orchestration branches
  { "branch/node": "autonomous-orchestration", "branch/slug": "supervisor-loop",
    "branch/title": "Supervisor Loop",
    "branch/summary": "nudge → restart → abandon escalation ladder for stuck agents" },
  { "branch/node": "autonomous-orchestration", "branch/slug": "boomerang-mode",
    "branch/title": "Boomerang Mode",
    "branch/summary": "Execute-and-collapse for token-efficient workers (pi-boomerang pattern)" },
  { "branch/node": "autonomous-orchestration", "branch/slug": "phase-pipeline",
    "branch/title": "Phase Pipeline",
    "branch/summary": "plan → spawn → monitor → review → complete (pi-coordination pattern)" },
];

// ─── SECRETS ─────────────────────────────────────────────────────

export const secrets = [
  { ":db/id": "the-fork-bomb",
    "node/title": "the-fork-bomb",
    "node/type": "secret",
    "node/status": "seed",
    "node/summary": "Workers spawning workers spawning workers. The most basic multi-agent failure mode.",
    "secret/requires": ["spawn-pi"],
    "secret/trigger": "absence" },

  { ":db/id": "the-gardener",
    "node/title": "the-gardener",
    "node/type": "secret",
    "node/status": "seed",
    "node/summary": "Background agents that curate knowledge while you work. Cheap filter → expensive analysis.",
    "secret/requires": ["spawn-pi", "fleet-visibility"],
    "secret/trigger": "combines-with" },

  { ":db/id": "the-hive-mind",
    "node/title": "the-hive-mind",
    "node/type": "secret",
    "node/status": "seed",
    "node/summary": "Agents that share learned strategies across sessions. swarm-tools insight loop pattern.",
    "secret/requires": ["shared-coordination", "autonomous-orchestration"],
    "secret/trigger": "combines-with" },

  { ":db/id": "headless-is-enough",
    "node/title": "headless-is-enough",
    "node/type": "secret",
    "node/status": "seed",
    "node/summary": "Most tasks don't need visible workspaces. The RPC pool handles 80% of work at 10% cost.",
    "secret/requires": ["rpc-workers"],
    "secret/trigger": "inversion" },

  { ":db/id": "the-empty-dashboard",
    "node/title": "the-empty-dashboard",
    "node/type": "secret",
    "node/status": "seed",
    "node/summary": "Run without monitoring. Watch agents silently corrupt shared state. Best teaching moment.",
    "secret/requires": ["spawn-pi"],
    "secret/trigger": "absence" },
];

// ─── SKOS CONCEPTS ──────────────────────────────────────────────

export const concepts = [
  // --- Broader concepts (the cluster roots) ---
  { ":db/id": "c:terminal-fabric",
    "concept/uri": "hive:concept:terminal-fabric",
    "concept/prefLabel": "Terminal Fabric",
    "concept/altLabel": ["Control Plane", "Workspace Management"],
    "concept/definition": "The terminal multiplexer as the physical substrate for agent orchestration. Every agent lives in a visible, interactive workspace.",
    "concept/status": "canonical" },

  { ":db/id": "c:agent-runtime",
    "concept/uri": "hive:concept:agent-runtime",
    "concept/altLabel": ["Pi Runtime", "Extension API"],
    "concept/prefLabel": "Agent Runtime",
    "concept/definition": "The coding agent as a programmable runtime — extensions, tools, lifecycle events, session management.",
    "concept/status": "canonical" },

  { ":db/id": "c:agent-spawning",
    "concept/uri": "hive:concept:agent-spawning",
    "concept/prefLabel": "Agent Spawning",
    "concept/altLabel": ["Worker Launch", "Fork"],
    "concept/definition": "Creating new agent processes from an orchestrator session. The fundamental multi-agent operation.",
    "concept/status": "canonical" },

  { ":db/id": "c:fleet-monitoring",
    "concept/uri": "hive:concept:fleet-monitoring",
    "concept/prefLabel": "Fleet Monitoring",
    "concept/altLabel": ["Dashboard", "Observability"],
    "concept/definition": "Seeing what all agents are doing from one place. Status, activity, health, cost.",
    "concept/status": "canonical" },

  { ":db/id": "c:multi-agent-coordination",
    "concept/uri": "hive:concept:multi-agent-coordination",
    "concept/prefLabel": "Multi-Agent Coordination",
    "concept/altLabel": ["Shared State", "Task DAG"],
    "concept/definition": "Multiple agents working toward a shared goal through structured task tracking and conflict prevention.",
    "concept/status": "canonical" },

  { ":db/id": "c:autonomous-orchestration",
    "concept/uri": "hive:concept:autonomous-orchestration",
    "concept/prefLabel": "Autonomous Orchestration",
    "concept/altLabel": ["Self-Steering", "Supervisor"],
    "concept/definition": "The orchestrator steers itself — monitoring, recovering, escalating without human intervention.",
    "concept/status": "canonical" },

  // --- Narrower concepts (proven through research/prior art) ---

  { ":db/id": "c:visible-workers",
    "concept/uri": "hive:concept:visible-workers",
    "concept/prefLabel": "Visible Workers",
    "concept/altLabel": ["Workspace Agents", "Observable Agents"],
    "concept/definition": "Agents running in real terminal workspaces you can see, read, and interact with.",
    "concept/scopeNote": "The default. Every agent is visible unless explicitly headless. You can switch to any workspace and take over.",
    "concept/broader": "c:agent-spawning",
    "concept/source": "research/02-SPAWN-PI.md",
    "concept/priorArt": "pi-cmux",
    "concept/status": "canonical" },

  { ":db/id": "c:headless-workers",
    "concept/uri": "hive:concept:headless-workers",
    "concept/prefLabel": "Headless Workers",
    "concept/altLabel": ["RPC Workers", "Background Agents"],
    "concept/definition": "Invisible agents controlled via JSON-over-stdin. No workspace overhead, high throughput.",
    "concept/scopeNote": "For bulk work: lint, format, simple fixes. 20+ concurrent practical vs ~5-8 visible.",
    "concept/broader": "c:agent-spawning",
    "concept/source": "research/04-RPC-BRIDGE.md",
    "concept/status": "canonical" },

  { ":db/id": "c:agent-identity",
    "concept/uri": "hive:concept:agent-identity",
    "concept/prefLabel": "Agent Identity",
    "concept/altLabel": ["UUID Trace", "Agent ID"],
    "concept/definition": "A single key that traces through cmux workspace → pi session → task store → fleet dashboard → completion handler.",
    "concept/broader": "c:agent-spawning",
    "concept/source": "research/01-ARCHITECTURE.md",
    "concept/status": "canonical" },

  { ":db/id": "c:fork-bomb-prevention",
    "concept/uri": "hive:concept:fork-bomb-prevention",
    "concept/prefLabel": "Fork Bomb Prevention",
    "concept/altLabel": ["Worker Mode", "Recursive Spawn Guard"],
    "concept/definition": "Workers can't spawn workers. PI_CMUX_ROLE=worker gates subprocess-spawning features while keeping all visibility.",
    "concept/scopeNote": "Three layers: --no-extensions on helpers, PI_CMUX_CHILD env guard, PI_CMUX_ROLE=worker mode. Belt and suspenders.",
    "concept/broader": "c:agent-spawning",
    "concept/evidence": "Fork bomb post-mortem: cmux extension triggered recursive spawn loop. Three-layer fix now in place.",
    "concept/priorArt": "pi-cmux",
    "concept/status": "canonical" },

  { ":db/id": "c:screen-polling",
    "concept/uri": "hive:concept:screen-polling",
    "concept/prefLabel": "Screen Polling",
    "concept/altLabel": ["read-screen", "Terminal Monitoring"],
    "concept/definition": "Reading terminal output to infer agent state. Crude but effective, no new infrastructure.",
    "concept/broader": "c:fleet-monitoring",
    "concept/source": "research/05-CROSS-SESSION.md",
    "concept/status": "canonical" },

  { ":db/id": "c:llm-pane-analysis",
    "concept/uri": "hive:concept:llm-pane-analysis",
    "concept/prefLabel": "LLM Pane Analysis",
    "concept/altLabel": ["PaneAnalyzer", "Smart State Detection"],
    "concept/definition": "Send terminal content to a cheap model for structured state classification. Replaces brittle regex parsing.",
    "concept/scopeNote": "dmux pattern: parallel model fallback (Promise.any), content-hash cache (5s TTL), request deduplication, two-stage analysis.",
    "concept/broader": "c:fleet-monitoring",
    "concept/source": "research/07-PATTERNS-STOLEN.md",
    "concept/priorArt": "dmux",
    "concept/status": "canonical" },

  { ":db/id": "c:attention-model",
    "concept/uri": "hive:concept:attention-model",
    "concept/prefLabel": "Attention Model",
    "concept/altLabel": ["Smart Attention", "Focus-Aware Notifications"],
    "concept/definition": "Armed state, fingerprinting, focus awareness, baseline suppression. Not just mark-read/mark-unread.",
    "concept/scopeNote": "dmux pattern: panes arm after first 'working' status. Fingerprint deduplication. Three focus levels: fully-focused, same-window, different-window.",
    "concept/broader": "c:fleet-monitoring",
    "concept/source": "research/07-PATTERNS-STOLEN.md",
    "concept/priorArt": "dmux",
    "concept/status": "canonical" },

  { ":db/id": "c:shared-task-store",
    "concept/uri": "hive:concept:shared-task-store",
    "concept/prefLabel": "Shared Task Store",
    "concept/altLabel": ["File-Locked Store", "PI_TASKS"],
    "concept/definition": "Multiple pi sessions coordinating via the same task file with file locking and stale PID detection.",
    "concept/scopeNote": "pi-tasks supports project-scoped stores. PI_TASKS env variable. File locking (O_EXCL + stale PID). The store IS the shared state.",
    "concept/broader": "c:multi-agent-coordination",
    "concept/source": "research/06-TASK-INTEGRATION.md",
    "concept/priorArt": "pi-tasks",
    "concept/status": "canonical" },

  { ":db/id": "c:file-reservations",
    "concept/uri": "hive:concept:file-reservations",
    "concept/prefLabel": "File Reservations",
    "concept/altLabel": ["Exclusive Locks", "swarmmail_reserve"],
    "concept/definition": "Exclusive file locks prevent multi-worker conflicts. A worker reserves files before editing.",
    "concept/broader": "c:multi-agent-coordination",
    "concept/priorArt": "swarm-tools",
    "concept/status": "canonical" },

  { ":db/id": "c:auto-cascade",
    "concept/uri": "hive:concept:auto-cascade",
    "concept/prefLabel": "Auto-Cascade",
    "concept/altLabel": ["Dependency Resolution", "DAG Flow"],
    "concept/definition": "Completed tasks automatically trigger unblocked dependent tasks. The DAG flows without manual intervention.",
    "concept/broader": "c:multi-agent-coordination",
    "concept/source": "research/06-TASK-INTEGRATION.md",
    "concept/priorArt": "pi-tasks",
    "concept/status": "canonical" },

  { ":db/id": "c:model-routing",
    "concept/uri": "hive:concept:model-routing",
    "concept/prefLabel": "Model Routing",
    "concept/altLabel": ["Brain Tiers", "Cost Optimization"],
    "concept/definition": "Cheap for classification/lint, expensive for refactoring/analysis. Match model cost to task complexity.",
    "concept/scopeNote": "Watchdog=haiku. Gardener=opus. RPC workers=haiku. Visible workers=sonnet. Orchestrator=opus.",
    "concept/broader": "c:autonomous-orchestration",
    "concept/status": "canonical" },

  { ":db/id": "c:supervisor-loop",
    "concept/uri": "hive:concept:supervisor-loop",
    "concept/prefLabel": "Supervisor Loop",
    "concept/altLabel": ["Nudge → Restart → Abandon"],
    "concept/definition": "Monitor agent inactivity. Nudge at 3min, restart at 5min, abandon after 2 restarts.",
    "concept/scopeNote": "jido_symphony pattern: polling + dispatch + monitor with exponential backoff, stall detection, continuation retries.",
    "concept/broader": "c:autonomous-orchestration",
    "concept/source": "research/07-PATTERNS-STOLEN.md",
    "concept/priorArt": "jido_symphony",
    "concept/status": "canonical" },

  { ":db/id": "c:boomerang-mode",
    "concept/uri": "hive:concept:boomerang-mode",
    "concept/prefLabel": "Boomerang Mode",
    "concept/altLabel": ["Execute-and-Collapse", "Token Efficiency"],
    "concept/definition": "Run a task autonomously, then collapse the entire exchange into a brief summary via navigateTree.",
    "concept/scopeNote": "pi-boomerang pattern. Workers execute → collapse context → report summary. Template chaining for multi-step pipelines.",
    "concept/broader": "c:autonomous-orchestration",
    "concept/source": "research/07-PATTERNS-STOLEN.md",
    "concept/priorArt": "pi-boomerang",
    "concept/status": "canonical" },

  { ":db/id": "c:cross-session-relay",
    "concept/uri": "hive:concept:cross-session-relay",
    "concept/prefLabel": "Cross-Session Relay",
    "concept/altLabel": ["cmux send/read", "Event Relay"],
    "concept/definition": "How agents in different workspaces communicate. cmux send/read-screen, shared task store, or Unix socket.",
    "concept/scopeNote": "Three mechanisms: cmux as message bus (simplest), shared task store (already built), Unix socket (highest throughput).",
    "concept/broader": "c:multi-agent-coordination",
    "concept/source": "research/05-CROSS-SESSION.md",
    "concept/status": "canonical" },

  { ":db/id": "c:watchdog-gardener",
    "concept/uri": "hive:concept:watchdog-gardener",
    "concept/prefLabel": "Watchdog → Gardener",
    "concept/altLabel": ["Cheap Filter → Expensive Analysis", "Background Agent Pair"],
    "concept/definition": "A cheap model classifies events. When significant, it signals an expensive model for deep analysis. The proven background agent pattern.",
    "concept/scopeNote": "The-claw pattern: Haiku classifies activity → signals Opus for lat.md curation. Snapshot-before-process, inbox decoupling, cooldown timer, safe fallback.",
    "concept/broader": "c:model-routing",
    "concept/priorArt": "course-the-claw",
    "concept/evidence": "Three iterations of output parsing protocol. v3: text markers (SIGNAL:YES/NO) with defensive fallback.",
    "concept/status": "canonical" },

  { ":db/id": "c:phase-pipeline",
    "concept/uri": "hive:concept:phase-pipeline",
    "concept/prefLabel": "Phase Pipeline",
    "concept/altLabel": ["Workflow Phases", "Orchestration Stages"],
    "concept/definition": "plan → spawn → monitor → review → complete. Each phase is a distinct stage with different agent roles.",
    "concept/scopeNote": "pi-coordination pattern. Coordinator spawns workers from task queue, priority-aware. Workers run in parallel with dependency resolution.",
    "concept/broader": "c:autonomous-orchestration",
    "concept/source": "research/07-PATTERNS-STOLEN.md",
    "concept/priorArt": "pi-coordination",
    "concept/status": "canonical" },
];

// ─── SKOS COLLECTIONS ──────────────────────────────────────────

export const collections = [
  { "collection/uri": "hive:collection:foundation",
    "collection/prefLabel": "Foundation Concepts",
    "collection/definition": "Core concepts every learner encounters first.",
    "collection/member": ["c:terminal-fabric", "c:agent-runtime", "c:visible-workers", "c:agent-identity", "c:fork-bomb-prevention"] },

  { "collection/uri": "hive:collection:monitoring",
    "collection/prefLabel": "Monitoring & Visibility",
    "collection/definition": "How you see what agents are doing.",
    "collection/member": ["c:screen-polling", "c:llm-pane-analysis", "c:attention-model", "c:fleet-monitoring"] },

  { "collection/uri": "hive:collection:coordination",
    "collection/prefLabel": "Coordination Patterns",
    "collection/definition": "How multiple agents work together without conflicts.",
    "collection/member": ["c:shared-task-store", "c:file-reservations", "c:auto-cascade", "c:cross-session-relay"] },

  { "collection/uri": "hive:collection:efficiency",
    "collection/prefLabel": "Cost & Efficiency",
    "collection/definition": "Patterns that minimize cost while maximizing throughput.",
    "collection/member": ["c:headless-workers", "c:model-routing", "c:boomerang-mode", "c:watchdog-gardener"] },

  { "collection/uri": "hive:collection:autonomous",
    "collection/prefLabel": "Autonomous Operation",
    "collection/definition": "Patterns for self-steering orchestration.",
    "collection/member": ["c:supervisor-loop", "c:phase-pipeline", "c:auto-cascade"] },

  { "collection/uri": "hive:collection:prior-art",
    "collection/prefLabel": "Proven by Prior Art",
    "collection/definition": "Patterns already proven in Joel's repos.",
    "collection/member": ["c:fork-bomb-prevention", "c:llm-pane-analysis", "c:attention-model", "c:file-reservations", "c:supervisor-loop", "c:boomerang-mode", "c:watchdog-gardener", "c:phase-pipeline"] },
];

// ─── ALL FACTS ───────────────────────────────────────────────────

export const allFacts = [...nodes, ...edges, ...branches, ...secrets, ...concepts, ...collections];
