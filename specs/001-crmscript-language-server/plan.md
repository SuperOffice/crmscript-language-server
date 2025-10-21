# Implementation Plan: CRMScript Language Server

**Branch**: `001-crmscript-language-server` | **Date**: 2025-10-20 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/001-crmscript-language-server/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Build a Language Server Protocol (LSP) implementation for CRMScript that provides real-time syntax/semantic diagnostics, code navigation (go-to-definition, document symbols), intelligent completions enriched from API reference YAML, hover information, and semantic token classification. The server parses CRMScript source according to the provided EBNF grammar with statement-level error recovery, builds symbol tables for scope tracking, and performs static analysis (no code execution). Performance targets: <50ms p95 parse/diagnostic for 1000-line files, <100ms p95 completions, <500MB memory for 100 open documents with LRU eviction.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode) / Node.js LTS ≥18  
**Primary Dependencies**: Chevrotain 10.x (parser generator), vscode-languageserver 9.x (LSP protocol), vscode-languageserver-textdocument (document sync), js-yaml (API reference parsing)  
**Storage**: In-memory (AST, symbol tables, parsed YAML cache); no persistent storage  
**Testing**: Jest 29.x with ts-jest, coverage target ≥90% for parser & semantic modules  
**Target Platform**: VS Code extension host (Node.js runtime); protocol-compatible with any LSP client  
**Project Type**: Single TypeScript project (language server + VS Code extension wrapper)  
**Performance Goals**: <50ms p95 parse/diagnostic (1000-line file), <100ms p95 completions, <40ms semantic tokens, <200ms initial file open  
**Constraints**: <500MB process memory (100 docs with LRU eviction), <200MB steady-state (50 docs), cancel stale parse requests on rapid edits, static analysis only (no code execution)  
**Scale/Scope**: Single-file analysis (no cross-file resolution in MVP), 20 functional requirements (FR-001..FR-020), 10 success criteria (SC-001..SC-010), support 64-level nesting max, 10k line file threshold for semantic downgrade

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Principle I: Grammar Fidelity & Deterministic Parsing
- ✅ **PASS**: Grammar file `assets/crmscript-grammar.txt` exists and will be implemented verbatim in Chevrotain parser
- ✅ **PASS**: Parser includes statement-level error recovery (FR-001)
- ✅ **PASS**: Test coverage includes positive + negative cases per production (FR-004, SC-008 requires 100% FR test coverage)
- ✅ **PASS**: Diagnostics are reproducible with stable codes (FR-019: CRMSCRIPT_ prefix)

### Principle II: Incremental Performance & Responsiveness
- ✅ **PASS**: LSP didChange with incremental sync (FR-006)
- ✅ **PASS**: Per-keystroke target <50ms p95 for 1000-line files (SC-001)
- ✅ **PASS**: Caching strategy: AST + symbol table invalidation on document changes
- ✅ **PASS**: Cancel stale parse requests on rapid edits (clarification confirmed)

### Principle III: Test-First & Deterministic Diagnostics
- ✅ **PASS**: Test-first workflow mandated (Constitution Principle III)
- ✅ **PASS**: Comprehensive test suites planned: lexer, parser, diagnostics, symbols, logger (already 97/98 tests passing)
- ✅ **PASS**: Coverage goal ≥90% parser & semantic modules (SC-008)
- ✅ **PASS**: Deterministic diagnostics with stable codes (FR-019)

### Principle IV: Semantic Accuracy & Scope Integrity
- ✅ **PASS**: Symbol table with block/function/struct scopes (FR-003)
- ✅ **PASS**: Undefined references, duplicates, type mismatches tracked (FR-005)
- ✅ **PASS**: Array dimension validation (FR-020)
- ✅ **PASS**: Stable diagnostic codes with CRMSCRIPT_ prefix (FR-019)

### Principle V: Observability, Simplicity & Extensibility
- ✅ **PASS**: Structured JSON logging for lifecycle events (FR-015, SC-010)
- ✅ **PASS**: Logs exclude user source content beyond token counts (FR-015)
- ✅ **PASS**: Minimal public APIs, no premature abstractions (single-project architecture)
- ✅ **PASS**: Stable AST + symbol interfaces for future extensibility

### Technical Constraints
- ✅ **PASS**: Node.js LTS ≥18 (specified in technical context)
- ✅ **PASS**: TypeScript strict mode (specified in technical context)
- ✅ **PASS**: Chevrotain parser (downgraded to v10 for CommonJS compatibility, justified by Jest test compatibility)
- ✅ **PASS**: Memory target <200MB for 50 docs (SC-006: 500MB for 100 docs with LRU)
- ✅ **PASS**: Diagnostic codes prefixed CRMSCRIPT_ (FR-019)
- ✅ **PASS**: LSP standard semantic tokens legend (FR-011)

### Development Workflow & Quality Gates
- ✅ **PASS**: Pre-merge gates align with constitution (lint, type check, all tests green, <50ms p95 verified)
- ✅ **PASS**: Constitution checklist in PR description will be required
- ✅ **PASS**: Performance smoke test on sample corpus required before merge

**GATE STATUS**: ✅ **ALL PASS** - Proceed to Phase 0 Research

## Project Structure

### Documentation (this feature)

```
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

**Selected Architecture**: Single Project (language server only)

```
crmscript-language-server/
├── src/
│   ├── parser/           # Chevrotain lexer & parser implementation
│   │   ├── lexer.ts      # Token definitions, lexer rules
│   │   ├── parser.ts     # Grammar productions, CST builder
│   │   └── index.ts      # Public parser API
│   ├── semantic/         # Semantic analysis & diagnostics
│   │   ├── symbol-table.ts  # Scope tracking, symbol resolution
│   │   ├── diagnostics.ts   # Error/warning generation
│   │   └── index.ts
│   ├── lsp/              # LSP protocol implementation
│   │   ├── server.ts     # Language server lifecycle
│   │   ├── handlers.ts   # LSP request handlers
│   │   └── index.ts
│   └── utils/            # Shared utilities
│       ├── logger.ts     # Structured JSON logging
│       └── config.ts     # Configuration management
├── tests/                # Test suites (Jest)
│   ├── lexer/            # Lexer tests
│   ├── parser/           # Parser tests (97/98 passing)
│   ├── semantic/         # Semantic analysis tests
│   └── lsp/              # LSP integration tests
├── assets/               # Static resources
│   └── crmscript-grammar.txt  # Source grammar specification
├── dist/                 # Compiled output (TypeScript build)
├── coverage/             # Test coverage reports
├── package.json          # Dependencies & scripts
├── tsconfig.json         # TypeScript configuration (strict mode)
└── jest.config.cjs       # Jest configuration (CommonJS)
```

**Build & Deployment**:
- Build Tool: TypeScript compiler (tsc) targeting Node.js ≥18
- Test Runner: Jest 29.x with ts-jest transformer
- Entry Point: `src/lsp/server.ts` (language server process)
- Deployment Target: VS Code extension (separate extension host process)

## Complexity Tracking

*Fill ONLY if Constitution Check has violations that must be justified*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., 4th project] | [current need] | [why 3 projects insufficient] |
| [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |

