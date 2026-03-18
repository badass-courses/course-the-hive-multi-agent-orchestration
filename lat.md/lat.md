This directory is the knowledge graph for the The Hive: Multi-Agent Orchestration course project. It captures source material, architecture, course design, and the build log.

Managed by [lat.md](https://www.npmjs.com/package/lat.md). Install with `npm i -g lat.md` and run `lat --help`.

- [[source-material]] — The gist spec, prior art repos, existing pi-cmux implementation
- [[architecture]] — 5-layer stack: cmux → pi → cmux extension → pi-tasks → orchestrator
- [[course-design]] — Course structure, outline, scaffolding strategy, the causal chain
- [[build-log]] — Design decisions and insights (the garden, not a raw log)
- [[agent-team]] — Watchdog + Gardener background agents, knowledge graph engine

## Implementation Target

The pi-cmux extension at `/Users/joel/Code/joelhooks/pi-cmux/cmux.ts` is the implementation target. Course explorations prototype features that eventually land in that extension.

## Companion Skill

The companion lives at `companion/SKILL.md`. It starts minimal and grows as the course is built. See [[course-design#The Skill IS the Course]].

## Research

Raw source material lives in `research/`. The 8-file gist spec is the primary input — it gets mined, compressed, and restructured into lessons.
