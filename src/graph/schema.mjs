/**
 * DataScript schema for The Hive course knowledge graph.
 *
 * Two logical graphs, one runtime:
 * 1. SKOS concept taxonomy — how we organize what we're learning
 * 2. Course mechanics — nodes, edges, secrets, learner state, breadcrumbs
 *
 * Adapted from the-claw's schema for multi-agent orchestration domain.
 */

export const schema = {
  // === SKOS CONCEPT TAXONOMY ===
  "concept/uri":        { ":db/unique": ":db.unique/identity" },
  "concept/prefLabel":  {},
  "concept/altLabel":   { ":db/cardinality": ":db.cardinality/many" },
  "concept/definition": {},
  "concept/scopeNote":  {},
  "concept/broader":    { ":db/valueType": ":db.type/ref" },
  "concept/narrower":   { ":db/valueType": ":db.type/ref", ":db/cardinality": ":db.cardinality/many" },
  "concept/related":    { ":db/valueType": ":db.type/ref", ":db/cardinality": ":db.cardinality/many" },
  "concept/source":     {},       // research/ file reference
  "concept/evidence":   {},       // how exploration proved/disproved this
  "concept/status":     {},       // "candidate" | "canonical" | "deprecated"
  "concept/priorArt":   {},       // which prior art repo proved this

  // === SKOS COLLECTIONS ===
  "collection/uri":       { ":db/unique": ":db.unique/identity" },
  "collection/prefLabel": {},
  "collection/definition":{},
  "collection/member":    { ":db/valueType": ":db.type/ref", ":db/cardinality": ":db.cardinality/many" },

  // === COURSE MECHANICS: NODES ===
  "node/title":       { ":db/unique": ":db.unique/identity" },
  "node/type":        {},  // "spine" | "explorable" | "capstone" | "secret"
  "node/status":      {},  // "seed" | "candidate"
  "node/patterns":    { ":db/cardinality": ":db.cardinality/many" },
  "node/summary":     {},
  "node/layer":       {},  // architecture layer (0-4)
  "node/phase":       {},  // incremental phase (1-5)
  "node/entry-for":   { ":db/cardinality": ":db.cardinality/many" },

  // === COURSE MECHANICS: EDGES ===
  "edge/from":        { ":db/valueType": ":db.type/ref" },
  "edge/to":          { ":db/valueType": ":db.type/ref" },
  "edge/type":        {},  // "prerequisite" | "enhances" | "combines-with" | "unlocks"
  "edge/reason":      {},

  // === COURSE MECHANICS: BRANCHES ===
  "branch/node":      { ":db/valueType": ":db.type/ref" },
  "branch/title":     {},
  "branch/slug":      { ":db/unique": ":db.unique/identity" },
  "branch/summary":   {},

  // === COURSE MECHANICS: SECRETS ===
  "secret/requires":  { ":db/valueType": ":db.type/ref", ":db/cardinality": ":db.cardinality/many" },
  "secret/trigger":   {},  // "combines-with" | "inversion" | "discovery" | "absence"

  // === LEARNER STATE ===
  "visit/node":       { ":db/valueType": ":db.type/ref" },
  "visit/depth":      {},  // "worked" | "completion" | "full"
  "visit/at":         {},
  "visit/branch":     { ":db/valueType": ":db.type/ref" },

  // === EXPLORATION BREADCRUMBS (authoring) ===
  "crumb/type":       {},  // "decision" | "connection" | "surprise" | "dead-end" | "secret-candidate" | "branch-candidate"
  "crumb/node":       { ":db/valueType": ":db.type/ref" },
  "crumb/summary":    {},
  "crumb/at":         {},
};
