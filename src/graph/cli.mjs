#!/usr/bin/env node
/**
 * The Hive graph CLI.
 *
 * Commands:
 *   nodes                              — list all nodes with status
 *   node <title>                       — details for one node
 *   edges                              — list all edges
 *   stats                              — graph statistics
 *   print                              — pretty print full graph
 *   recommend                          — companion recommendation
 *   breadcrumb <node> <type> <summary> — drop a breadcrumb
 *   breadcrumbs [node]                 — list breadcrumbs
 *   discover <title> <summary> [type]  — add a candidate node
 *   connect <from> <type> <to> <reason>— add an edge
 *   secrets                            — list secrets
 */

import { HiveGraph } from "./hive-graph.mjs";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const GRAPH_FILE = join(root, ".groom", "graph.json");

// ── Persistence ──────────────────────────────────────────

function loadGraph() {
  if (existsSync(GRAPH_FILE)) {
    try {
      const json = readFileSync(GRAPH_FILE, "utf-8");
      return HiveGraph.load(json);
    } catch {
      // Corrupted — start fresh
    }
  }
  return HiveGraph.create();
}

function saveGraph(g) {
  mkdirSync(join(root, ".groom"), { recursive: true });
  writeFileSync(GRAPH_FILE, JSON.stringify(g.serialize()));
}

// ── Commands ─────────────────────────────────────────────

const command = process.argv[2];

switch (command) {
  case "nodes": {
    const g = loadGraph();
    const nodes = g.allNodes({ includeCandidates: true });
    const vs = g.visitedSet();
    const result = nodes.map(n => ({
      title: n.title,
      type: n.type,
      status: n.status,
      visited: vs.has(n.title),
      summary: n.summary,
    }));
    console.log(JSON.stringify({ ok: true, result: { nodes: result } }));
    break;
  }

  case "node": {
    const title = process.argv[3];
    if (!title) { console.log(JSON.stringify({ ok: false, error: "Usage: node <title>" })); break; }
    const g = loadGraph();
    const n = g.node(title);
    if (!n) { console.log(JSON.stringify({ ok: false, error: `Node not found: ${title}` })); break; }
    const breadcrumbs = g.breadcrumbsFor(title);
    console.log(JSON.stringify({ ok: true, result: { ...n, breadcrumbs } }));
    break;
  }

  case "edges": {
    const g = loadGraph();
    console.log(JSON.stringify({ ok: true, result: { edges: g.allEdges() } }));
    break;
  }

  case "stats": {
    const g = loadGraph();
    console.log(JSON.stringify({ ok: true, result: g.stats() }));
    break;
  }

  case "print": {
    const g = loadGraph();
    g.print();
    break;
  }

  case "recommend": {
    const g = loadGraph();
    console.log(JSON.stringify({ ok: true, result: g.recommend() }));
    break;
  }

  case "breadcrumb": {
    const [, , , nodeTitle, type, ...rest] = process.argv;
    const summary = rest.join(" ");
    if (!nodeTitle || !type || !summary) {
      console.log(JSON.stringify({ ok: false, error: "Usage: breadcrumb <node> <type> <summary>" }));
      break;
    }
    const validTypes = ["decision", "connection", "surprise", "dead-end", "secret-candidate", "branch-candidate"];
    if (!validTypes.includes(type)) {
      console.log(JSON.stringify({ ok: false, error: `Invalid type. Use: ${validTypes.join(", ")}` }));
      break;
    }
    let g = loadGraph();
    g = g.breadcrumb(nodeTitle, type, summary);
    saveGraph(g);
    console.log(JSON.stringify({ ok: true, result: `Breadcrumb dropped on ${nodeTitle}` }));
    break;
  }

  case "breadcrumbs": {
    const nodeTitle = process.argv[3];
    const g = loadGraph();
    const crumbs = nodeTitle ? g.breadcrumbsFor(nodeTitle) : g.allBreadcrumbs();
    console.log(JSON.stringify({ ok: true, result: { breadcrumbs: crumbs } }));
    break;
  }

  case "discover": {
    const [, , , title, ...rest] = process.argv;
    const summary = rest.join(" ");
    if (!title || !summary) {
      console.log(JSON.stringify({ ok: false, error: "Usage: discover <title> <summary>" }));
      break;
    }
    let g = loadGraph();
    g = g.discoverNode(title, summary);
    saveGraph(g);
    console.log(JSON.stringify({ ok: true, result: `Discovered candidate: ${title}` }));
    break;
  }

  case "connect": {
    const [, , , from, type, to, ...rest] = process.argv;
    const reason = rest.join(" ");
    if (!from || !type || !to || !reason) {
      console.log(JSON.stringify({ ok: false, error: "Usage: connect <from> <type> <to> <reason>" }));
      break;
    }
    let g = loadGraph();
    g = g.connectNodes(from, type, to, reason);
    saveGraph(g);
    console.log(JSON.stringify({ ok: true, result: `Connected ${from} →[${type}]→ ${to}` }));
    break;
  }

  case "visit": {
    const [, , , title, depth] = process.argv;
    if (!title) {
      console.log(JSON.stringify({ ok: false, error: "Usage: visit <node> [depth]" }));
      break;
    }
    let g = loadGraph();
    g = g.visit(title, depth || "worked");
    saveGraph(g);
    console.log(JSON.stringify({ ok: true, result: `Visited ${title} (${depth || "worked"})` }));
    break;
  }

  case "secrets": {
    const g = loadGraph();
    console.log(JSON.stringify({ ok: true, result: { secrets: g.secrets() } }));
    break;
  }

  default:
    console.log(JSON.stringify({
      ok: false,
      error: `Unknown command: ${command || "(none)"}`,
      commands: ["nodes", "node", "edges", "stats", "print", "recommend", "breadcrumb", "breadcrumbs", "discover", "connect", "visit", "secrets"],
    }));
}
