/**
 * The Hive Knowledge Graph — DataScript-powered course navigation.
 *
 * Usage:
 *   import { HiveGraph } from './hive-graph.mjs';
 *   const g = HiveGraph.create();              // fresh graph with all course facts
 *   const g2 = g.visit("spawn-pi", "worked");  // learner visits a node
 *   g2.available();                             // what's next?
 *   g2.recommend();                             // companion recommendation
 *   g2.secrets();                               // what secrets are unlockable?
 *   g2.serialize();                             // save to JSON
 *   HiveGraph.load(json);                       // restore from JSON
 */

import datascript from "datascript";
import { schema } from "./schema.mjs";
import { allFacts } from "./facts.mjs";

export class HiveGraph {
  #db;

  constructor(db) {
    this.#db = db;
  }

  /** Create a fresh graph with all course facts loaded. */
  static create() {
    const db = datascript.db_with(datascript.empty_db(schema), allFacts);
    return new HiveGraph(db);
  }

  /** Load from serialized JSON and backfill current facts for schema evolution. */
  static load(json) {
    const data = typeof json === "string" ? JSON.parse(json) : json;
    const db = datascript.db_with(datascript.from_serializable(data), allFacts);
    return new HiveGraph(db);
  }

  /** Serialize to JSON (for persistence). */
  serialize() {
    return datascript.serializable(this.#db);
  }

  /** Raw DataScript query access. */
  q(query, ...inputs) {
    return datascript.q(query, this.#db, ...inputs);
  }

  /** Transact new facts, return new graph (immutable). */
  transact(facts) {
    return new HiveGraph(datascript.db_with(this.#db, facts));
  }

  // ─── LEARNER STATE ───────────────────────────────────────────

  /** Record a node visit. Returns new graph. */
  visit(nodeTitle, depth = "worked") {
    return this.transact([{
      "visit/node": ["node/title", nodeTitle],
      "visit/depth": depth,
      "visit/at": new Date().toISOString(),
    }]);
  }

  /** Record a branch selection. Returns new graph. */
  chooseBranch(branchSlug) {
    return this.transact([{
      "visit/branch": ["branch/slug", branchSlug],
      "visit/at": new Date().toISOString(),
    }]);
  }

  /** Get all visited node titles. */
  visited() {
    return this.q(
      '[:find ?title ?depth :where [?v "visit/node" ?n] [?n "node/title" ?title] [?v "visit/depth" ?depth]]'
    ).map(([title, depth]) => ({ title, depth }));
  }

  /** Set of visited node titles. */
  visitedSet() {
    return new Set(this.visited().map((v) => v.title));
  }

  // ─── NODE QUERIES ────────────────────────────────────────────

  /** All non-secret nodes with their type, summary, and lifecycle status. */
  allNodes(options = {}) {
    const { includeCandidates = false } = options;
    const nodes = this.q(
      '[:find ?title ?type ?summary ?status :where [?e "node/title" ?title] [?e "node/type" ?type] [?e "node/summary" ?summary] [?e "node/status" ?status] [(not= ?type "secret")]]'
    ).map(([title, type, summary, status]) => ({ title, type, summary, status }));

    return includeCandidates ? nodes : nodes.filter((node) => node.status !== "candidate");
  }

  /** Candidate nodes discovered through exploration pressure. */
  frontier() {
    return this.allNodes({ includeCandidates: true }).filter((node) => node.status === "candidate");
  }

  /** Get a single node by title. */
  node(title) {
    const results = this.q(
      '[:find ?type ?summary ?status :in $ ?title :where [?e "node/title" ?title] [?e "node/type" ?type] [?e "node/summary" ?summary] [?e "node/status" ?status]]',
      title
    );
    if (results.length === 0) return null;
    const [type, summary, status] = results[0];
    const patterns = this.q(
      '[:find ?p :in $ ?title :where [?e "node/title" ?title] [?e "node/patterns" ?p]]',
      title
    ).map(([p]) => p).sort((a, b) => a - b);
    const nodeBranches = this.branchesFor(title);

    // Get layer and phase if present (separate queries — DataScript doesn't support get-else with nil default)
    const layerResult = this.q(
      '[:find ?layer :in $ ?title :where [?e "node/title" ?title] [?e "node/layer" ?layer]]',
      title
    );
    const phaseResult = this.q(
      '[:find ?phase :in $ ?title :where [?e "node/title" ?title] [?e "node/phase" ?phase]]',
      title
    );
    const layer = layerResult.length > 0 ? layerResult[0][0] : null;
    const phase = phaseResult.length > 0 ? phaseResult[0][0] : null;

    return { title, type, status, summary, patterns, branches: nodeBranches, layer, phase };
  }

  /** Nodes available to visit (prerequisites satisfied, not yet visited). */
  available() {
    const vs = this.visitedSet();
    return this.allNodes().filter((node) => {
      if (vs.has(node.title)) return false;
      const prereqs = this.prerequisitesFor(node.title);
      return prereqs.every((p) => vs.has(p));
    });
  }

  /** Nodes already visited. */
  completedNodes() {
    const vs = this.visitedSet();
    return this.allNodes().filter((n) => vs.has(n.title));
  }

  /** Nodes locked (prerequisites not met). */
  locked() {
    const vs = this.visitedSet();
    return this.allNodes().filter((node) => {
      if (vs.has(node.title)) return false;
      const prereqs = this.prerequisitesFor(node.title);
      return !prereqs.every((p) => vs.has(p));
    });
  }

  // ─── EDGE QUERIES ────────────────────────────────────────────

  /** Get prerequisite node titles for a given node. */
  prerequisitesFor(nodeTitle) {
    return this.q(
      '[:find ?src :in $ ?title :where [?n "node/title" ?title] [?edge "edge/to" ?n] [?edge "edge/type" "prerequisite"] [?edge "edge/from" ?src-node] [?src-node "node/title" ?src]]',
      nodeTitle
    ).map(([src]) => src);
  }

  /** All outgoing edges from visited nodes. */
  reachableEdges() {
    return this.q(
      `[:find ?from ?type ?to ?reason
        :where
        [?v "visit/node" ?src]
        [?src "node/title" ?from]
        [?edge "edge/from" ?src]
        [?edge "edge/to" ?target]
        [?target "node/title" ?to]
        [?edge "edge/type" ?type]
        [?edge "edge/reason" ?reason]]`
    ).map(([from, type, to, reason]) => ({ from, type, to, reason }));
  }

  /** All edges in the graph. */
  allEdges() {
    return this.q(
      `[:find ?from ?type ?to ?reason
        :where
        [?edge "edge/from" ?src]
        [?edge "edge/to" ?target]
        [?src "node/title" ?from]
        [?target "node/title" ?to]
        [?edge "edge/type" ?type]
        [?edge "edge/reason" ?reason]]`
    ).map(([from, type, to, reason]) => ({ from, type, to, reason }));
  }

  // ─── BRANCH QUERIES ──────────────────────────────────────────

  /** Branches for a specific node. */
  branchesFor(nodeTitle) {
    return this.q(
      '[:find ?slug ?title ?summary :in $ ?node :where [?n "node/title" ?node] [?b "branch/node" ?n] [?b "branch/slug" ?slug] [?b "branch/title" ?title] [?b "branch/summary" ?summary]]',
      nodeTitle
    ).map(([slug, title, summary]) => ({ slug, title, summary }));
  }

  /** All branches the learner has chosen. */
  chosenBranches() {
    return this.q(
      '[:find ?slug ?title :where [?v "visit/branch" ?b] [?b "branch/slug" ?slug] [?b "branch/title" ?title]]'
    ).map(([slug, title]) => ({ slug, title }));
  }

  // ─── SECRET QUERIES ──────────────────────────────────────────

  /** All secrets with their unlock status. */
  secrets() {
    const vs = this.visitedSet();
    const allSecrets = this.q(
      '[:find ?title ?trigger ?summary :where [?s "node/type" "secret"] [?s "node/title" ?title] [?s "secret/trigger" ?trigger] [?s "node/summary" ?summary]]'
    );
    return allSecrets.map(([title, trigger, summary]) => {
      const reqs = this.q(
        '[:find ?req :in $ ?title :where [?s "node/title" ?title] [?s "secret/requires" ?r] [?r "node/title" ?req]]',
        title
      ).map(([r]) => r);
      const unlocked = reqs.every((r) => vs.has(r));
      return { title, trigger, summary, requires: reqs, unlocked };
    });
  }

  /** Only unlockable secrets. */
  unlockableSecrets() {
    return this.secrets().filter((s) => s.unlocked);
  }

  // ─── COMPANION RECOMMENDATIONS ───────────────────────────────

  /** Recommend next nodes based on visited state. */
  recommend() {
    const vs = this.visitedSet();
    if (vs.size === 0) {
      return {
        type: "cold-start",
        nodes: this.allNodes().filter((n) => n.type === "spine"),
        message: "Welcome to The Hive. Start with the spine nodes — they're the foundation everything builds on.",
      };
    }

    const avail = this.available();
    if (avail.length === 0) {
      const unlockable = this.unlockableSecrets();
      if (unlockable.length > 0) {
        return {
          type: "secrets-available",
          seed_saturated: true,
          secrets: unlockable,
          message: "The seed map is saturated. But there are hidden connections to discover...",
        };
      }

      const frontier = this.frontier();
      return {
        type: "seed-saturated",
        frontier,
        message: frontier.length > 0
          ? "Seed map saturated. Frontier candidates show where the graph may grow."
          : "Seed map saturated. The graph stays open-ended.",
      };
    }

    const enhancedFrom = this.q(
      `[:find ?to-title ?to-summary ?reason
        :where
        [?v "visit/node" ?src]
        [?edge "edge/from" ?src]
        [?edge "edge/type" "enhances"]
        [?edge "edge/to" ?target]
        [?target "node/title" ?to-title]
        [?target "node/summary" ?to-summary]
        [?edge "edge/reason" ?reason]
        (not [_ "visit/node" ?target])]`
    ).map(([title, summary, reason]) => ({ title, summary, reason }));

    const spines = avail.filter((n) => n.type === "spine");
    const rest = avail.filter((n) => n.type !== "spine" && !enhancedFrom.some((e) => e.title === n.title));

    return {
      type: "recommendation",
      enhanced: enhancedFrom,
      spines,
      explorable: rest,
      message: enhancedFrom.length > 0
        ? `Based on where you've been: ${enhancedFrom.map((e) => e.title).join(", ")}`
        : `Available: ${avail.map((n) => n.title).join(", ")}`,
    };
  }

  // ─── AUTHORING / EXPLORATION ─────────────────────────────────

  /** Drop a breadcrumb during exploration. Returns new graph. */
  breadcrumb(nodeTitle, type, summary) {
    return this.transact([{
      "crumb/node": ["node/title", nodeTitle],
      "crumb/type": type,
      "crumb/summary": summary,
      "crumb/at": new Date().toISOString(),
    }]);
  }

  /** Discover a new candidate node. */
  discoverNode(title, summary, type = "explorable") {
    return this.transact([{
      "node/title": title,
      "node/type": type,
      "node/status": "candidate",
      "node/summary": summary,
    }]);
  }

  /** Connect two existing nodes with a reason. */
  connectNodes(fromTitle, type, toTitle, reason) {
    return this.transact([{
      "edge/from": ["node/title", fromTitle],
      "edge/to": ["node/title", toTitle],
      "edge/type": type,
      "edge/reason": reason,
    }]);
  }

  /** Get all breadcrumbs for a node. */
  breadcrumbsFor(nodeTitle) {
    return this.q(
      '[:find ?type ?summary ?at :in $ ?title :where [?c "crumb/node" ?n] [?n "node/title" ?title] [?c "crumb/type" ?type] [?c "crumb/summary" ?summary] [?c "crumb/at" ?at]]',
      nodeTitle
    ).map(([type, summary, at]) => ({ type, summary, at }));
  }

  /** All breadcrumbs across the graph. */
  allBreadcrumbs() {
    return this.q(
      '[:find ?node-title ?type ?summary ?at :where [?c "crumb/node" ?n] [?n "node/title" ?node-title] [?c "crumb/type" ?type] [?c "crumb/summary" ?summary] [?c "crumb/at" ?at]]'
    ).map(([node, type, summary, at]) => ({ node, type, summary, at }));
  }

  // ─── STATS ───────────────────────────────────────────────────

  /** Quick stats about the graph. */
  stats() {
    const seedNodes = this.allNodes();
    const frontierNodes = this.frontier();
    const edges = this.allEdges();
    const visits = this.visited().filter((visit) => seedNodes.some((node) => node.title === visit.title));
    const secs = this.secrets();
    const seedCompletion = seedNodes.length > 0 ? `${Math.round((visits.length / seedNodes.length) * 100)}%` : "0%";

    return {
      nodes: seedNodes.length,
      frontier_nodes: frontierNodes.length,
      total_nodes: seedNodes.length + frontierNodes.length,
      edges: edges.length,
      branches: this.q('[:find ?slug :where [?b "branch/slug" ?slug]]').length,
      secrets: { total: secs.length, unlocked: secs.filter((s) => s.unlocked).length },
      visited: visits.length,
      completion: seedCompletion,
      seed_completion: seedCompletion,
      seed_saturated: seedNodes.length > 0 && visits.length >= seedNodes.length,
      open_ended: true,
      datums: datascript.datoms(this.#db, ":eavt").length,
    };
  }

  /** Pretty print the graph state. */
  print() {
    const s = this.stats();
    const vs = this.visitedSet();
    console.log(`\n  🐝 THE HIVE — Course Graph`);
    console.log(`  ${"─".repeat(50)}`);
    console.log(`  Seed nodes: ${s.nodes}  Frontier: ${s.frontier_nodes}  Edges: ${s.edges}  Branches: ${s.branches}`);
    console.log(`  Secrets: ${s.secrets.total} (${s.secrets.unlocked} unlocked)  Open-ended: ${s.open_ended ? "yes" : "no"}`);
    console.log(`  Seed visited: ${s.visited}/${s.nodes} (${s.seed_completion})  Datums: ${s.datums}`);
    console.log(`  ${"─".repeat(50)}`);
    for (const node of this.allNodes({ includeCandidates: true })) {
      const prereqs = this.prerequisitesFor(node.title);
      const prereqsMet = prereqs.every((p) => vs.has(p));
      const status = vs.has(node.title) ? "✓" : prereqsMet ? "→" : "✗";
      const icon = { spine: "🔴", explorable: "🔵", capstone: "👑" }[node.type] || "⚪";
      const candidateTag = node.status === "candidate" ? " [candidate]" : "";
      console.log(`  ${status} ${icon} ${node.title} — ${node.summary}${candidateTag}`);
    }

    const unlockable = this.unlockableSecrets();
    if (unlockable.length > 0) {
      console.log(`  ${"─".repeat(50)}`);
      for (const sec of unlockable) {
        console.log(`  🔓 ${sec.title} — ${sec.summary}`);
      }
    }
    console.log();
  }
}
