# Feature Specification: CRMScript Language Server

**Feature Branch**: `001-crmscript-language-server`  
**Created**: 2025-10-20  
**Status**: Draft  
**Input**: User description: "Spec for building a CRMScript language server using grammar file and API reference YAML metadata."

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.
  
  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - Author receives real-time syntax feedback (Priority: P1)

CRMScript author opens or edits a `.crmscript` file in an editor and receives immediate
diagnostics (errors/warnings) that reflect grammar correctness and basic semantic issues
like undefined symbols.

**Why this priority**: Immediate feedback is core developer value; without accurate
syntax and semantic diagnostics the language server provides little utility.

**Independent Test**: Open a file containing representative grammar constructs and observe
that reported diagnostics match expected list; fix errors and verify they disappear.

**Acceptance Scenarios**:

1. **Given** a file with a missing semicolon, **When** the user saves, **Then** an error diagnostic is shown at the line end.
2. **Given** a file referencing an undeclared variable, **When** the user types the reference, **Then** an undefined symbol diagnostic appears within 1s.
3. **Given** a file with malformed `foreach` syntax, **When** the user edits the loop, **Then** diagnostics update only lines affected.

---

### User Story 2 - Developer navigates and explores code (Priority: P2)

Developer working in a large CRMScript file can jump to function/struct/variable
definitions, view an outline of symbols, and see hover information (types and signatures).

**Why this priority**: Efficient navigation reduces cognitive load and accelerates maintenance.

**Independent Test**: Provide a file with multiple functions and structs; verify outline lists
them; triggering go-to-definition on an identifier moves cursor to declaration; hover shows type.

**Acceptance Scenarios**:

1. **Given** a function call, **When** requesting definition, **Then** cursor jumps to function declaration line.
2. **Given** a variable reference, **When** hovering, **Then** its inferred type and scope are displayed.
3. **Given** a struct with members, **When** viewing document symbols, **Then** struct and member entries appear hierarchically.

---

### User Story 3 - Intelligent code assistance (Priority: P3)

Developer receives context-aware completion suggestions for keywords, available variables,
functions from current scope and imported API reference, plus semantic token coloring.

**Why this priority**: Enhances productivity after core diagnostics/navigation in place.

**Independent Test**: In a partially typed identifier position invoke completion and verify
suggestions include relevant symbols and exclude out-of-scope items. Verify semantic tokens
classification corresponds to roles.

**Acceptance Scenarios**:

1. **Given** cursor inside a function body after typing a partial variable name, **When** requesting completion, **Then** suggestions list local + enclosing scope variables first.
2. **Given** cursor after typing `struct` and a space, **When** requesting completion, **Then** available struct names appear.
3. **Given** file contains keywords, literals, functions, **When** semantic tokens are requested, **Then** each token category is consistently highlighted.

---

[Add more user stories as needed, each with an assigned priority]

### Edge Cases

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right edge cases.
-->

- Unterminated string literal
- Deeply nested blocks exceeding typical nesting (stress recovery)
- Invalid `foreach` missing `in`
- Duplicate variable declarations in same scope
- Function redeclaration with differing parameter arity
- Accessing struct member that does not exist
- Large file (>5000 lines) performance
- Rapid successive edits before previous parse completes
- Corrupted or malformed API reference YAML (system continues with base features only)
- Memory pressure with >100 open documents (LRU eviction of symbol tables)

## Requirements *(mandatory)*

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right functional requirements.
-->

### Functional Requirements

- **FR-001**: System MUST parse CRMScript source according to provided EBNF grammar (`assets/crmscript-grammar.txt`) with statement-level error recovery.
- **FR-002**: System MUST tokenize input supporting keywords, identifiers, literals, operators, delimiters, postfix operators and array dimensions.
- **FR-003**: System MUST build an internal symbol table tracking scope for variables, functions, structs.
- **FR-004**: System MUST provide diagnostics for syntax errors with precise range and message referencing nearest grammar construct.
- **FR-005**: System MUST provide diagnostics for undefined identifiers, duplicate declarations, and invalid struct member access.
- **FR-006**: System MUST support incremental document synchronization; only re-lex/parse changed regions when feasible. Cancel stale in-flight parse operations when newer document versions arrive; process only the most recent version to ensure UI responsiveness.
- **FR-007**: System MUST supply completion items context-aware to current scope and imported API reference metadata.
- **FR-008**: System MUST expose hover information containing symbol type and signature (for functions) sourced from parsed code or API reference YAML.
- **FR-009**: System MUST implement go-to-definition for variables, functions, and struct members.
- **FR-010**: System MUST produce document symbols outline (functions, structs, variables at top-level, struct members nested).
- **FR-011**: System MUST generate semantic tokens differentiating keywords, identifiers (variable/function/struct), literals, operators.
- **FR-012**: System MUST integrate API reference YAML docs to enrich completion and hover with descriptions.
- **FR-013**: System MUST support pre-compile statements (hash directives) and include statements gracefully (ignored or stub-located until full implementation) while not breaking parsing.
- **FR-014**: System MUST enforce performance target: diagnostic update within <500ms for 1000-line file and <2000ms for 5000-line file on typical developer hardware.
- **FR-015**: System MUST log (structured) request timings and error events (excluding raw source beyond token counts) for observability.
- **FR-016**: System MUST fail gracefully on malformed YAML metadata; continue providing base language features (syntax diagnostics, local scope navigation) while logging YAML load/parse errors and skipping API enrichment until resolved.
- **FR-017**: System MUST allow configuration of max file size threshold for semantic features (fallback to syntax-only when exceeded).
- **FR-018**: System MUST provide a minimal configuration surface (enable/disable semantic tokens, completions source ordering).
- **FR-019**: System MUST emit stable diagnostic codes prefixed `CRMSCRIPT_` for programmatic filtering.
- **FR-020**: System MUST support array type recognition and dimension validation (empty brackets or numeric sizes) per grammar.

### Key Entities *(include if feature involves data)*

- **SourceDocument**: Represents an open CRMScript file; attributes: text content, version, lexed tokens, parse tree, AST, symbol table snapshot.
- **Symbol**: Name, kind (variable/function/struct/member), scope id, type (primitive/struct/array), source range.
- **Scope**: Hierarchical container for symbols; attributes: id, parent, symbol map.
- **Diagnostic**: Code, severity, message, range, related information (optional link to API reference).
- **CompletionEntry**: Label, kind, detail (type/signature), documentation summary, source (local/api), sort key.
- **SemanticToken**: Line, character, length, type, modifiers.
- **ApiReferenceItem**: Extracted from YAML (name, kind, signature, description, members).
- **Config**: Runtime settings (performance thresholds, feature toggles).

## Success Criteria *(mandatory)*

<!--
  ACTION REQUIRED: Define measurable success criteria.
  These must be technology-agnostic and measurable.
-->

### Measurable Outcomes

- **SC-001**: Parsing + diagnostics refresh completes <50ms p95 on 1000-line file (local edits) and <200ms p95 for initial open.
- **SC-002**: Completion request returns suggestions <100ms p95 (no YAML errors) and <150ms p95 (with API enrichment).
- **SC-003**: Undefined symbol diagnostics accuracy ≥99% on curated test corpus (no missed or false positives beyond 1%).
- **SC-004**: Go-to-definition navigates to correct declaration in ≥99% tested references across 200+ links.
- **SC-005**: Hover displays type/signature and first line of doc description for ≥95% symbols with metadata.
- **SC-006**: Memory usage per 1000-line open document ≤4MB incremental overhead (excluding base process) averaged over 10 docs. Process-wide soft limit of 500MB total with LRU eviction of symbol tables beyond 100 open documents.
- **SC-007**: Semantic tokens generation time ≤40ms for 1000-line file.
- **SC-008**: All functional requirements FR-001..FR-020 have passing automated tests before feature considered complete.
- **SC-009**: No crashes on malformed input corpus of 500 invalid test files (0 unhandled exceptions).
- **SC-010**: Logging output includes request id + duration for ≥95% handled LSP requests.

## Assumptions

- API reference YAML follows DocFX metadata fields sufficient to extract `name`, `summary` (or equivalent), example if present, and parameter lists.
- CRMScript files use `.crmscript` extension.
- Performance goals assume commodity laptop (8–16GB RAM, modern CPU 2022+).
- Include directives do not require file system resolution in initial MVP (stubbed) and do not block other diagnostics.
- No multi-file type resolution (semantic checks limited to single document for MVP).
- Language server performs static analysis only; no code execution for type inference or validation (security and complexity constraints).

## Out of Scope

- Advanced refactoring tools (rename, extract function)
- Cross-file dependency analysis and project-wide symbol indexing
- Debugging integration (breakpoints, stepping)
- Formatting rules (code formatter)

## Edge Case Handling Strategy

- Unterminated string: Emit `CRMSCRIPT_UNTERMINATED_STRING` with start token position.
- Deep nesting: If nesting > configured limit (default 64) emit warning `CRMSCRIPT_EXCESSIVE_NESTING`.
- Invalid foreach: Provide recovery by skipping to next `)` and continuing parse.
- Duplicate declaration: First is kept; second emits `CRMSCRIPT_DUPLICATE_DECLARATION`.
- Large file: If size exceeds threshold (default 10k lines) semantic features downgraded to syntax-only (logged).
- Rapid edits: Cancel stale parse operations; process only latest document version; debounce with 40ms minimum interval ensuring responsiveness.

## Dependencies

- Grammar file at `assets/crmscript-grammar.txt` for parser generation reference.
- API YAML files under `assets/crmscript-language/api-reference/` for enrichment.
- LSP host editor implementing standard protocol (e.g., VS Code).

## Risks

- Complexity of full grammar precedence may increase implementation time.
- Malformed YAML could degrade completion performance if not cached/validated.
- Incremental parsing beyond statement boundaries may be non-trivial (fallback full parse may impact performance).

## Clarifications

### Session 2025-10-20

- Q: When the API reference YAML fails to load or parse (corrupted, network timeout, malformed structure), how should the system behave? → A: Continue with base language features only - syntax diagnostics, local scope navigation work; log error and skip API enrichment
- Q: Should the language server execute CRMScript code during analysis (e.g., to infer runtime types or validate logic)? → A: No execution - Perform only static analysis (lexing, parsing, symbol resolution, type annotation from declarations)
- Q: What are the memory limits for the language server process when handling multiple open documents? → A: Process-wide soft limit with LRU eviction - Target 500MB total; evict least-recently-used symbol tables beyond 100 open docs
- Q: When a user makes rapid successive edits (typing quickly), and multiple parse/diagnostic requests are queued, how should the system prioritize them? → A: Cancel stale requests, process only latest - Abort in-flight parsing when newer version arrives; only compute diagnostics for most recent edit
