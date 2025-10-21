<!-- Sync Impact Report
Version change: (none) → 1.0.0
Modified principles: (initial adoption)
Added sections: Technical Constraints; Development Workflow & Quality Gates
Removed sections: None
Templates requiring updates:
 - .specify/templates/plan-template.md (✅ updated)
 - .specify/templates/spec-template.md (✅ updated)
 - .specify/templates/tasks-template.md (✅ updated)
Follow-up TODOs: None (all placeholders resolved). If historical ratification date differs from today, amend RATIFICATION_DATE.
-->

# CRMScript Language Server Constitution
<!-- Project governance & non-negotiable engineering standards -->

## Core Principles

### I. Grammar Fidelity & Deterministic Parsing

The language server MUST implement the published CRMScript EBNF verbatim: every rule
in `assets/crmscript-grammar.txt` is represented in lexer + parser + AST. Any divergence
requires an explicit migration note and MINOR (or MAJOR if breaking) version bump.
Error tolerance MUST preserve maximal valid subtree: on malformed input the parser
recovers at statement boundaries; it MUST never invent symbols. Test coverage MUST
include positive + negative cases per production rule. Rationale: Ensures tooling
trustworthiness and predictable editor behavior.

### II. Incremental Performance & Responsiveness

Document synchronization MUST be incremental (LSP textDocument/didChange with
`Incremental` change tracking). Reparse MUST be line- or range-scoped when possible;
global reparse only on structural edits (e.g., braces affecting block nesting).
Per-keystroke processing target <50ms p95 for median file (≤1000 lines). Performance
regressions MUST trigger a blocking review. Caching (AST + symbol table) MUST be
scope-granular (file-level + function-level) and invalidated precisely. Rationale:
Keeps editing fluid and enables real-time assistance features.

### III. Test-First & Deterministic Diagnostics (NON-NEGOTIABLE)

All new grammar rules, semantic checks, and LSP features MUST have failing tests
before implementation (Red-Green-Refactor). Diagnostics MUST be reproducible: same
input → same output ordering & codes. Test suites: unit (lexer, parser, semantic),
integration (LSP round trips), snapshot (complex code samples). No feature merges
without all related tests green. Coverage goal: ≥90% parser & semantic modules.
Rationale: Prevents silent regressions and stabilizes developer experience.

### IV. Semantic Accuracy & Scope Integrity

Symbol resolution MUST respect block/function/struct scopes. Undefined references,
duplicate declarations, and type mismatches MUST surface as typed diagnostics with
machine-stable codes (e.g., `CRMSCRIPT_UNDEFINED_SYMBOL`). Type system MUST handle
primitive types, arrays (dimension validation), and struct member access chains.
Rationale: Accurate semantic model underpins completion, hover, and navigation.

### V. Observability, Simplicity & Extensibility

Structured logging (JSON) MUST exist for lifecycle events (init, parse cycle, request
timings, errors). Logs MUST exclude user source content beyond snippet hashes for
privacy. Public APIs (extension activation entrypoint, server initialization) MUST
remain minimal—no premature abstractions (YAGNI). Extension points (future plugins)
MUST rely on documented, stable AST + symbol interfaces. Complexity justification
table required if adding new cross-cutting subsystem. Rationale: Enables
maintainability, aids debugging, avoids architectural drift.

## Technical Constraints

Supported Runtime: Node.js LTS ≥18. TypeScript strict mode MUST be enabled.
Dependencies: Parser MUST use Chevrotain (or justified alternative with MAJOR bump).
No native modules without prior review. Memory target: steady-state <200MB for 50 open
average-sized documents. All diagnostics codes prefixed `CRMSCRIPT_`. Semantic tokens
MUST use LSP standard legend; custom token types require spec addition.

## Development Workflow & Quality Gates

Branch Naming: `feature/<short-description>` or `fix/<issue-id>`.
Pre-Merge Gates: (1) Lint & type check PASS, (2) All tests green, (3) Constitution
principle checklist in PR description confirmed, (4) Performance smoke (<50ms p95)
verified on sample corpus, (5) No TODOs left except documented follow-ups.
Review: At least one maintainer signs off on grammar fidelity & semantic impacts.
Release: Semantic Versioning (see Governance). CI MUST publish VSIX & npm package
artifacts (if distribution needed) only on tagged commits.

## Governance

Authority: This constitution supersedes ad hoc practices. Amendments require PR with
section diff, rationale, and impact analysis (templates updated). Versioning:
MAJOR → breaking grammar or API changes or removal/redefinition of principles.
MINOR → new principle, new LSP capability, expanded semantic checks.
PATCH → wording clarifications, logging tweaks, non-functional improvements.
`LAST_AMENDED_DATE` set to amendment merge date. Compliance Review: monthly audit of
random 5 PRs; publish findings/log anomalies. Violations MUST be fixed before next
release. Migration docs required for MAJOR changes.

**Version**: 1.0.0 | **Ratified**: 2025-10-20 | **Last Amended**: 2025-10-20
