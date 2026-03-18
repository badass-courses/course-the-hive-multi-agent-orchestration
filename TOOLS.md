# Project Tools

CLI tools available in this project. Use these when working with the knowledge graph, background agents, or course structure.

## Graph CLI

Query and mutate the course knowledge graph.

```bash
# List all nodes with visit status
node src/graph/cli.mjs nodes

# Details for one node (with breadcrumbs)
node src/graph/cli.mjs node spawn-pi

# Pretty print the full graph
node src/graph/cli.mjs print

# Graph statistics
node src/graph/cli.mjs stats

# Companion recommendation (what to explore next)
node src/graph/cli.mjs recommend

# List all edges
node src/graph/cli.mjs edges

# Drop a breadcrumb (decision, connection, surprise, dead-end, secret-candidate, branch-candidate)
node src/graph/cli.mjs breadcrumb spawn-pi decision "Workers auto-discover extensions with PI_CMUX_ROLE=worker guard"

# List breadcrumbs (all or per-node)
node src/graph/cli.mjs breadcrumbs
node src/graph/cli.mjs breadcrumbs spawn-pi

# Mark a node as visited
node src/graph/cli.mjs visit cmux-fabric

# Discover a new candidate node
node src/graph/cli.mjs discover "cost-safety" "The $400 rule — every LLM loop must have a termination condition"

# Connect two nodes
node src/graph/cli.mjs connect spawn-pi prerequisite fleet-visibility "can't monitor what you haven't spawned"

# List secrets and their unlock status
node src/graph/cli.mjs secrets
```

All commands return JSON: `{"ok": true, "result": {...}}` or `{"ok": false, "error": "..."}`.

## Background Agents

Watchdog (Haiku) + Gardener (Sonnet) background agent pair.

```bash
# Start both agents in tmux
node src/graph/agents.mjs start

# Check what's running
node src/graph/agents.mjs status

# Manually send activity to watchdog
node src/graph/agents.mjs signal '{"type":"session_activity","filesWritten":["cmux.ts"]}'

# Stop both agents
node src/graph/agents.mjs stop

# Session lifecycle (used by gremlin extension)
node src/graph/agents.mjs attach    # increment refcount, start if first
node src/graph/agents.mjs detach    # decrement refcount, stop if last

# Read gardener reports (consumes them)
node src/graph/agents.mjs read-reports

# Full cleanup
node src/graph/agents.mjs cleanup
```

## Gremlin Course Tools (via pi extension)

These are pi tools registered by the gremlin extension:

- `course_set_lesson` — set active lesson being built
- `course_log` — log a decision, insight, gotcha, or skill update
- `course_lat_check` — run `lat check` to validate wiki links
- `course_skill_review` — review project skills for gaps

## Directory Layout

| Path | Purpose |
|------|---------|
| `research/` | Spec files (00-OVERVIEW through 07-PATTERNS-STOLEN) |
| `explorations/` | Prototypes and proof-of-concept code |
| `lat.md/` | Design documentation (architecture, build-log, course-design) |
| `content/` | Course lessons (MDX files) |
| `src/graph/` | Knowledge graph engine and CLI |
| `.groom/` | Background agent state (activity, inbox, reports, logs) |
| `.pi/` | Pi extension config, course log, skills |
