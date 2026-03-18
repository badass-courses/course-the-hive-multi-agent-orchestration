# Explorations

Bun workspace monorepo. Each exploration is a dated, independently runnable workspace that follows a thread through the orchestration spec.

## ⚠️ THE $400 RULE — LLM Loop Cost Safety

**Every LLM-calling loop MUST have a termination condition.** See root `AGENTS.md` for the full rule.

Additional safety for orchestration explorations:
- **Max concurrent agents** — hard cap, default 5. Never spawn unbounded.
- **Agent timeout** — every spawned agent gets a wall-clock deadline
- **Supervisor kill switch** — nudge at 3 min, restart at 5 min, abandon after 2 restarts
- **Token budget per agent** — track cumulative cost, stop when budget is hit

## Structure

```
explorations/
  YYYY-MM-DD-entry-point-direction/
    package.json          # workspace — name, deps, scripts
    README.md             # the trail: entry point, question, breadcrumbs
    src/                  # working code produced during exploration
    ...
```

## Naming convention

```
{date}-{layer}-{pattern}
```

- `layer` — which architecture layer you're exploring (spawn-pi, fleet-dashboard, rpc-bridge, etc.)
- `pattern` — the specific pattern or question

Examples:
- `2026-03-18-spawn-pi-visible-workers`
- `2026-03-19-fleet-dashboard-tui-widget`
- `2026-03-20-rpc-bridge-headless-pool`
- `2026-03-21-cross-session-shared-store`

## Relationship to pi-cmux

The implementation target is `/Users/joel/Code/joelhooks/pi-cmux/cmux.ts`. Explorations prototype features here, then the proven patterns get merged into the extension. Each exploration should end with a clear "what ships" section.

## Relationship to research/

`research/` holds the gist spec (8 files) — the design documents.
`explorations/` holds the **working code** — the actual builds.
`lat.md/` captures **WHY** — design decisions and insights.
