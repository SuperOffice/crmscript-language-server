# Phase 1: Data Model

**Feature**: CRMScript Language Server  
**Branch**: 001-crmscript-language-server  
**Date**: 2025-10-20  
**Status**: Data Model Design Complete

---

## Overview

This document defines the core data entities, their fields, relationships, and validation rules for the CRMScript Language Server. The model supports parsing, semantic analysis, diagnostics, and LSP feature implementation (completion, hover, definition, symbols, semantic tokens).

---

## 1. Core Parsing Entities

### 1.1 SourceDocument

Represents an opened CRMScript document managed by the language server.

**Fields**:
- `uri: string` - Unique document identifier (file:// URI or untitled:// for unsaved files)
- `version: number` - Document version number (incremented on each change per LSP protocol)
- `content: string` - Full text content of the document
- `languageId: string` - Language identifier (always "crmscript")
- `lineStarts: number[]` - Byte offsets of each line start (for position mapping)
- `tokens: Token[] | null` - Cached lexer output (null if not yet lexed)
- `cst: CstNode | null` - Cached Concrete Syntax Tree (null if parse failed/not yet parsed)
- `ast: AstNode | null` - Cached Abstract Syntax Tree (null if not yet converted or parse failed)
- `symbolTable: SymbolTable | null` - Cached symbol table (null if semantic analysis not yet run)
- `diagnostics: Diagnostic[]` - Current diagnostics (syntax + semantic errors/warnings)
- `lastAccessTime: number` - Timestamp of last access (for LRU eviction, `Date.now()`)
- `parseError: ParseError | null` - Last parse error if any (for recovery tracking)

**Validation Rules**:
- `uri` must be non-empty and valid URI format
- `version` must be non-negative integer, monotonically increasing
- `content` must be valid UTF-8 string
- `lineStarts[0]` must be 0 (first line starts at offset 0)
- `lastAccessTime` must be updated on any read/write operation

**Relationships**:
- Has many `Token` (via `tokens` field)
- Has one `CstNode` root (via `cst` field)
- Has one `AstNode` root (via `ast` field)
- Has one `SymbolTable` (via `symbolTable` field)
- Has many `Diagnostic` (via `diagnostics` field)

**Lifecycle**:
1. Created on `textDocument/didOpen`
2. Updated on `textDocument/didChange` (version++, content modified, caches invalidated)
3. Accessed on LSP requests (completion, hover, etc.) - updates `lastAccessTime`
4. Evicted from cache when LRU limit exceeded (100 documents per clarification Q3)
5. Removed on `textDocument/didClose` (if not pinned by LRU)

---

### 1.2 Token

Represents a single lexical token produced by the Chevrotain lexer.

**Fields**:
- `tokenType: TokenType` - Token type (keyword, identifier, literal, operator, etc.)
- `image: string` - Actual text content (e.g., "function", "myVar", "123")
- `startOffset: number` - Byte offset from document start (0-indexed)
- `endOffset: number` - Byte offset of last character + 1 (exclusive end)
- `startLine: number` - Line number (1-indexed per LSP convention)
- `startColumn: number` - Column number (1-indexed per LSP convention)
- `endLine: number` - End line number (1-indexed)
- `endColumn: number` - End column number (1-indexed)

**Validation Rules**:
- `startOffset` < `endOffset`
- `image` length must equal `endOffset - startOffset` (unless escaped/normalized)
- `startLine` ≤ `endLine`
- `startColumn` ≤ `endColumn` (if same line)
- `tokenType` must be one of defined `TokenType` enum values

**Relationships**:
- Belongs to one `SourceDocument`
- Referenced by `CstNode` (terminal nodes)

**Lifecycle**:
1. Created during lexing phase (`lexer.tokenize(content)`)
2. Cached in `SourceDocument.tokens`
3. Invalidated on document change (incremental: only affected token range)
4. Reused for incremental parsing when unchanged

---

### 1.3 CstNode (Concrete Syntax Tree Node)

Represents a node in the Chevrotain-generated Concrete Syntax Tree (preserves all grammar details).

**Fields**:
- `name: string` - Grammar rule name (e.g., "statement", "expression", "variableDeclaration")
- `children: Record<string, CstElement[]>` - Child nodes/tokens keyed by production label
  - `CstElement = CstNode | Token` (union type)
- `location: Location` - Source location (start/end positions)
- `recoveredNode: boolean` - True if this node was created via error recovery

**Validation Rules**:
- `name` must match a grammar rule name from parser definition
- `children` keys must match grammar rule labels (e.g., "lhs", "operator", "rhs")
- `location.start` must precede `location.end`
- If `recoveredNode` is true, must have corresponding diagnostic

**Relationships**:
- Belongs to one `SourceDocument` (via `cst` root)
- Has many child `CstNode` or `Token` (recursive tree structure)
- Parent of `AstNode` (converted from CST)

**Lifecycle**:
1. Created during parsing phase (`parser.parse(tokens)`)
2. Cached in `SourceDocument.cst`
3. Invalidated on document change (incremental: only affected subtree)
4. Used for precise source mapping (formatting, folding ranges)
5. Converted to AST lazily for semantic analysis

---

### 1.4 AstNode (Abstract Syntax Tree Node)

Represents a node in the simplified Abstract Syntax Tree (drops syntactic details, focuses on semantics).

**Fields**:
- `type: AstNodeType` - Node type (e.g., "FunctionDeclaration", "VariableDeclaration", "BinaryExpression")
- `range: Range` - Source location (LSP Range with start/end positions)
- `children: AstNode[]` - Child nodes (ordered list)
- `properties: Record<string, any>` - Node-specific properties
  - Examples:
    - `FunctionDeclaration`: `{ name: string, parameters: Parameter[], returnType: string | null }`
    - `VariableDeclaration`: `{ name: string, type: string | null, initializer: AstNode | null }`
    - `BinaryExpression`: `{ operator: string, left: AstNode, right: AstNode }`

**Validation Rules**:
- `type` must be one of defined `AstNodeType` enum values
- `range.start` must precede `range.end`
- `properties` must match schema for given `type` (validated via TypeScript discriminated unions)
- `children` must be valid for node type (e.g., `FunctionDeclaration` has exactly 1 body child)

**Relationships**:
- Belongs to one `SourceDocument` (via `ast` root)
- Has many child `AstNode` (recursive tree structure)
- References `Symbol` entries (via semantic analysis)

**Lifecycle**:
1. Converted from `CstNode` lazily on first semantic analysis request
2. Cached in `SourceDocument.ast`
3. Invalidated on document change (full or incremental)
4. Traversed for symbol resolution, type checking, diagnostics generation

---

### 1.5 Location & Range

**Location** (Chevrotain format):
```typescript
interface Location {
  startOffset: number;
  startLine: number;
  startColumn: number;
  endOffset: number;
  endLine: number;
  endColumn: number;
}
```

**Range** (LSP format):
```typescript
interface Range {
  start: Position; // { line: number (0-indexed), character: number (0-indexed) }
  end: Position;
}
```

**Conversion**: Chevrotain uses 1-indexed lines/columns; LSP uses 0-indexed. Converter function required.

---

## 2. Semantic Analysis Entities

### 2.1 SymbolTable

Manages scopes and symbol definitions within a document.

**Fields**:
- `documentUri: string` - Associated document URI
- `globalScope: Scope` - Root scope (file-level declarations)
- `scopes: Map<string, Scope>` - All scopes keyed by unique scope ID
- `symbols: Map<string, Symbol>` - All symbols keyed by unique symbol ID

**Validation Rules**:
- `globalScope` must exist and have `parentScope = null`
- All `scopes` entries must form a tree rooted at `globalScope`
- `symbols` entries must reference valid `scopes`

**Relationships**:
- Belongs to one `SourceDocument`
- Has one root `Scope` (global)
- Has many `Scope` (nested scopes)
- Has many `Symbol` (declarations)

**Lifecycle**:
1. Created during first semantic analysis pass
2. Cached in `SourceDocument.symbolTable`
3. Invalidated on document change (incremental: only affected scopes)
4. Queried for completion, hover, definition, document symbols

---

### 2.2 Scope

Represents a lexical scope (file, function, block, struct).

**Fields**:
- `id: string` - Unique scope identifier (e.g., "global", "func_myFunc_L10", "block_L15")
- `kind: ScopeKind` - Scope type: "global" | "function" | "block" | "struct"
- `range: Range` - Source range covered by this scope
- `parentScope: Scope | null` - Parent scope (null for global scope)
- `childScopes: Scope[]` - Nested child scopes
- `symbols: Map<string, Symbol>` - Symbols defined directly in this scope (not inherited)

**Validation Rules**:
- `id` must be unique within document
- `parentScope` must be null only for global scope
- `range` must be contained within parent scope's range (if parent exists)
- `kind` must match scope structure (e.g., function body is "block" or "function" kind)

**Relationships**:
- Belongs to one `SymbolTable`
- Has one parent `Scope` (or null for global)
- Has many child `Scope` (nested scopes)
- Has many `Symbol` (declarations in this scope)

**Lifecycle**:
1. Created during symbol table construction (AST traversal)
2. Nested scopes created for functions, blocks (`{ }`), structs
3. Invalidated when containing AST nodes change
4. Queried for symbol resolution (lookup walks parent chain)

---

### 2.3 Symbol

Represents a declared identifier (variable, function, struct, parameter).

**Fields**:
- `id: string` - Unique symbol identifier (e.g., "var_myVar_L10_C5")
- `name: string` - Symbol name (e.g., "myVar", "myFunction")
- `kind: SymbolKind` - Symbol type: "variable" | "function" | "parameter" | "struct" | "structMember"
- `type: string | null` - Declared type (e.g., "Integer", "String", "MyStruct") or null if inferred
- `range: Range` - Source range of the declaration (name identifier)
- `selectionRange: Range` - Range of just the identifier (for go-to-definition target)
- `scope: Scope` - Containing scope
- `detail: string | null` - Additional info (e.g., function signature, struct member list)
- `documentation: string | null` - Doc comment or API YAML description
- `references: Range[]` - All reference locations (for find-all-references, future)

**Validation Rules**:
- `id` must be unique within document
- `name` must be non-empty and valid identifier
- `kind` must be one of defined `SymbolKind` enum values
- `range` must be within `scope.range`
- `selectionRange` must be within `range`
- For `kind = "function"`: `detail` should contain signature (e.g., "void myFunc(Integer x)")
- For `kind = "structMember"`: `scope.kind` must be "struct"

**Relationships**:
- Belongs to one `SymbolTable`
- Belongs to one `Scope` (declaring scope)
- Referenced by `AstNode` (variable references, function calls)
- May reference API YAML entry (for imported functions)

**Lifecycle**:
1. Created during symbol table construction (AST traversal)
2. Populated with type info from declarations or inferred from usage
3. Enriched with documentation from doc comments or API YAML
4. Queried for completion, hover, definition, document symbols
5. Updated with references on demand (find-all-references, future)

---

## 3. Diagnostics Entities

### 3.1 Diagnostic

Represents a syntax or semantic error/warning/hint.

**Fields**:
- `range: Range` - Source range of the diagnostic
- `severity: DiagnosticSeverity` - Error (1) | Warning (2) | Information (3) | Hint (4)
- `code: string` - Stable diagnostic code (e.g., "CRMSCRIPT_E001", "CRMSCRIPT_W005")
- `message: string` - Human-readable error message
- `source: string` - Source identifier (always "crmscript-lsp")
- `relatedInformation: DiagnosticRelatedInformation[]` - Related locations (e.g., duplicate declaration points to first)
- `tags: DiagnosticTag[]` - Optional tags (e.g., "Unnecessary", "Deprecated")

**DiagnosticRelatedInformation**:
```typescript
interface DiagnosticRelatedInformation {
  location: Location; // { uri: string, range: Range }
  message: string;
}
```

**Validation Rules**:
- `range` must be valid (start precedes end)
- `severity` must be 1-4
- `code` must follow `CRMSCRIPT_[E|W|I|H]NNN` format (E=Error, W=Warning, I=Info, H=Hint, NNN=number)
- `message` must be non-empty and actionable
- `source` must be "crmscript-lsp"

**Relationships**:
- Belongs to one `SourceDocument` (via `diagnostics` array)
- May reference multiple `DiagnosticRelatedInformation` locations

**Lifecycle**:
1. Created during parsing (syntax errors) or semantic analysis (semantic errors)
2. Added to `SourceDocument.diagnostics` array
3. Published via `textDocument/publishDiagnostics` (debounced 40ms)
4. Cleared on document change (replaced with new diagnostics after re-analysis)

**Diagnostic Code Categories**:
- **E001-E099**: Syntax errors (unterminated string, unexpected token, missing delimiter)
- **E100-E199**: Semantic errors (undefined variable, duplicate declaration, type mismatch)
- **E200-E299**: Validation errors (array dimension mismatch, invalid struct member)
- **W001-W099**: Warnings (unused variable, excessive nesting)
- **I001-I099**: Information (hint for API usage, style suggestion)

---

### 3.2 ParseError

Tracks parser error recovery state.

**Fields**:
- `tokenImage: string` - Unexpected token text
- `tokenType: TokenType` - Unexpected token type
- `location: Location` - Error location
- `expectedTokens: TokenType[]` - Expected token types (from parser context)
- `recoveryToken: TokenType | null` - Token used for recovery (e.g., Semicolon, RCurly)
- `message: string` - Error message

**Validation Rules**:
- `location` must be valid
- `expectedTokens` should be non-empty (unless EOF error)
- `recoveryToken` must be one of defined recovery tokens (Semicolon, RCurly, EOF)

**Relationships**:
- Belongs to one `SourceDocument` (via `parseError` field)
- Converted to `Diagnostic` for publishing

**Lifecycle**:
1. Created during parsing when error recovery triggers
2. Stored in `SourceDocument.parseError`
3. Converted to `Diagnostic` with code CRMSCRIPT_E0XX
4. Cleared on successful parse

---

## 4. LSP Feature Entities

### 4.1 CompletionEntry

Represents a single completion suggestion.

**Fields**:
- `label: string` - Display text (e.g., "myVariable", "myFunction")
- `kind: CompletionItemKind` - LSP kind (Variable=6, Function=3, Keyword=14, Struct=7, etc.)
- `detail: string | null` - Type or signature (e.g., "Integer", "void myFunc(String x)")
- `documentation: string | MarkupContent | null` - Detailed description (lazy-loaded)
- `sortText: string` - Sorting key (e.g., "0_local", "1_global", "2_api" for priority)
- `filterText: string | null` - Text used for client-side filtering (default: same as label)
- `insertText: string` - Text to insert (may be snippet with placeholders)
- `insertTextFormat: InsertTextFormat` - PlainText (1) | Snippet (2)
- `textEdit: TextEdit | null` - Precise edit to apply (replace range + new text)
- `additionalTextEdits: TextEdit[]` - Extra edits (e.g., add import, future)
- `data: any` - Opaque data for lazy resolution (e.g., symbol ID, API method ID)

**Validation Rules**:
- `label` must be non-empty
- `kind` must be valid `CompletionItemKind` (1-25)
- `sortText` format determines priority: prefix "0_" for high priority, "9_" for low
- `insertTextFormat` must match `insertText` content (snippet syntax if format=2)
- `textEdit` range must overlap with trigger position

**Relationships**:
- Derived from `Symbol` (local scope) or `ApiMethod` (API YAML)
- Returned by `textDocument/completion` handler
- Resolved via `completionItem/resolve` (lazy-load `documentation`)

**Lifecycle**:
1. Generated on `textDocument/completion` request
2. Filtered by scope (local vars, params, globals, API methods)
3. Sorted by `sortText` (local first, API last)
4. Returned as `CompletionList` (may be incomplete if >1000 items)
5. Resolved on user selection via `completionItem/resolve` (populate documentation)

---

### 4.2 HoverInfo

Represents hover information for a symbol at a given position.

**Fields**:
- `contents: MarkupContent | string` - Hover text (Markdown or plain text)
- `range: Range | null` - Hover target range (symbol identifier range)

**MarkupContent**:
```typescript
interface MarkupContent {
  kind: "plaintext" | "markdown";
  value: string;
}
```

**Validation Rules**:
- `contents` must be non-empty
- If `range` provided, must match symbol identifier range

**Relationships**:
- Derived from `Symbol` (type, signature, documentation) or `ApiMethod`
- Returned by `textDocument/hover` handler

**Lifecycle**:
1. Generated on `textDocument/hover` request
2. Lookup symbol at cursor position (resolve to declaration)
3. Format contents: type/signature + documentation
4. Return with symbol range for highlighting

**Content Format** (Markdown example):
```markdown
**Integer** `myVariable`

Local variable declared at line 10.

---
*Type*: Integer  
*Scope*: function `myFunc`
```

---

### 4.3 DefinitionLink

Represents a go-to-definition target.

**Fields**:
- `targetUri: string` - Target document URI (same document for MVP, cross-file future)
- `targetRange: Range` - Full declaration range (entire declaration statement)
- `targetSelectionRange: Range` - Identifier range (cursor target)
- `originSelectionRange: Range | null` - Source identifier range (where user triggered)

**Validation Rules**:
- `targetUri` must be valid URI
- `targetSelectionRange` must be within `targetRange`
- `originSelectionRange` (if provided) must match trigger position

**Relationships**:
- Links source reference to target `Symbol` declaration
- Returned by `textDocument/definition` handler

**Lifecycle**:
1. Generated on `textDocument/definition` request
2. Lookup symbol at cursor position (reference resolution)
3. Find declaration in symbol table
4. Return link with target ranges

---

### 4.4 DocumentSymbol

Represents a symbol in the document outline (hierarchical).

**Fields**:
- `name: string` - Symbol name (e.g., "myFunction", "MyStruct")
- `detail: string | null` - Additional info (e.g., signature, type)
- `kind: SymbolKind` - LSP symbol kind (Function=12, Variable=13, Struct=23, etc.)
- `range: Range` - Full symbol range (entire declaration + body)
- `selectionRange: Range` - Identifier range (cursor target for outline selection)
- `children: DocumentSymbol[]` - Nested symbols (e.g., struct members, nested functions)
- `deprecated: boolean` - Whether symbol is deprecated (future, tags)
- `tags: SymbolTag[]` - Tags (e.g., Deprecated=1)

**Validation Rules**:
- `name` must be non-empty
- `kind` must be valid `SymbolKind` (1-26)
- `selectionRange` must be within `range`
- `children` must be valid for symbol kind (e.g., struct has member children)

**Relationships**:
- Derived from `Symbol` entries in `SymbolTable`
- Returned by `textDocument/documentSymbol` handler

**Lifecycle**:
1. Generated on `textDocument/documentSymbol` request
2. Extract top-level symbols from symbol table (functions, structs, globals)
3. Build hierarchy (struct members nested under struct)
4. Return as flat or hierarchical list (LSP supports both)

---

### 4.5 SemanticToken

Represents semantic highlighting information (delta-encoded).

**Fields** (encoded as integer array):
- `deltaLine: number` - Line offset from previous token (0 for same line)
- `deltaStartChar: number` - Column offset from previous token (or 0 for new line)
- `length: number` - Token length in characters
- `tokenType: number` - Index into semantic tokens legend (0-based)
- `tokenModifiers: number` - Bitmask of modifiers (0=none, 1=declaration, 2=definition, etc.)

**Legend** (registered in server capabilities):
```typescript
{
  tokenTypes: [
    "namespace", "class", "enum", "interface", "struct",    // 0-4
    "typeParameter", "type", "parameter", "variable",       // 5-8
    "property", "enumMember", "decorator", "event",         // 9-12
    "function", "method", "macro", "label",                 // 13-16
    "comment", "string", "keyword", "number",               // 17-20
    "regexp", "operator"                                     // 21-22
  ],
  tokenModifiers: [
    "declaration", "definition", "readonly", "static",      // bits 0-3
    "deprecated", "abstract", "async", "modification",      // bits 4-7
    "documentation", "defaultLibrary"                        // bits 8-9
  ]
}
```

**Validation Rules**:
- `deltaLine` must be ≥0
- `deltaStartChar` must be ≥0
- `length` must be >0
- `tokenType` must be valid index (0-22)
- `tokenModifiers` must be valid bitmask (0-1023)

**Relationships**:
- Derived from `Token` and `Symbol` information
- Returned by `textDocument/semanticTokens/full` handler

**Lifecycle**:
1. Generated on `textDocument/semanticTokens/full` request
2. Traverse tokens and symbols (classify each token)
3. Encode as delta-compressed integer array
4. Return with current document version (for incremental updates, future)

**Encoding Example**:
```
Tokens: "function" (keyword, L1:C0), "myFunc" (function decl, L1:C9)
Encoded: [1, 0, 8, 20, 0,  0, 9, 6, 13, 1]
         [line, char, len, type, mods] x2
```

---

## 5. API Enrichment Entities

### 5.1 ApiMethod

Represents a CRMScript API method from YAML enrichment.

**Fields**:
- `name: string` - Method name (e.g., "sendEmail", "createTicket")
- `namespace: string | null` - Namespace/class (e.g., "Email", "Ticket") or null for global
- `parameters: ApiParameter[]` - Parameter list
- `returnType: string | null` - Return type (e.g., "Bool", "String", "void")
- `description: string | null` - Method description (from YAML summary field)
- `example: string | null` - Usage example (from YAML example field)
- `deprecated: boolean` - Whether method is deprecated
- `source: string` - Source identifier (e.g., "api-reference.yaml")

**ApiParameter**:
```typescript
interface ApiParameter {
  name: string;
  type: string; // e.g., "String", "Integer", "Bool"
  required: boolean;
  description: string | null;
}
```

**Validation Rules**:
- `name` must be non-empty and valid identifier
- `parameters` must have unique names
- `returnType` must be valid type or null
- `source` must reference valid YAML file

**Relationships**:
- Loaded from API YAML file (configured via `crmscript.apiYamlPath`)
- Used to populate `CompletionEntry` and `HoverInfo` for API methods
- Stored in `ApiReferenceCache`

**Lifecycle**:
1. Loaded on server initialization (parse YAML)
2. Cached in memory (`ApiReferenceCache.methods`)
3. Reloaded on configuration change (new `apiYamlPath`)
4. Merged with symbol table for completion/hover requests

---

### 5.2 ApiReferenceCache

Manages parsed API YAML data.

**Fields**:
- `methods: Map<string, ApiMethod>` - All API methods keyed by name
- `namespaces: Map<string, ApiMethod[]>` - Methods grouped by namespace
- `loadError: Error | null` - Last load error (if YAML parse failed)
- `lastLoadTime: number` - Timestamp of last successful load (`Date.now()`)
- `yamlPath: string | null` - Current YAML file path (from config)

**Validation Rules**:
- `methods` keys must match `ApiMethod.name`
- `namespaces` values must reference entries in `methods`
- If `loadError` is not null, `methods` and `namespaces` should be empty (graceful degradation)

**Relationships**:
- Used by LSP handlers (completion, hover)
- Updated on configuration change or manual reload

**Lifecycle**:
1. Initialized on server startup (load default YAML if configured)
2. Reloaded on `workspace/didChangeConfiguration` (if `apiYamlPath` changed)
3. Falls back to empty cache on parse failure (clarification Q1: continue with base features)
4. Logged error on failure (FR-015)

---

## 6. Configuration Entities

### 6.1 ServerConfig

Represents language server configuration (from VS Code settings).

**Fields**:
- `apiYamlPath: string` - Path to API definitions YAML (default: "" = none)
- `diagnosticsEnabled: boolean` - Enable/disable diagnostics (default: true)
- `loggingLevel: LogLevel` - Logging verbosity: "error" | "warn" | "info" | "debug" (default: "info")
- `maxOpenDocuments: number` - LRU cache limit (default: 100)
- `memoryLimitMB: number` - Process memory soft limit (default: 500)
- `debounceDelayMs: number` - Parse debounce delay (default: 40)

**Validation Rules**:
- `apiYamlPath` must be empty or valid file path (validated on load)
- `maxOpenDocuments` must be >0 and ≤1000
- `memoryLimitMB` must be ≥200 and ≤2000
- `debounceDelayMs` must be ≥10 and ≤500

**Relationships**:
- Used by all server components (parser, LSP handlers, cache, logger)
- Updated via `workspace/didChangeConfiguration`

**Lifecycle**:
1. Initialized on server startup (from client initialization params)
2. Updated on configuration change (hot-reload without restart)
3. Triggers subsystem reinitialization (e.g., reload YAML, adjust LRU limit)

---

## 7. Logging Entities

### 7.1 LogEntry

Represents a structured log entry (JSON format, written to stderr).

**Fields**:
- `timestamp: string` - ISO 8601 timestamp (e.g., "2025-10-20T14:23:45.123Z")
- `level: LogLevel` - "error" | "warn" | "info" | "debug"
- `message: string` - Human-readable log message
- `context: LogContext | null` - Structured context data (operation, metrics, etc.)
- `error: ErrorInfo | null` - Error details (if applicable)

**LogContext**:
```typescript
interface LogContext {
  documentUri?: string;
  operation?: string; // e.g., "parse", "completion", "hover", "semanticTokens"
  durationMs?: number;
  tokenCount?: number;
  symbolCount?: number;
  memoryUsageMB?: number;
  diagnosticCount?: number;
  cacheSize?: number; // Number of cached documents
}
```

**ErrorInfo**:
```typescript
interface ErrorInfo {
  name: string; // Error type (e.g., "SyntaxError", "TypeError")
  message: string;
  stack?: string; // Stack trace (omit for non-debug levels)
}
```

**Validation Rules**:
- `timestamp` must be valid ISO 8601 format
- `level` must be one of defined log levels
- `message` must be non-empty
- `context` must not contain source code content (FR-015: privacy)
- `error.stack` should only be included for "debug" level

**Relationships**:
- Written by `Logger` utility
- Consumed by log aggregation systems (ELK, Splunk, CloudWatch)

**Lifecycle**:
1. Created on every loggable event (parse, LSP request, error, config change)
2. Formatted as single-line JSON
3. Written to stderr (stdout reserved for LSP protocol)
4. Archived/rotated by external log management (not server responsibility)

**Example Log Entry**:
```json
{
  "timestamp": "2025-10-20T14:23:45.123Z",
  "level": "info",
  "message": "Parse completed",
  "context": {
    "documentUri": "file:///path/to/script.crmscript",
    "operation": "parse",
    "durationMs": 38.5,
    "tokenCount": 1542,
    "symbolCount": 87,
    "diagnosticCount": 2
  }
}
```

---

## 8. Cache & Memory Management Entities

### 8.1 DocumentCache

Manages LRU cache of open documents.

**Fields**:
- `documents: Map<string, SourceDocument>` - Cached documents keyed by URI (insertion-order map)
- `maxSize: number` - Maximum cache size (from config, default 100)
- `currentSize: number` - Current cache size (document count)
- `evictionCount: number` - Total evictions since server start (for metrics)

**Validation Rules**:
- `currentSize` must equal `documents.size`
- `currentSize` must be ≤ `maxSize`
- `documents` must maintain LRU order (Map insertion order)

**Relationships**:
- Holds all `SourceDocument` instances
- Updated on LSP lifecycle events (didOpen, didChange, didClose)
- Queried on LSP feature requests (completion, hover, etc.)

**Lifecycle**:
1. Initialized on server startup (empty cache)
2. Documents added on `textDocument/didOpen`
3. Documents accessed on LSP requests (moves to end of LRU)
4. Documents evicted when cache size exceeds `maxSize` (remove oldest)
5. Documents removed on `textDocument/didClose` (unless pinned by recent access)

**LRU Eviction Algorithm**:
```typescript
function evictLRU() {
  const oldestUri = this.documents.keys().next().value;
  const doc = this.documents.get(oldestUri);
  
  // Clear memory-intensive caches
  doc.tokens = null;
  doc.cst = null;
  doc.ast = null;
  doc.symbolTable = null;
  doc.diagnostics = [];
  
  this.documents.delete(oldestUri);
  this.evictionCount++;
  
  logger.info("Evicted document from cache", {
    documentUri: oldestUri,
    cacheSize: this.currentSize
  });
}
```

---

### 8.2 MemoryMonitor

Tracks process memory usage and triggers eviction when limits exceeded.

**Fields**:
- `lastCheckTime: number` - Timestamp of last memory check (`Date.now()`)
- `checkInterval: number` - Operations between checks (default: 10)
- `operationCount: number` - Operations since last check
- `softLimitMB: number` - Memory threshold for alerts (default: 450MB)
- `hardLimitMB: number` - Process limit (default: 500MB, enforced by Node.js)

**Validation Rules**:
- `softLimitMB` must be < `hardLimitMB`
- `checkInterval` must be >0

**Relationships**:
- Monitors `DocumentCache` memory usage
- Triggers `DocumentCache.evictLRU()` when threshold exceeded

**Lifecycle**:
1. Initialized on server startup
2. Increments `operationCount` on each document operation (parse, LSP request)
3. Checks memory every `checkInterval` operations (via `process.memoryUsage()`)
4. Logs warning if usage > `softLimitMB`
5. Triggers aggressive eviction if usage > `hardLimitMB`

**Memory Check Logic**:
```typescript
function checkMemory() {
  const usage = process.memoryUsage();
  const heapUsedMB = usage.heapUsed / (1024 * 1024);
  
  if (heapUsedMB > this.softLimitMB) {
    logger.warn("Memory usage high", {
      operation: "memory_check",
      memoryUsageMB: heapUsedMB.toFixed(2),
      cacheSize: documentCache.currentSize
    });
    
    if (heapUsedMB > this.hardLimitMB) {
      // Aggressive eviction: remove 50% of cache
      const evictCount = Math.floor(documentCache.currentSize / 2);
      for (let i = 0; i < evictCount; i++) {
        documentCache.evictLRU();
      }
    }
  }
}
```

---

## 9. Entity Relationship Diagram (Textual)

```
SourceDocument
├── tokens: Token[]
├── cst: CstNode (root)
│   └── children: CstNode[] | Token[] (recursive tree)
├── ast: AstNode (root)
│   └── children: AstNode[] (recursive tree)
├── symbolTable: SymbolTable
│   ├── globalScope: Scope
│   │   ├── childScopes: Scope[] (nested)
│   │   └── symbols: Map<string, Symbol>
│   └── symbols: Map<string, Symbol> (all symbols)
│       └── references: Range[] (usage locations)
└── diagnostics: Diagnostic[]
    └── relatedInformation: DiagnosticRelatedInformation[]

DocumentCache
├── documents: Map<string, SourceDocument>
└── eviction policy: LRU (least recently accessed)

ApiReferenceCache
├── methods: Map<string, ApiMethod>
│   └── parameters: ApiParameter[]
└── namespaces: Map<string, ApiMethod[]>

ServerConfig
├── apiYamlPath → ApiReferenceCache.yamlPath
├── maxOpenDocuments → DocumentCache.maxSize
└── memoryLimitMB → MemoryMonitor.hardLimitMB

LSP Feature Entities (derived from SourceDocument):
├── CompletionEntry ← Symbol | ApiMethod
├── HoverInfo ← Symbol | ApiMethod
├── DefinitionLink ← Symbol (reference → declaration)
├── DocumentSymbol ← Symbol (hierarchical extraction)
└── SemanticToken ← Token + Symbol (classification)
```

---

## 10. Data Flow Summary

### Parse Flow
```
textDocument/didOpen or didChange
  → Update SourceDocument.content + version
  → Invalidate caches (tokens, cst, ast, symbolTable)
  → Debounce 40ms
  → Lex: content → Token[]
  → Parse: Token[] → CstNode (with error recovery)
  → Store: CstNode in SourceDocument.cst
  → Generate diagnostics (syntax errors)
  → Publish diagnostics (textDocument/publishDiagnostics)
```

### Semantic Analysis Flow
```
First LSP request (completion, hover, definition, etc.)
  → Check if SourceDocument.ast exists
  → If null: Convert CstNode → AstNode
  → Build SymbolTable (traverse AST)
    → Create Scope hierarchy (global → function → block)
    → Populate Symbol entries (declarations)
  → Generate semantic diagnostics (undefined vars, duplicates, type errors)
  → Cache: AstNode, SymbolTable in SourceDocument
  → Publish updated diagnostics (merge syntax + semantic)
```

### Completion Flow
```
textDocument/completion
  → Resolve cursor position to Scope
  → Collect symbols from current scope + parent chain
  → Enrich with ApiMethod entries (if YAML loaded)
  → Filter by prefix (if typed partial identifier)
  → Sort by priority: locals (0_) → globals (1_) → API (2_)
  → Generate CompletionEntry[] (minimal, no documentation)
  → Return CompletionList

completionItem/resolve (on user selection)
  → Lookup Symbol or ApiMethod by data.id
  → Populate documentation (from Symbol.documentation or ApiMethod.description)
  → Return resolved CompletionEntry
```

### Hover Flow
```
textDocument/hover
  → Resolve cursor position to Symbol or ApiMethod
  → Format HoverInfo:
    - Header: **Type** `name` (e.g., **Integer** `myVar`)
    - Signature: For functions (e.g., void myFunc(Integer x))
    - Documentation: From Symbol.documentation or ApiMethod.description
  → Return HoverInfo with symbol range
```

### Memory Management Flow
```
Every 10 document operations (parse, LSP request)
  → MemoryMonitor.checkMemory()
  → If heapUsed > softLimitMB (450MB):
    - Log warning
    - If heapUsed > hardLimitMB (500MB):
      * Aggressive eviction: remove 50% of DocumentCache
  → DocumentCache.evictLRU():
    - Find oldest document (first in Map)
    - Clear memory-intensive caches (tokens, cst, ast, symbolTable)
    - Remove from DocumentCache
    - Log eviction
```

---

## 11. Validation Summary

**Constitution Alignment**:
- ✅ **Grammar Fidelity**: `CstNode` preserves all grammar details; `AstNode` semantics derived from grammar
- ✅ **Incremental Performance**: `SourceDocument` caches tokens, CST, AST; invalidation on document change
- ✅ **Test-First**: All entities have explicit validation rules; test fixtures can validate each entity type
- ✅ **Semantic Accuracy**: `SymbolTable` + `Scope` + `Symbol` enforce block/function/struct scope integrity
- ✅ **Observability**: `LogEntry` + `LogContext` provide structured logging for all operations

**Spec Coverage**:
- ✅ **FR-001..FR-006**: Parsing entities (Token, CstNode, AstNode, Diagnostic, ParseError)
- ✅ **FR-003, FR-005**: Semantic entities (SymbolTable, Scope, Symbol)
- ✅ **FR-007, FR-008**: LSP entities (CompletionEntry, HoverInfo)
- ✅ **FR-009, FR-010**: Navigation entities (DefinitionLink, DocumentSymbol)
- ✅ **FR-011**: Semantic token entity (SemanticToken with legend)
- ✅ **FR-012**: API enrichment entities (ApiMethod, ApiReferenceCache)
- ✅ **FR-015, SC-010**: Logging entity (LogEntry with structured context)
- ✅ **FR-017, FR-018**: Configuration entity (ServerConfig)
- ✅ **SC-006**: Memory management entities (DocumentCache with LRU, MemoryMonitor)

**Clarifications Integration**:
- ✅ **Q1 (YAML failure)**: `ApiReferenceCache.loadError` enables graceful degradation
- ✅ **Q2 (No code execution)**: All entities support static analysis only (no eval, no subprocess)
- ✅ **Q3 (Memory limits)**: `DocumentCache.maxSize` (100 docs) + `MemoryMonitor.hardLimitMB` (500MB) + LRU eviction
- ✅ **Q4 (Rapid edits)**: `SourceDocument.version` enables stale request detection; debouncing in LSP handlers

---

**Status**: ✅ Phase 1 Data Model Complete - Ready for contracts/ and quickstart.md generation
