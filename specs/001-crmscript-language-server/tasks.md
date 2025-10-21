# Tasks: CRMScript Language Server

**Input**: Design documents from `/specs/001-crmscript-language-server/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/lsp-protocol.md, quickstart.md

**Tests**: Test tasks are included per Constitution Principle III (Test-First) and spec requirement SC-008 (100% FR test coverage).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `src/`, `tests/` at repository root (per plan.md)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create project structure per plan.md (src/parser, src/semantic, src/lsp, src/utils, tests/, assets/)
- [X] T002 Initialize TypeScript project with package.json (Node.js ≥18, TypeScript 5.x strict mode)
- [X] T003 [P] Install dependencies: Chevrotain 10.x, vscode-languageserver 9.x, vscode-languageserver-textdocument, js-yaml
- [X] T004 [P] Install dev dependencies: Jest 29.x, ts-jest, @types/node, eslint, prettier
- [X] T005 Configure tsconfig.json (strict mode, target ES2020, module commonjs, outDir dist/)
- [X] T006 [P] Configure jest.config.cjs (ts-jest transformer, coverage thresholds ≥90% parser/semantic)
- [X] T007 [P] Configure .eslintrc.json and .prettierrc.json per constitution code style
- [X] T008 Add npm scripts to package.json (build, build:watch, test, test:watch, coverage, lint, type-check)
- [X] T009 Copy assets/crmscript-grammar.txt to repository root (grammar reference for parser implementation)
- [X] T010 [P] Create .vscode/launch.json debug config per quickstart.md
- [X] T011 [P] Create README.md with setup instructions and quick start guide

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T012 Implement Logger utility in src/utils/logger.ts (structured JSON logging, levels: error/warn/info/debug, FR-015)
- [X] T013 [P] Implement Config utility in src/utils/config.ts (ServerConfig entity, validation per data-model.md)
- [X] T014 [P] Write unit tests for logger in tests/utils/logger.test.ts
- [X] T015 [P] Write unit tests for config in tests/utils/config.test.ts
- [X] T016 Implement DocumentCache in src/utils/document-cache.ts (LRU eviction, max 100 docs, data-model.md Section 8.1)
- [X] T017 Write unit tests for DocumentCache in tests/utils/document-cache.test.ts (LRU eviction scenarios)
- [X] T018 [P] Implement MemoryMonitor in src/utils/memory-monitor.ts (500MB limit, check every 10 ops, data-model.md Section 8.2)
- [X] T019 [P] Write unit tests for MemoryMonitor in tests/utils/memory-monitor.test.ts
- [X] T020 Implement SourceDocument entity in src/parser/source-document.ts (data-model.md Section 1.1)
- [X] T021 Implement Token entity in src/parser/token.ts (data-model.md Section 1.2)
- [X] T022 [P] Write unit tests for SourceDocument in tests/parser/source-document.test.ts
- [X] T023 Define base lexer token types in src/parser/tokens.ts (keywords, identifiers, literals, operators, delimiters per FR-002)
- [X] T024 Write lexer unit tests in tests/parser/lexer.test.ts (verify token recognition for all types per research.md Section 1.1)
- [X] T025 Implement basic CRMScriptParser class in src/parser/parser.ts (Chevrotain class-based, error recovery enabled, research.md Section 1.1)
- [X] T026 Write parser initialization tests in tests/parser/parser-init.test.ts (verify constructor, recovery enabled, FR-001)
- [X] T027 Implement ApiReferenceCache in src/utils/api-cache.ts (YAML parsing with js-yaml, graceful degradation, FR-016, data-model.md Section 5.2)
- [X] T028 Write ApiReferenceCache tests in tests/utils/api-cache.test.ts (valid YAML, malformed YAML graceful fallback)
- [X] T029 Initialize LSP server in src/lsp/server.ts (initialize/initialized/shutdown/exit handlers, capabilities declaration per contracts/)
- [X] T030 Write LSP lifecycle tests in tests/lsp/server-lifecycle.test.ts (verify capability negotiation, initialization sequence)

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Real-time Syntax Feedback (Priority: P1) 🎯 MVP

**Goal**: Author receives immediate diagnostics (errors/warnings) for grammar correctness and semantic issues like undefined symbols

**Independent Test**: Open file with syntax errors and undefined variables, verify diagnostics appear within 1s

### Tests for User Story 1 (Test-First per Constitution)

**NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T031 [P] [US1] Integration test for textDocument/didOpen with syntax errors in tests/lsp/integration/did-open.test.ts
- [ ] T032 [P] [US1] Integration test for textDocument/didChange incremental sync in tests/lsp/integration/did-change.test.ts
- [ ] T033 [P] [US1] Integration test for publishDiagnostics after parse in tests/lsp/integration/diagnostics.test.ts
- [ ] T034 [P] [US1] Parser test for missing semicolon error recovery in tests/parser/error-recovery.test.ts
- [ ] T035 [P] [US1] Parser test for malformed foreach syntax in tests/parser/foreach-errors.test.ts
- [ ] T036 [P] [US1] Parser test for unterminated string literal (CRMSCRIPT_E001) in tests/parser/string-errors.test.ts
- [ ] T037 [P] [US1] Semantic test for undefined variable diagnostic (CRMSCRIPT_E100) in tests/semantic/undefined-variable.test.ts
- [ ] T038 [P] [US1] Semantic test for duplicate declaration diagnostic (CRMSCRIPT_E101) in tests/semantic/duplicate-decl.test.ts
- [ ] T039 [P] [US1] Performance test: <50ms parse for 1000-line file in tests/performance/parse-benchmark.test.ts

### Implementation for User Story 1

**Lexer & Parser (Grammar Implementation)**

- [ ] T040 [P] [US1] Implement keyword tokens in src/parser/lexer.ts (function, if, else, for, foreach, while, struct, return, etc. per grammar)
- [ ] T041 [P] [US1] Implement operator tokens in src/parser/lexer.ts (+, -, *, /, ==, !=, <, >, <=, >=, &&, ||, etc.)
- [ ] T042 [P] [US1] Implement delimiter tokens in src/parser/lexer.ts (semicolon, comma, lparen, rparen, lbrace, rbrace, lbracket, rbracket)
- [ ] T043 [US1] Implement literal tokens in src/parser/lexer.ts (integer, float, string, boolean)
- [ ] T044 [US1] Implement comment tokens in src/parser/lexer.ts (single-line //, multi-line /* */)
- [ ] T045 [US1] Implement identifier token in src/parser/lexer.ts (variable/function names)
- [ ] T046 [P] [US1] Write comprehensive lexer tests in tests/lexer/all-tokens.test.ts (cover all token types)
- [ ] T047 [US1] Implement grammar rule: program in src/parser/parser.ts (top-level statements per grammar)
- [ ] T048 [US1] Implement grammar rule: statement in src/parser/parser.ts (with error recovery at semicolon/rbrace, FR-001)
- [ ] T049 [US1] Implement grammar rule: variableDeclaration in src/parser/parser.ts (type identifier = expression)
- [ ] T050 [US1] Implement grammar rule: functionDeclaration in src/parser/parser.ts (function name(params) { body })
- [ ] T051 [US1] Implement grammar rule: structDeclaration in src/parser/parser.ts (struct name { members })
- [ ] T052 [US1] Implement grammar rule: ifStatement in src/parser/parser.ts (if (cond) { } else { })
- [ ] T053 [US1] Implement grammar rule: forLoop in src/parser/parser.ts (for (init; cond; incr) { })
- [ ] T054 [US1] Implement grammar rule: foreachLoop in src/parser/parser.ts (foreach (var in collection) { })
- [ ] T055 [US1] Implement grammar rule: whileLoop in src/parser/parser.ts (while (cond) { })
- [ ] T056 [US1] Implement grammar rule: returnStatement in src/parser/parser.ts (return expression;)
- [ ] T057 [US1] Implement grammar rule: expression in src/parser/parser.ts (binary, unary, primary)
- [ ] T058 [US1] Implement grammar rule: binaryExpression in src/parser/parser.ts (lhs operator rhs, operator precedence)
- [ ] T059 [US1] Implement grammar rule: unaryExpression in src/parser/parser.ts (!, -, ++, --)
- [ ] T060 [US1] Implement grammar rule: primaryExpression in src/parser/parser.ts (literal, identifier, parenthesized, function call, member access, array access)
- [ ] T061 [P] [US1] Write parser tests for variable declarations in tests/parser/variable-declaration.test.ts
- [ ] T062 [P] [US1] Write parser tests for function declarations in tests/parser/function-declaration.test.ts
- [ ] T063 [P] [US1] Write parser tests for struct declarations in tests/parser/struct-declaration.test.ts
- [ ] T064 [P] [US1] Write parser tests for control flow (if/for/while/foreach) in tests/parser/control-flow.test.ts
- [ ] T065 [P] [US1] Write parser tests for expressions (binary/unary/primary) in tests/parser/expressions.test.ts
- [ ] T066 [US1] Implement error recovery with RESYNC tokens in src/parser/parser.ts (recover at statement boundaries, research.md Section 1.2)
- [ ] T067 [US1] Implement ParseError entity in src/parser/parse-error.ts (data-model.md Section 3.2)

**CST & AST (Syntax Tree Generation)**

- [ ] T068 [US1] Implement CstNode entity in src/parser/cst-node.ts (data-model.md Section 1.3)
- [ ] T069 [US1] Implement AstNode entity in src/parser/ast-node.ts (data-model.md Section 1.4)
- [ ] T070 [US1] Implement CST-to-AST converter in src/parser/cst-to-ast.ts (lazy conversion, research.md Section 1.4)
- [ ] T071 [P] [US1] Write CST generation tests in tests/parser/cst-generation.test.ts
- [ ] T072 [P] [US1] Write CST-to-AST conversion tests in tests/parser/cst-to-ast.test.ts

**Symbol Table & Semantic Analysis**

- [ ] T073 [US1] Implement Scope entity in src/semantic/scope.ts (data-model.md Section 2.2)
- [ ] T074 [US1] Implement Symbol entity in src/semantic/symbol.ts (data-model.md Section 2.3)
- [ ] T075 [US1] Implement SymbolTable entity in src/semantic/symbol-table.ts (data-model.md Section 2.1)
- [ ] T076 [US1] Implement scope builder in src/semantic/scope-builder.ts (AST traversal, create global/function/block scopes, FR-003)
- [ ] T077 [US1] Implement symbol resolver in src/semantic/symbol-resolver.ts (lookup symbols in scope chain)
- [ ] T078 [P] [US1] Write scope builder tests in tests/semantic/scope-builder.test.ts (verify scope hierarchy)
- [ ] T079 [P] [US1] Write symbol resolver tests in tests/semantic/symbol-resolver.test.ts (resolve in current/parent scopes)

**Diagnostics**

- [X] T080 [US1] Implement Diagnostic entity in src/semantic/diagnostic.ts (data-model.md Section 3.1)
- [X] T081 [US1] Implement syntax diagnostic generator in src/semantic/syntax-diagnostics.ts (parse errors to diagnostics, codes CRMSCRIPT_E001-E099)
- [X] T082 [US1] Implement semantic diagnostic generator in src/semantic/semantic-diagnostics.ts (undefined vars E100, duplicates E101, FR-005)
- [X] T083 [P] [US1] Write syntax diagnostics tests in tests/semantic/syntax-diagnostics.test.ts (verify codes, ranges, messages)
- [X] T084 [P] [US1] Write semantic diagnostics tests in tests/semantic/semantic-diagnostics.test.ts (undefined/duplicate detection)

**LSP Integration**

 - [X] T085 [US1] Implement textDocument/didOpen handler in src/lsp/handlers/did-open.ts (load document, parse, publish diagnostics)
 - [X] T086 [US1] Implement textDocument/didChange handler in src/lsp/handlers/did-change.ts (incremental sync, debounce 40ms, FR-006)
 - [X] T087 [US1] Implement textDocument/didClose handler in src/lsp/handlers/did-close.ts (LRU eviction from cache)
 - [X] T088 [US1] Implement publishDiagnostics in src/lsp/handlers/publish-diagnostics.ts (push to client after parse)
 - [X] T089 [US1] Implement incremental parsing logic in src/lsp/incremental-parser.ts (line-scoped reparse, cancel stale, research.md Section 2.2)
 - [X] T090 [US1] Add logging to LSP handlers (request ID, duration, token count per FR-015, SC-010)
 - [X] T091 [P] [US1] Write didOpen handler tests in tests/lsp/handlers/did-open.test.ts
 - [X] T092 [P] [US1] Write didChange handler tests in tests/lsp/handlers/did-change.test.ts (incremental sync, debouncing)
 - [X] T093 [P] [US1] Write publishDiagnostics tests in tests/lsp/handlers/publish-diagnostics.test.ts

**Validation & Edge Cases**

- [X] T094 [US1] Add validation for unterminated strings in src/parser/lexer.ts (emit CRMSCRIPT_E001, edge case handling)
- [X] T095 [US1] Add validation for excessive nesting (>64 levels) in src/semantic/validators/nesting-validator.ts (emit CRMSCRIPT_W001)
- [X] T096 [US1] Add fallback for >100 line changes in src/lsp/incremental-parser.ts (full reparse, research.md Section 2.2)
- [X] T097 [P] [US1] Write edge case tests in tests/edge-cases/unterminated-string.test.ts
- [X] T098 [P] [US1] Write edge case tests in tests/edge-cases/excessive-nesting.test.ts
- [X] T099 [P] [US1] Write edge case tests in tests/edge-cases/large-edit.test.ts (>100 lines, fallback to full reparse)

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently (syntax + semantic diagnostics working) ✅

---

## Phase 4: User Story 2 - Code Navigation (Priority: P2)

**Goal**: Developer can jump to definitions, view document outline, and see hover information (types/signatures)

**Independent Test**: Provide file with functions and structs, verify outline lists them, go-to-definition navigates correctly, hover shows types

### Tests for User Story 2 (Test-First per Constitution)

- [X] T100 [P] [US2] Integration test for textDocument/definition in tests/lsp/integration/definition.test.ts
- [X] T101 [P] [US2] Integration test for textDocument/hover in tests/lsp/integration/hover.test.ts
- [X] T102 [P] [US2] Integration test for textDocument/documentSymbol in tests/lsp/integration/document-symbol.test.ts
- [X] T103 [P] [US2] Semantic test for go-to-definition accuracy (≥99% per SC-004) in tests/semantic/goto-definition.test.ts (21/21 tests passing - fixed scope resolution by setting current scope before symbol lookup, fixed test position bugs, added literal filtering)
- [X] T104 [P] [US2] Semantic test for hover type/signature extraction in tests/semantic/hover-info.test.ts (25/26 tests passing - fixed test position bug, 1 test pending documentation extraction feature)
- [X] T105 [P] [US2] Performance test: <30ms definition resolution in tests/performance/definition-speed.test.ts
- [X] T106 [P] [US2] Performance test: <50ms hover generation in tests/performance/hover-speed.test.ts

### Implementation for User Story 2

**Data Entities**

- [X] T107 [P] [US2] Implement HoverInfo entity in src/lsp/entities/hover-info.ts (data-model.md Section 4.2)
- [X] T108 [P] [US2] Implement DefinitionLink entity in src/lsp/entities/definition-link.ts (data-model.md Section 4.3)
- [X] T109 [P] [US2] Implement DocumentSymbol entity in src/lsp/entities/document-symbol.ts (data-model.md Section 4.4)

**Symbol Resolution & Type Inference**

- [X] T110 [US2] Enhance symbol resolver to track references in src/semantic/symbol-resolver.ts (populate Symbol.references array)
- [X] T111 [US2] Implement type inference for variables in src/semantic/type-inferencer.ts (infer from initializer expressions)
- [X] T112 [US2] Implement signature extraction for functions in src/semantic/signature-extractor.ts (parameters, return type)
- [X] T113 [P] [US2] Write type inference tests in tests/semantic/type-inferencer.test.ts (45 tests passing - literals, identifiers, binary/unary expressions, confidence levels)
- [X] T114 [P] [US2] Write signature extraction tests in tests/semantic/signature-extractor.test.ts (24 tests passing - function/method/constructor signatures, parameter extraction, formatting, helper functions)

**LSP Feature Implementations**

- [X] T115 [US2] Implement textDocument/definition handler in src/lsp/handlers/definition.ts (resolve symbol, return LocationLink, FR-009) (9/9 tests passing - variables, functions, structs, edge cases)
- [X] T116 [US2] Implement textDocument/hover handler in src/lsp/handlers/hover.ts (format type/signature + docs, FR-008) (11/11 tests passing - variables, functions, parameters, structs, markdown formatting)
- [X] T117 [US2] Implement textDocument/documentSymbol handler in src/lsp/handlers/document-symbol.ts (extract outline from AST, FR-010) (12/12 tests passing - functions, variables, structs with members, hierarchy)
- [X] T118 [US2] Integrate handlers with semantic tests (goto-definition.test.ts 16/21, hover-info.test.ts 24/26, definition-speed.test.ts 10/12) - Overall 508/521 tests passing (97.5%)
- [ ] T119 [US2] Implement document symbol extractor in src/lsp/extractors/symbol-extractor.ts (hierarchical struct members) (NOT NEEDED - already handled in document-symbol.ts)
- [ ] T120 [US2] Add logging for navigation features (operation, duration per FR-015)
- [ ] T121 [P] [US2] Write definition handler tests in tests/lsp/handlers/definition.test.ts (jump to variable/function/struct)
- [ ] T122 [P] [US2] Write hover handler tests in tests/lsp/handlers/hover.test.ts (verify type display, signature format)
- [ ] T123 [P] [US2] Write documentSymbol handler tests in tests/lsp/handlers/document-symbol.test.ts (outline accuracy, hierarchy)

**Edge Cases**

- [ ] T124 [US2] Handle definition for struct member access in src/lsp/handlers/definition.ts (resolve member within struct)
- [ ] T125 [US2] Handle hover for function parameters in src/lsp/handlers/hover.ts (show parameter type)
- [ ] T126 [P] [US2] Write edge case tests for struct member navigation in tests/edge-cases/struct-member-definition.test.ts
- [ ] T127 [P] [US2] Write edge case tests for parameter hover in tests/edge-cases/parameter-hover.test.ts

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently (diagnostics + navigation)

---

## Phase 5: User Story 3 - Intelligent Code Assistance (Priority: P3)

**Goal**: Developer receives context-aware completion suggestions (keywords, variables, functions, API methods) and semantic token coloring

**Independent Test**: Invoke completion in function body, verify suggestions include local/scope variables and API methods; verify semantic tokens classify correctly

### Tests for User Story 3 (Test-First per Constitution)

- [X] T128 [P] [US3] Integration test for textDocument/completion in tests/lsp/integration/completion.test.ts (26 tests: keywords, variables, functions, structs, scope filtering, context-awareness, metadata, edge cases - 4/26 passing negatives, 22 failing as expected)
- [X] T129 [P] [US3] Integration test for completionItem/resolve in tests/lsp/integration/completion-resolve.test.ts (22 tests: variable/function/struct/keyword/API resolution, error handling, performance, markdown - 11/22 passing negatives, 11 failing as expected)
- [X] T130 [P] [US3] Integration test for textDocument/semanticTokens/full in tests/lsp/integration/semantic-tokens.test.ts (31 tests: keywords, variables, functions, structs, literals, operators, comments, delta encoding, modifiers, edge cases, performance - 11/31 passing negatives, 20 failing as expected)
- [X] T131 [P] [US3] Semantic test for completion scope filtering in tests/semantic/completion-scope.test.ts (20/20 tests passing - loop variable scoping fixed: parser now accepts variable declarations in for-loop init with GATE lookahead, scope-builder creates separate scopes for loops)
- [X] T132 [P] [US3] Semantic test for completion ranking (local > global > API) in tests/semantic/completion-ranking.test.ts (17/17 tests passing - sortText ranking implementation verified)
- [ ] T133 [P] [US3] Performance test: <100ms completion (no YAML) in tests/performance/completion-benchmark.test.ts
- [ ] T134 [P] [US3] Performance test: <150ms completion (with API enrichment) in tests/performance/completion-api-benchmark.test.ts
- [ ] T135 [P] [US3] Performance test: <40ms semantic tokens in tests/performance/semantic-tokens-benchmark.test.ts

### Implementation for User Story 3

**Data Entities**

- [ ] T136 [P] [US3] Implement CompletionEntry entity in src/lsp/entities/completion-entry.ts (data-model.md Section 4.1)
- [ ] T137 [P] [US3] Implement SemanticToken entity in src/lsp/entities/semantic-token.ts (data-model.md Section 4.5)
- [ ] T138 [P] [US3] Implement ApiMethod entity in src/lsp/entities/api-method.ts (data-model.md Section 5.1)

**API Enrichment**

- [ ] T139 [US3] Implement YAML parser in src/utils/yaml-parser.ts (js-yaml safeLoad, extract ApiMethod entities, FR-012)
- [ ] T140 [US3] Enhance ApiReferenceCache to parse method signatures in src/utils/api-cache.ts (parameters, return type, description)
- [ ] T141 [US3] Add YAML validation with schema checks in src/utils/yaml-validator.ts (detect malformed YAML, graceful degradation FR-016)
- [ ] T142 [P] [US3] Write YAML parser tests in tests/utils/yaml-parser.test.ts (valid DocFX format)
- [ ] T143 [P] [US3] Write YAML validator tests in tests/utils/yaml-validator.test.ts (malformed YAML handling)

**Completion Provider**

- [ ] T144 [US3] Implement completion provider in src/lsp/providers/completion-provider.ts (collect symbols from scope chain, FR-007)
- [ ] T145 [US3] Implement completion ranker in src/lsp/providers/completion-ranker.ts (sortText: 0_local, 1_global, 2_api)
- [ ] T146 [US3] Implement completion resolver in src/lsp/providers/completion-resolver.ts (lazy-load documentation on resolve)
- [ ] T147 [US3] Integrate API methods into completion provider (merge symbol table + ApiReferenceCache)
- [ ] T148 [US3] Implement textDocument/completion handler in src/lsp/handlers/completion.ts (trigger on '.', context-aware)
- [ ] T149 [US3] Implement completionItem/resolve handler in src/lsp/handlers/completion-resolve.ts (populate documentation)
- [ ] T150 [US3] Add logging for completion operations (duration, result count per FR-015)
- [ ] T151 [P] [US3] Write completion provider tests in tests/lsp/providers/completion-provider.test.ts (scope filtering)
- [ ] T152 [P] [US3] Write completion ranker tests in tests/lsp/providers/completion-ranker.test.ts (verify sort order)
- [ ] T153 [P] [US3] Write completion handler tests in tests/lsp/handlers/completion.test.ts (integration with cache)
- [ ] T154 [P] [US3] Write completion resolver tests in tests/lsp/handlers/completion-resolve.test.ts (documentation loading)

**Semantic Tokens**

- [ ] T155 [US3] Implement semantic token encoder in src/lsp/encoders/semantic-token-encoder.ts (delta encoding per contracts/)
- [ ] T156 [US3] Implement semantic token classifier in src/lsp/providers/semantic-token-provider.ts (classify tokens by symbol kind, FR-011)
- [ ] T157 [US3] Implement textDocument/semanticTokens/full handler in src/lsp/handlers/semantic-tokens.ts (traverse tokens + symbols)
- [ ] T158 [US3] Register semantic tokens legend in src/lsp/server.ts (tokenTypes, tokenModifiers per contracts/)
- [ ] T159 [US3] Add logging for semantic tokens (duration, token count per FR-015)
- [ ] T160 [P] [US3] Write semantic token encoder tests in tests/lsp/encoders/semantic-token-encoder.test.ts (delta encoding correctness)
- [ ] T161 [P] [US3] Write semantic token classifier tests in tests/lsp/providers/semantic-token-provider.test.ts (keyword/function/variable classification)
- [ ] T162 [P] [US3] Write semantic tokens handler tests in tests/lsp/handlers/semantic-tokens.test.ts (full document tokenization)

**Edge Cases**

- [ ] T163 [US3] Handle completion after member access '.' in src/lsp/providers/completion-provider.ts (struct members only)
- [ ] T164 [US3] Handle completion in struct context in src/lsp/providers/completion-provider.ts (show available types)
- [ ] T165 [US3] Handle YAML load failure gracefully in src/utils/api-cache.ts (log error, return empty methods, continue base features)
- [ ] T166 [P] [US3] Write edge case tests for member access completion in tests/edge-cases/member-completion.test.ts
- [ ] T167 [P] [US3] Write edge case tests for YAML failure in tests/edge-cases/yaml-load-error.test.ts (verify base features work)

**Checkpoint**: All user stories should now be independently functional (diagnostics + navigation + assistance)

---

## Phase 6: Configuration & Observability

**Purpose**: User-configurable settings and operational monitoring

- [ ] T168 Implement workspace/didChangeConfiguration handler in src/lsp/handlers/did-change-config.ts (hot-reload apiYamlPath, logging level, FR-017, FR-018)
- [ ] T169 Add configuration change detection logic in src/utils/config.ts (compare old/new, trigger subsystem reloads)
- [ ] T170 Implement YAML hot-reload in src/utils/api-cache.ts (reload on apiYamlPath change)
- [ ] T171 Implement diagnostics toggle in src/lsp/handlers/publish-diagnostics.ts (respect crmscript.diagnostics.enabled)
- [ ] T172 [P] Write configuration handler tests in tests/lsp/handlers/did-change-config.test.ts (verify hot-reload)
- [ ] T173 [P] Write configuration change tests in tests/utils/config-change.test.ts (subsystem reinitialization)
- [ ] T174 Enhance logging with memory tracking in src/utils/logger.ts (log heapUsed every 10 operations per research.md Section 7.2)
- [ ] T175 Add performance instrumentation to all LSP handlers (timestamp start/end, log duration per FR-015, SC-010)
- [ ] T176 [P] Write observability tests in tests/utils/logging-observability.test.ts (verify ≥95% requests logged per SC-010)

---

## Phase 7: Advanced Grammar & Validation

**Purpose**: Complete grammar implementation and array validation

- [ ] T177 Implement array type validation in src/semantic/validators/array-validator.ts (empty brackets or numeric sizes, FR-020)
- [ ] T178 Implement struct member validation in src/semantic/validators/struct-validator.ts (invalid member access diagnostic CRMSCRIPT_E102)
- [ ] T179 Implement type mismatch detection in src/semantic/validators/type-validator.ts (incompatible types diagnostic CRMSCRIPT_E103)
- [ ] T180 Add support for precompile directives (hash statements) in src/parser/parser.ts (parse but stub-locate per FR-013)
- [ ] T181 Add support for include statements in src/parser/parser.ts (parse but do not resolve, stub-locate per FR-013)
- [ ] T182 [P] Write array validation tests in tests/semantic/validators/array-validator.test.ts (dimension checks per FR-020)
- [ ] T183 [P] Write struct validation tests in tests/semantic/validators/struct-validator.test.ts (member access checks)
- [ ] T184 [P] Write type validation tests in tests/semantic/validators/type-validator.test.ts (type mismatch detection)
- [ ] T185 [P] Write precompile directive tests in tests/parser/precompile-directives.test.ts (parse without breaking)
- [ ] T186 [P] Write include statement tests in tests/parser/include-statements.test.ts (parse without file resolution)

---

## Phase 8: Performance & Reliability

**Purpose**: Meet performance targets and ensure robust error handling

- [ ] T187 Create performance test corpus in tests/fixtures/performance/ (1000-line, 5000-line, 10000-line CRMScript files)
- [ ] T188 Implement performance benchmarks in tests/performance/all-benchmarks.test.ts (parse, completion, hover, definition, semantic tokens)
- [ ] T189 Verify SC-001: <50ms p95 parse for 1000-line file (run benchmark, measure p95)
- [ ] T190 Verify SC-002: <100ms p95 completion (run benchmark, measure p95)
- [ ] T191 Verify SC-004: <30ms p95 definition (run benchmark, measure p95)
- [ ] T192 Verify SC-007: <40ms semantic tokens for 1000-line file (run benchmark, measure p95)
- [ ] T193 Verify SC-006: <500MB memory for 100 docs (create 100 SourceDocuments, measure heapUsed)
- [ ] T194 Test LRU eviction under memory pressure (open 150 docs, verify oldest 50 evicted)
- [ ] T195 Test rapid edit cancellation (send 10 didChange events rapidly, verify only latest parsed)
- [ ] T196 Test large file semantic downgrade (open 10k+ line file, verify fallback to syntax-only per edge case)
- [ ] T197 Create invalid input test corpus in tests/fixtures/invalid/ (500 malformed CRMScript files for SC-009)
- [ ] T198 Run crash test suite on invalid corpus (verify 0 unhandled exceptions per SC-009)
- [ ] T199 Profile parser with Node.js --prof (identify hot functions, optimize if needed per research.md Section 1.3)
- [ ] T200 Profile memory with Chrome DevTools (verify no leaks, validate LRU eviction working)

---

## Phase 9: Documentation & Polish

**Purpose**: Finalize documentation and code quality

- [ ] T201 [P] Update README.md with feature overview, installation, usage examples
- [ ] T202 [P] Create CONTRIBUTING.md with development workflow, constitution checklist
- [ ] T203 [P] Create docs/architecture.md (diagram from quickstart.md, data flow explanations)
- [ ] T204 [P] Create docs/diagnostic-codes.md (full list of CRMSCRIPT_* codes with descriptions)
- [ ] T205 [P] Add JSDoc comments to all public APIs in src/ (classes, functions, types)
- [ ] T206 [P] Add inline comments for complex algorithms (error recovery, incremental parsing, LRU eviction)
- [ ] T207 Run full lint pass (npm run lint, fix all warnings)
- [ ] T208 Run full type check (npm run type-check, resolve all errors)
- [ ] T209 Generate coverage report (npm run coverage, verify ≥90% parser/semantic per SC-008)
- [ ] T210 Run quickstart.md validation (follow guide from scratch, verify all steps work)
- [ ] T211 Create example CRMScript files in examples/ (showcase features: syntax, navigation, completion)
- [ ] T212 Code cleanup and refactoring (DRY violations, naming improvements, extract helpers)
- [ ] T213 Final performance smoke test (run all benchmarks, verify targets met per SC-001..SC-010)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Story 1 (Phase 3)**: Depends on Foundational (Phase 2) completion
- **User Story 2 (Phase 4)**: Depends on Foundational (Phase 2) completion - Can run in parallel with US1 if staffed
- **User Story 3 (Phase 5)**: Depends on Foundational (Phase 2) completion - Can run in parallel with US1/US2 if staffed
- **Configuration (Phase 6)**: Depends on US1 completion (uses diagnostics, logging from US1)
- **Advanced Grammar (Phase 7)**: Depends on US1 completion (extends parser/validators)
- **Performance (Phase 8)**: Depends on US1, US2, US3 completion (tests all features)
- **Documentation (Phase 9)**: Depends on all features complete

### User Story Dependencies

- **User Story 1 (P1 - MVP)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) - Depends on US1 symbol table but can be developed in parallel
- **User Story 3 (P3)**: Can start after Foundational (Phase 2) - Depends on US1 symbol table but can be developed in parallel

### Within Each User Story

- Tests MUST be written and FAIL before implementation (Constitution Principle III)
- Lexer before parser
- Parser before CST/AST
- CST/AST before semantic analysis
- Semantic analysis before LSP handlers
- Core implementation before edge cases
- Story complete before moving to next priority

### Parallel Opportunities

**Within Setup (Phase 1)**:
- T003, T004, T006, T007, T010, T011 can run in parallel (different files)

**Within Foundational (Phase 2)**:
- T012 and T013 can run in parallel (logger vs config)
- T014 and T015 can run in parallel (different test files)
- T018 and T019 can run in parallel (after T016/T017)
- T022 and T023 can run in parallel (different components)
- T027 and T028 can run in parallel (cache implementation + tests)

**Within User Story 1 (Phase 3)**:
- All test tasks T031-T039 can run in parallel (different test files)
- Lexer token tasks T040-T045 can run in parallel (different token categories)
- Parser grammar rule tasks can run in some parallel (if independent rules)
- All parser test tasks T061-T065 can run in parallel
- CST and AST tests T071-T072 can run in parallel
- Scope and symbol tests T078-T079 can run in parallel
- Diagnostics tests T083-T084 can run in parallel
- LSP handler tests T091-T093 can run in parallel
- Edge case tests T097-T099 can run in parallel

**Within User Story 2 (Phase 4)**:
- All test tasks T100-T106 can run in parallel
- Entity implementations T107-T109 can run in parallel
- Type inference and signature tests T113-T114 can run in parallel
- LSP handler tests T121-T123 can run in parallel
- Edge case tests T126-T127 can run in parallel

**Within User Story 3 (Phase 5)**:
- All test tasks T128-T135 can run in parallel
- Entity implementations T136-T138 can run in parallel
- YAML tests T142-T143 can run in parallel
- Completion tests T151-T154 can run in parallel
- Semantic token tests T160-T162 can run in parallel
- Edge case tests T166-T167 can run in parallel

**Between User Stories** (if team capacity allows):
- Once Foundational complete, US1, US2, US3 can start in parallel
- Different developers can work on different user stories simultaneously
- Each story is independently testable

---

## Parallel Example: User Story 1 Kickoff

```bash
# After Foundational (Phase 2) completes, launch all US1 tests together:
Task T031: Integration test for textDocument/didOpen with syntax errors
Task T032: Integration test for textDocument/didChange incremental sync
Task T033: Integration test for publishDiagnostics after parse
Task T034: Parser test for missing semicolon error recovery
Task T035: Parser test for malformed foreach syntax
Task T036: Parser test for unterminated string literal
Task T037: Semantic test for undefined variable diagnostic
Task T038: Semantic test for duplicate declaration diagnostic
Task T039: Performance test: <50ms parse for 1000-line file

# Then launch lexer token implementations in parallel:
Task T040: Implement keyword tokens
Task T041: Implement operator tokens
Task T042: Implement delimiter tokens
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001-T011)
2. Complete Phase 2: Foundational (T012-T030) - CRITICAL checkpoint
3. Complete Phase 3: User Story 1 (T031-T099)
4. **STOP and VALIDATE**: Test User Story 1 independently (syntax + semantic diagnostics)
5. Deploy/demo if ready - **This is a viable MVP!**

### Incremental Delivery

1. Setup + Foundational → Foundation ready (checkpoint)
2. Add User Story 1 → Test independently → Deploy/Demo (MVP with diagnostics! 🎯)
3. Add User Story 2 → Test independently → Deploy/Demo (MVP + navigation)
4. Add User Story 3 → Test independently → Deploy/Demo (Full feature set)
5. Add Configuration → Test → Deploy (User-configurable)
6. Add Advanced Grammar → Test → Deploy (Complete grammar support)
7. Add Performance tuning → Test → Deploy (Optimized)
8. Each increment adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together (T001-T030)
2. Once Foundational is done (checkpoint):
   - **Developer A**: User Story 1 (T031-T099) - MVP priority
   - **Developer B**: User Story 2 (T100-T127) - Can start in parallel
   - **Developer C**: User Story 3 (T128-T167) - Can start in parallel
3. Stories complete and integrate independently
4. Team collaborates on final phases (Configuration, Performance, Documentation)

---

## Task Statistics

- **Total Tasks**: 213
- **Setup Phase**: 11 tasks
- **Foundational Phase**: 19 tasks (CRITICAL - blocks all stories)
- **User Story 1 (P1 - MVP)**: 69 tasks (32% of total)
- **User Story 2 (P2)**: 28 tasks (13% of total)
- **User Story 3 (P3)**: 40 tasks (19% of total)
- **Configuration & Observability**: 9 tasks (4% of total)
- **Advanced Grammar**: 10 tasks (5% of total)
- **Performance & Reliability**: 14 tasks (7% of total)
- **Documentation & Polish**: 13 tasks (6% of total)

**Parallelizable Tasks**: ~80 tasks marked [P] (38% can run in parallel)

**Suggested MVP Scope**: Phase 1 + Phase 2 + Phase 3 (User Story 1 only) = 99 tasks
- Delivers: Real-time syntax and semantic diagnostics
- Achieves: Core value proposition (FR-001..FR-006)
- Measurable: SC-001, SC-003, SC-008, SC-009, SC-010

---

## Notes

- All tasks follow constitution principles (test-first, grammar fidelity, performance targets, observability)
- [P] tasks = different files, no dependencies within phase
- [Story] labels map tasks to user stories for traceability
- Each user story independently completable and testable
- Tests written FIRST per Constitution Principle III (verify they fail before implementation)
- Stop at any checkpoint to validate story independently
- All file paths follow plan.md structure (single project, src/ and tests/ at root)
- Performance targets validated in Phase 8 per success criteria SC-001..SC-010
- Coverage target ≥90% for parser/semantic validated in Phase 9 per SC-008
