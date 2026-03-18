# Exploration: spawn-pi — Visible Worker Agents

**Entry point**: research/02-SPAWN-PI.md — the highest-leverage addition
**Question**: Can we spawn a real pi session in a cmux workspace from a single tool call, track it, and read its output?
**Date**: 2026-03-18

## The Premise

The gist spec describes `spawn_pi` as the highest-leverage tool. One tool call should:
1. Create a new cmux workspace (or split)
2. Launch a pi session with a specific prompt, model, and cwd
3. Register the agent in a fleet tracker
4. Return an agent ID that can be used to read/send/kill

This exploration prototypes the core spawn → track → read cycle before integrating it into the full pi-cmux extension.

## Prior Art Crossover

- **swarm-tools**: `swarm_decompose()` → `swarm_subtask_prompt()` → spawn worker. We're replacing OpenCode subprocesses with cmux workspaces.
- **joelclaw**: `@joelclaw/agent-execution` contract — request/result types, lifecycle states, sandbox isolation. We borrow the contract pattern.
- **atproto-agent-network**: Durable Object per agent, alarm-driven loop. Our workspace per agent, polling-driven monitor.
- **the-claw**: `tmux-dungeon` exploration used tmux panes as game surfaces. cmux workspaces are the same concept, more capable.
- **pi-coordination** (nicobailon): Subprocess vs SDK worker modes. We start with subprocess (cmux workspace), keep SDK as future option.

## Key Questions

1. What's the minimum viable `spawn_pi` that works today?
2. How do we detect when a spawned agent is idle vs. working?
3. What's the right polling interval for fleet monitoring?
4. How do we handle the fork-bomb risk when workers load the cmux extension?

## Running

```bash
# TBD — this exploration is a stub
bun run start
```

## Breadcrumbs

*(Populated during exploration)*
