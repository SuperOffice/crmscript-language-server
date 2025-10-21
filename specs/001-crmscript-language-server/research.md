# Phase 0: Research & Best Practices

**Feature**: CRMScript Language Server  
**Branch**: 001-crmscript-language-server  
**Date**: 2025-10-20  
**Status**: Research Complete

---

## Overview

This document captures research findings, best practices, and design decisions for implementing a high-performance Language Server Protocol (LSP) server for CRMScript. Focus areas include Chevrotain parser patterns, incremental parsing strategies, memory management, and LSP protocol implementation.

---

## 1. Chevrotain Parser Best Practices

### 1.1 Grammar Organization

**Research Finding**: Chevrotain v10 supports both class-based and object-based parser definitions. Class-based approach recommended for:
- Better TypeScript type inference
- Easier rule composition and reuse
- Cleaner error recovery integration
- Performance optimization through method inlining

**Best Practice**:
```typescript
class CRMScriptParser extends CstParser {
  constructor() {
    super(allTokens, {
      recoveryEnabled: true,
      nodeLocationTracking: "full",
      maxLookahead: 2
    });
    this.performSelfAnalysis();
  }
}
```

**Decision**: Use class-based parser with `recoveryEnabled: true` for statement-level error recovery per Constitution Principle I.

### 1.2 Error Recovery Strategy

**Research Finding**: Chevrotain supports automatic error recovery via `SUBRULE` with recovery sets. For statement-oriented languages, recovery at statement boundaries minimizes cascading errors.

**Best Practice**:
- Define recovery tokens: `Semicolon`, `RCurly`, `EOF`
- Use `OR` rules with recovery alternatives
- Track recovery points in parse state for diagnostics

**Pattern**:
```typescript
public statement = this.RULE("statement", () => {
  this.OR([
    { ALT: () => this.SUBRULE(this.variableDeclaration) },
    { ALT: () => this.SUBRULE(this.assignment) },
    { ALT: () => this.SUBRULE(this.functionCall) },
    // Recovery: skip to next statement boundary
    { ALT: () => {
      this.CONSUME(Unknown);
      this.ACTION(() => this.recordErrorRecovery());
    }}
  ]);
});
```

**Decision**: Implement statement-level recovery with explicit error tracking per FR-001.

### 1.3 Performance Optimization

**Research Finding**: Chevrotain parsing performance critical factors:
- Lookahead: Keep ≤2 tokens (default) for deterministic grammars
- Left recursion: Eliminate via grammar refactoring (Chevrotain does not support)
- CST depth: Minimize wrapper rules (e.g., avoid `expression -> additive -> multiplicative` chains)
- Token caching: Reuse lexer output across incremental parses

**Benchmark Data** (Chevrotain docs):
- Simple grammar: ~5-10ms per 1000 lines
- Complex grammar (Java-like): ~20-40ms per 1000 lines
- CST-to-AST conversion: +10-20% overhead

**Decision**: Target <50ms p95 for 1000-line files achievable with:
1. Flat expression precedence (operator precedence climbing in post-processing)
2. Minimal CST depth (direct token consumption where possible)
3. Incremental lexing (cache tokens for unchanged ranges)

### 1.4 CST vs AST Trade-offs

**Research Finding**:
- **CST (Concrete Syntax Tree)**: Preserves all tokens including whitespace/comments; enables precise source mapping for diagnostics
- **AST (Abstract Syntax Tree)**: Drops syntactic details; faster to traverse for semantic analysis

**LSP Context**: Need both:
- CST for textDocument/formatting, textDocument/foldingRange
- AST for textDocument/semanticTokens, textDocument/completion

**Best Practice**: Generate CST during parse, lazily convert to AST on first semantic analysis request. Cache both.

**Decision**: Implement CST → AST converter with lazy evaluation per document. Invalidate AST on document change, preserve CST for incremental updates.

---

## 2. Incremental Parsing Strategies

### 2.1 Incremental Sync Protocol

**Research Finding**: LSP supports three sync modes:
- `TextDocumentSyncKind.None`: Client sends full document on every change (not recommended)
- `TextDocumentSyncKind.Full`: Server re-parses full document on every change (simple, but slow)
- `TextDocumentSyncKind.Incremental`: Client sends only changed ranges (optimal for performance)

**Best Practice**: Use `Incremental` with range-based invalidation:
```typescript
{
  textDocumentSync: {
    openClose: true,
    change: TextDocumentSyncKind.Incremental,
    save: { includeText: false }
  }
}
```

**Decision**: Implement incremental sync (FR-006) with change tracking per Constitution Principle II.

### 2.2 Change Tracking & Invalidation

**Research Finding**: Incremental parsing requires:
1. **Line/column index**: Map byte offsets to (line, col) positions
2. **Token invalidation**: Determine which tokens affected by change
3. **CST subtree invalidation**: Re-parse only affected subtrees
4. **Symbol table updates**: Invalidate scopes containing changed tokens

**Algorithms**:
- **Simple approach**: Re-parse entire document (50-100ms for 1000 lines)
- **Line-scoped approach**: Re-parse affected lines + surrounding statement (10-30ms typical)
- **Token-scoped approach**: Re-lex changed range, re-parse affected productions (5-15ms, complex)

**Trade-off Analysis**:
- Token-scoped: Best performance, high complexity, risk of edge cases
- Line-scoped: Good performance (10-30ms), moderate complexity, **recommended**
- Full reparse: Acceptable for <1000 lines, fallback for complex edits

**Decision**: Implement **line-scoped incremental parsing**:
1. Apply text changes to document content
2. Re-lex affected line range + 1 line buffer (detect multi-line token splits)
3. Re-parse statements spanning affected tokens
4. Merge updated CST nodes into cached tree
5. Invalidate symbol table entries for affected scopes

**Fallback**: Full reparse if:
- Change spans >100 lines
- Lexer detects multi-line string/comment boundary changes
- Previous parse had errors (clean slate for recovery)

### 2.3 Debouncing & Cancellation

**Research Finding**: Rapid typing generates high-frequency `textDocument/didChange` events. Without debouncing:
- Parser runs on every keystroke (wasteful)
- UI thread blocks waiting for diagnostics
- Memory pressure from queued parse requests

**Best Practice** (LSP servers):
- **Debounce delay**: 40-100ms (balance responsiveness vs CPU)
- **Cancellation tokens**: Cancel in-flight parses when newer version arrives
- **Priority queue**: Process latest document version first

**Benchmark** (TypeScript LSP):
- 40ms debounce: Imperceptible delay, ~80% parse reduction
- 100ms debounce: Noticeable delay on fast typing, ~90% parse reduction

**Decision**: 
- **40ms debounce** for `didChange` events (FR-006 clarification)
- **Cancel stale parses** when newer version arrives (clarification Q4 answer)
- **Priority**: Latest document version first, drop queued older versions

---

## 3. Memory Management & LRU Eviction

### 3.1 Memory Profiling

**Research Finding**: Typical LSP server memory footprint per document:
- **Source text**: ~1-2 bytes per character (UTF-8)
- **Tokens**: ~40-80 bytes per token (object overhead + metadata)
- **CST**: ~100-200 bytes per node (Chevrotain CST)
- **AST**: ~80-120 bytes per node (minimal)
- **Symbol table**: ~60-100 bytes per symbol (name, type, location)

**Example**: 1000-line CRMScript file (~40KB source):
- Tokens: ~2000 tokens × 60 bytes = 120KB
- CST: ~3000 nodes × 150 bytes = 450KB
- AST: ~1500 nodes × 100 bytes = 150KB
- Symbols: ~100 symbols × 80 bytes = 8KB
- **Total per file**: ~770KB (rounded to 1MB for overhead)

**Scaling**:
- 50 files: ~50MB (constitution target: <200MB steady-state) ✅
- 100 files: ~100MB (clarification SC-006: 500MB with LRU eviction) ✅
- 200 files: ~200MB (requires LRU eviction)

### 3.2 LRU Eviction Strategy

**Research Finding**: LRU (Least Recently Used) eviction optimal for IDE workloads:
- Active files: User is editing (high access frequency)
- Background files: Imported/referenced (medium frequency)
- Cold files: Opened once, not accessed (low frequency)

**Best Practice**:
```typescript
class DocumentCache {
  private lru: Map<string, CacheEntry>; // Maintains insertion order
  private maxEntries = 100;

  get(uri: string): CacheEntry | undefined {
    const entry = this.lru.get(uri);
    if (entry) {
      // Move to end (most recently used)
      this.lru.delete(uri);
      this.lru.set(uri, entry);
    }
    return entry;
  }

  set(uri: string, entry: CacheEntry): void {
    this.lru.delete(uri); // Remove if exists
    this.lru.set(uri, entry);
    
    // Evict oldest if over limit
    if (this.lru.size > this.maxEntries) {
      const oldest = this.lru.keys().next().value;
      this.lru.delete(oldest);
    }
  }
}
```

**Decision**:
- **Soft limit**: 100 documents in memory (clarification Q3)
- **Hard limit**: 500MB process memory (Node.js `--max-old-space-size=500`)
- **Eviction policy**: LRU with access on:
  - `textDocument/didOpen`, `didChange`, `didSave`
  - LSP requests (completion, hover, definition, etc.)
  - Cross-file references (imports, function calls)
- **Evicted data**: CST, AST, symbol table (keep source text for re-parse)

### 3.3 Memory Monitoring

**Research Finding**: Node.js provides `process.memoryUsage()`:
```typescript
const usage = process.memoryUsage();
// usage.heapUsed: ~actual memory consumption
// usage.heapTotal: V8 heap size
// usage.external: C++ objects (buffers)
```

**Best Practice**: Periodic memory check (every 10 document operations):
```typescript
if (usage.heapUsed > 450 * 1024 * 1024) { // 450MB threshold
  this.aggressiveEvict(); // Force LRU eviction
  global.gc?.(); // Trigger GC if --expose-gc enabled
}
```

**Decision**: Log memory usage (FR-015) every 10 document operations. Alert if >450MB, trigger eviction.

---

## 4. LSP Protocol Implementation

### 4.1 Core LSP Capabilities

**Research Finding**: LSP defines 40+ methods. High-priority subset for initial implementation:

**Lifecycle**:
- `initialize`: Server capabilities negotiation
- `initialized`: Confirm connection
- `shutdown`, `exit`: Graceful termination

**Text Synchronization** (FR-006):
- `textDocument/didOpen`: Load document into cache
- `textDocument/didChange`: Incremental sync
- `textDocument/didSave`: Trigger extended analysis (optional)
- `textDocument/didClose`: Evict from cache (if LRU allows)

**Language Features** (P1 - FR-002..FR-011):
- `textDocument/publishDiagnostics`: Push errors/warnings
- `textDocument/completion`: Code completion
- `textDocument/hover`: Symbol info on hover
- `textDocument/definition`: Go-to-definition
- `textDocument/documentSymbol`: Outline view
- `textDocument/semanticTokens/full`: Syntax highlighting

**Configuration** (FR-017, FR-018):
- `workspace/didChangeConfiguration`: React to settings changes

**Best Practice**: Implement capabilities incrementally, declare in `initialize` response:
```typescript
{
  capabilities: {
    textDocumentSync: { ... },
    completionProvider: { triggerCharacters: ['.'] },
    hoverProvider: true,
    definitionProvider: true,
    documentSymbolProvider: true,
    semanticTokensProvider: { ... }
  }
}
```

**Decision**: Phased rollout per todo list priorities (diagnostics → completion → navigation → semantic tokens).

### 4.2 Diagnostics Publishing

**Research Finding**: `publishDiagnostics` is push-based (server → client). Best practices:
- **Throttle**: Don't publish on every keystroke (use debounced parse)
- **Severity levels**: Error (blocks), Warning (style), Information (hints), Hint (suggestions)
- **Diagnostic codes**: Stable, prefixed codes for suppressions (e.g., `CRMSCRIPT_E001`)
- **Related information**: Link multiple locations (e.g., duplicate definitions)

**Pattern**:
```typescript
connection.sendDiagnostics({
  uri: documentUri,
  diagnostics: [
    {
      severity: DiagnosticSeverity.Error,
      range: { start: { line: 5, character: 10 }, end: { line: 5, character: 15 } },
      message: "Undefined variable 'foo'",
      code: "CRMSCRIPT_E003",
      source: "crmscript-lsp"
    }
  ]
});
```

**Decision**: Publish diagnostics after debounced parse (40ms delay). Use stable codes per FR-019.

### 4.3 Completion Items

**Research Finding**: Completion performance critical for UX. Best practices:
- **Lazy resolve**: Return minimal `CompletionItem` list, populate `documentation` on `completionItem/resolve`
- **Filtering**: Client-side filtering faster than server-side (send all relevant items)
- **Ranking**: Use `sortText` for custom ordering (e.g., local variables before globals)
- **Snippets**: Use `insertTextFormat: InsertTextFormat.Snippet` for placeholders

**Pattern**:
```typescript
{
  label: "myFunction",
  kind: CompletionItemKind.Function,
  sortText: "0_myFunction", // Local function (high priority)
  insertText: "myFunction($1, $2)$0", // Snippet with placeholders
  insertTextFormat: InsertTextFormat.Snippet,
  detail: "void myFunction(String arg1, Integer arg2)", // Signature
  // documentation: Lazy-loaded on resolve
}
```

**Decision**: 
- Return all in-scope symbols + API methods (<100ms per FR-013)
- Lazy-load documentation from YAML on `resolve` (FR-012)
- Rank: local vars > function params > global vars > API methods

### 4.4 Semantic Tokens

**Research Finding**: Semantic tokens provide fine-grained syntax highlighting beyond TextMate grammars. Two modes:
- **Full**: Return all tokens for entire document
- **Range**: Return tokens for visible range (viewport optimization)

**Legend Registration**:
```typescript
semanticTokensProvider: {
  legend: {
    tokenTypes: ['namespace', 'class', 'enum', 'interface', 'struct', 
                 'typeParameter', 'type', 'parameter', 'variable', 
                 'property', 'enumMember', 'decorator', 'event', 
                 'function', 'method', 'macro', 'label', 'comment', 
                 'string', 'keyword', 'number', 'regexp', 'operator'],
    tokenModifiers: ['declaration', 'definition', 'readonly', 'static',
                     'deprecated', 'abstract', 'async', 'modification',
                     'documentation', 'defaultLibrary']
  },
  full: true,
  range: false // Optional optimization
}
```

**Encoding**: Delta-encoded integers (line delta, char delta, length, token type index, modifiers bitmask).

**Decision**: Implement `full` mode with standard LSP legend per FR-011. Encode using vscode-languageserver helpers. Target <40ms per SC-004.

---

## 5. YAML API Enrichment

### 5.1 YAML Parsing & Validation

**Research Finding**: CRMScript API definitions in YAML format. Requirements:
- Parse YAML safely (avoid code execution)
- Validate structure (API methods, parameters, return types)
- Handle malformed/incomplete files gracefully (clarification Q1)

**Libraries**:
- **js-yaml**: Mature, safe parser (`safeLoad` prevents code execution)
- **yaml**: Modern, fast, better error messages

**Best Practice**:
```typescript
import yaml from 'js-yaml';

try {
  const api = yaml.load(yamlContent, { schema: yaml.FAILSAFE_SCHEMA });
  // Validate structure
  if (!api.methods || !Array.isArray(api.methods)) {
    throw new Error("Invalid API schema");
  }
} catch (error) {
  logger.error("YAML parse failed", { error: error.message });
  // Fall back to base features (clarification Q1, option B)
  return null;
}
```

**Decision**:
- Use `js-yaml` with `FAILSAFE_SCHEMA` (no custom tags, no code execution per clarification Q2)
- Graceful degradation on parse failure: log error, skip API enrichment, provide base LSP features
- Cache parsed YAML in memory (invalidate on file change)

### 5.2 API Method Signature Extraction

**Research Finding**: Typical API YAML structure:
```yaml
methods:
  - name: "sendEmail"
    parameters:
      - name: "to"
        type: "String"
        required: true
      - name: "subject"
        type: "String"
        required: true
      - name: "body"
        type: "String"
        required: false
    returnType: "Bool"
    description: "Sends an email to the specified recipient"
```

**Extraction Pattern**:
```typescript
interface ApiMethod {
  name: string;
  parameters: Array<{ name: string; type: string; required: boolean }>;
  returnType: string;
  description?: string;
}

function extractApiMethods(yaml: any): ApiMethod[] {
  return yaml.methods.map(m => ({
    name: m.name,
    parameters: m.parameters || [],
    returnType: m.returnType || 'void',
    description: m.description
  }));
}
```

**Decision**: Extract API methods into structured format for:
- Completion items (FR-012)
- Hover documentation (FR-012)
- Signature help (future enhancement, not in scope)

---

## 6. Configuration Management

### 6.1 VS Code Configuration Schema

**Research Finding**: LSP configuration via `workspace/didChangeConfiguration`. VS Code settings defined in `package.json`:
```json
{
  "contributes": {
    "configuration": {
      "title": "CRMScript",
      "properties": {
        "crmscript.apiYamlPath": {
          "type": "string",
          "default": "",
          "description": "Path to API definitions YAML file"
        },
        "crmscript.diagnostics.enabled": {
          "type": "boolean",
          "default": true,
          "description": "Enable/disable diagnostics"
        },
        "crmscript.logging.level": {
          "type": "string",
          "enum": ["error", "warn", "info", "debug"],
          "default": "info",
          "description": "Logging verbosity"
        }
      }
    }
  }
}
```

**Best Practice**: Namespace settings with `crmscript.` prefix. Provide defaults for all settings.

**Decision**: 
- FR-017: `crmscript.apiYamlPath` (string, default: empty)
- FR-018: `crmscript.diagnostics.enabled` (boolean, default: true)
- Additional: `crmscript.logging.level` (string enum, default: "info")

### 6.2 Dynamic Configuration Updates

**Research Finding**: LSP receives `workspace/didChangeConfiguration` when settings change. Server must:
1. React to configuration changes without restart
2. Re-initialize affected subsystems (e.g., reload YAML on path change)
3. Preserve state (e.g., cached documents)

**Pattern**:
```typescript
connection.onDidChangeConfiguration(change => {
  const settings = change.settings.crmscript;
  
  if (settings.apiYamlPath !== currentConfig.apiYamlPath) {
    reloadApiYaml(settings.apiYamlPath);
  }
  
  if (settings.diagnostics.enabled !== currentConfig.diagnostics.enabled) {
    if (!settings.diagnostics.enabled) {
      clearAllDiagnostics();
    } else {
      revalidateAllDocuments();
    }
  }
  
  currentConfig = settings;
});
```

**Decision**: Implement hot-reload for all config changes without server restart per FR-017, FR-018.

---

## 7. Logging & Observability

### 7.1 Structured Logging Format

**Research Finding**: JSON logging enables:
- Machine-readable log parsing
- Log aggregation (ELK, Splunk, CloudWatch)
- Privacy-safe logs (exclude source code per FR-015)

**Schema**:
```typescript
interface LogEntry {
  timestamp: string;       // ISO 8601
  level: 'error' | 'warn' | 'info' | 'debug';
  message: string;
  context?: {
    documentUri?: string;
    operation?: string;    // e.g., "parse", "completion", "hover"
    durationMs?: number;
    tokenCount?: number;
    symbolCount?: number;
    memoryUsageMB?: number;
  };
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}
```

**Best Practice**: Write to stderr (LSP stdout reserved for protocol), one JSON object per line.

**Decision**: Implement structured logger per FR-015, SC-010:
- Log parse operations (duration, token count, error recovery)
- Log LSP requests (operation, duration, result count)
- Log memory usage (every 10 operations)
- Log configuration changes
- **Exclude**: Source code content, user data

### 7.2 Performance Instrumentation

**Research Finding**: High-resolution timing via `performance.now()`:
```typescript
const start = performance.now();
// ... operation ...
const duration = performance.now() - start;
logger.info("Parse completed", { durationMs: duration.toFixed(2) });
```

**Decision**: Instrument all performance-critical operations:
- Parse (target: <50ms p95 per SC-001)
- Completion (target: <100ms p95 per SC-002)
- Semantic tokens (target: <40ms p95 per SC-004)
- Memory checks (every 10 operations)

---

## 8. Testing Strategy

### 8.1 Test Pyramid

**Research Finding**: LSP server testing layers:
1. **Unit tests**: Parser rules, lexer tokens, symbol resolution (fast, isolated)
2. **Integration tests**: LSP request/response cycles (moderate, uses test harness)
3. **Contract tests**: LSP protocol compliance (slow, uses real client)
4. **Performance tests**: Benchmark against targets (slow, requires corpus)

**Coverage Targets** (Constitution Principle III):
- Parser & semantic modules: ≥90% (SC-008)
- LSP handlers: ≥80%
- Utils: ≥70%

**Current Status**: 97/98 tests passing (parser + lexer coverage)

**Decision**: 
- Expand unit tests for semantic analysis (FR-003, FR-005, FR-020)
- Add integration tests for LSP features (completion, hover, definition)
- Add performance regression tests (<50ms parse, <100ms completion)

### 8.2 Test Fixtures

**Research Finding**: Parser tests require representative CRMScript samples:
- **Positive tests**: Valid syntax (should parse without errors)
- **Negative tests**: Invalid syntax (should produce specific diagnostics)
- **Edge cases**: Boundary conditions (empty files, large files, deeply nested structures)

**Best Practice**: Store test fixtures in `tests/fixtures/`:
```
tests/
├── fixtures/
│   ├── valid/
│   │   ├── simple-function.crmscript
│   │   ├── nested-structs.crmscript
│   │   └── all-features.crmscript
│   ├── invalid/
│   │   ├── syntax-error.crmscript
│   │   ├── undefined-variable.crmscript
│   │   └── duplicate-declaration.crmscript
│   └── performance/
│       └── large-file-1000-lines.crmscript
```

**Decision**: Organize fixtures by category, reference in tests via relative paths.

---

## 9. Risks & Mitigations

### 9.1 Grammar Ambiguities

**Risk**: CRMScript grammar may contain ambiguities (e.g., operator precedence, statement vs expression context).

**Impact**: Parser conflicts, incorrect AST, failed tests.

**Mitigation**:
- Implement grammar verbatim from `assets/crmscript-grammar.txt` (Constitution Principle I)
- Add disambiguating lookahead where needed (Chevrotain `GATE` feature)
- Document ambiguities in `research.md` (this file) and seek clarification

**Status**: Grammar file provided, review during parser expansion (todo item).

### 9.2 Performance Regression

**Risk**: Feature additions (API enrichment, semantic analysis) may degrade performance below targets (<50ms parse, <100ms completion).

**Impact**: User experience degradation, constitution violation.

**Mitigation**:
- Performance test harness with automated benchmarks (todo item)
- Profile with Chrome DevTools / Node.js `--prof` before merge
- Incremental optimization (line-scoped reparse, lazy AST conversion, LRU eviction)

**Status**: Performance harness planned (SC-001..SC-010 targets defined).

### 9.3 Memory Leaks

**Risk**: Document cache, symbol tables, or event listeners may leak memory over time.

**Impact**: Server crashes, degraded performance, constitution violation (<500MB limit).

**Mitigation**:
- Implement LRU eviction (100 document limit, clarification Q3)
- Periodic memory monitoring (log every 10 operations, alert at >450MB)
- Integration tests with 100+ document opens/closes
- Node.js `--expose-gc` for manual GC triggers in tests

**Status**: LRU eviction designed (see Section 3.2), monitoring planned (FR-015).

### 9.4 YAML Schema Evolution

**Risk**: API YAML schema may change over time (new fields, deprecated methods, breaking changes).

**Impact**: Parser errors, missing completions, incorrect hover info.

**Mitigation**:
- Schema versioning (detect version field in YAML)
- Graceful degradation on parse failure (clarification Q1, option B)
- Validation with Zod or JSON Schema (fail fast on startup)
- Warn user on unsupported schema version

**Status**: Graceful degradation confirmed (clarification Q1), versioning strategy TBD.

---

## 10. Open Questions

### 10.1 Resolved via Clarifications (Session 2025-10-20)

1. ✅ **YAML failure handling**: Graceful degradation to base features (log errors, skip API enrichment)
2. ✅ **Code execution during analysis**: Static analysis only (no eval, no subprocess execution)
3. ✅ **Memory limits**: 500MB process limit, LRU eviction beyond 100 documents
4. ✅ **Rapid edit prioritization**: Cancel stale parse requests, process only latest version

### 10.2 Remaining Unknowns

1. **Grammar precedence rules**: Need explicit operator precedence table from `assets/crmscript-grammar.txt`
   - **Impact**: Parser accuracy, test coverage
   - **Resolution**: Extract during "Expand parser" todo item, document in parser.ts

2. **Multi-file support**: Does CRMScript support imports/includes?
   - **Impact**: Cross-file symbol resolution, go-to-definition across files
   - **Resolution**: Review grammar file, assume single-file initially (most LSPs start single-file)

3. **Type system details**: Full type rules (coercion, compatibility, generic types?)
   - **Impact**: Type validation accuracy (FR-005), array dimension checks (FR-020)
   - **Resolution**: Defer advanced type checking to future iterations, implement basic type matching initially

4. **API YAML schema**: Formal schema definition (JSON Schema? Custom?)
   - **Impact**: Validation strictness, error messages
   - **Resolution**: Inspect provided YAML file during implementation, infer schema, document in `data-model.md`

---

## 11. Next Steps (Phase 1)

With research complete, proceed to Phase 1 deliverables:

1. ✅ **research.md** (this file) - Complete
2. ⏳ **data-model.md** - Extract entities from spec.md (Symbol, Scope, Diagnostic, etc.)
3. ⏳ **contracts/** - Document LSP protocol contracts (if custom extensions needed)
4. ⏳ **quickstart.md** - Developer onboarding guide
5. ⏳ **update-agent-context.ps1** - Update agent context with current stack

---

## 12. References

### Chevrotain Documentation
- [Chevrotain Parser Guide](https://chevrotain.io/docs/guide/introduction.html)
- [Error Recovery](https://chevrotain.io/docs/guide/error_recovery.html)
- [Performance Optimization](https://chevrotain.io/docs/guide/performance.html)

### LSP Specification
- [LSP 3.17 Specification](https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/)
- [LSP Capabilities](https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/#serverCapabilities)

### Node.js & TypeScript
- [Node.js Performance Hooks](https://nodejs.org/api/perf_hooks.html)
- [Node.js Memory Management](https://nodejs.org/en/docs/guides/diagnostics-memory-leaks/)
- [TypeScript Compiler API](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API)

### Best Practice Articles
- [Building Language Servers - VS Code Docs](https://code.visualstudio.com/api/language-extensions/language-server-extension-guide)
- [Incremental Parsing Strategies](https://tree-sitter.github.io/tree-sitter/using-parsers#incremental-parsing)
- [LRU Cache Implementation Patterns](https://en.wikipedia.org/wiki/Cache_replacement_policies#Least_recently_used_(LRU))

---

**Status**: ✅ Phase 0 Complete - Ready for Phase 1 (data-model.md generation)
