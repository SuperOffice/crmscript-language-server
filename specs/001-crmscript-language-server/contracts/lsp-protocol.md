# LSP Protocol Contracts

**Feature**: CRMScript Language Server  
**Branch**: 001-crmscript-language-server  
**Date**: 2025-10-20

---

## Overview

This document defines the LSP protocol contracts for the CRMScript Language Server. The server implements **standard LSP 3.17 protocol** with no custom extensions. All capabilities are declared during the `initialize` handshake.

---

## Server Capabilities

Declared in response to `initialize` request:

```typescript
{
  capabilities: {
    // Text synchronization
    textDocumentSync: {
      openClose: true,
      change: TextDocumentSyncKind.Incremental, // 2
      save: { includeText: false }
    },
    
    // Language features
    completionProvider: {
      triggerCharacters: ['.'], // Trigger on member access
      resolveProvider: true      // Lazy-load documentation
    },
    hoverProvider: true,
    definitionProvider: true,
    documentSymbolProvider: true,
    
    // Semantic tokens
    semanticTokensProvider: {
      legend: {
        tokenTypes: [
          "namespace", "class", "enum", "interface", "struct",
          "typeParameter", "type", "parameter", "variable",
          "property", "enumMember", "decorator", "event",
          "function", "method", "macro", "label",
          "comment", "string", "keyword", "number",
          "regexp", "operator"
        ],
        tokenModifiers: [
          "declaration", "definition", "readonly", "static",
          "deprecated", "abstract", "async", "modification",
          "documentation", "defaultLibrary"
        ]
      },
      full: true,    // Support full document tokenization
      range: false   // No range tokenization (MVP)
    }
  }
}
```

---

## Supported LSP Methods

### Lifecycle

| Method | Direction | Description |
|--------|-----------|-------------|
| `initialize` | Client → Server | Initialize server, declare capabilities |
| `initialized` | Client → Server | Confirm initialization complete |
| `shutdown` | Client → Server | Graceful server shutdown |
| `exit` | Client → Server | Terminate server process |

---

### Text Synchronization

| Method | Direction | Description |
|--------|-----------|-------------|
| `textDocument/didOpen` | Client → Server | Document opened, load into cache |
| `textDocument/didChange` | Client → Server | Incremental document edits |
| `textDocument/didSave` | Client → Server | Document saved (no action currently) |
| `textDocument/didClose` | Client → Server | Document closed, evict from cache |

**didChange Contract**:
```typescript
// Incremental sync: only changed ranges sent
{
  textDocument: { uri: string, version: number },
  contentChanges: [
    {
      range: { start: { line, character }, end: { line, character } },
      text: string // Replacement text
    }
  ]
}
```

---

### Configuration

| Method | Direction | Description |
|--------|-----------|-------------|
| `workspace/didChangeConfiguration` | Client → Server | Settings changed, hot-reload config |

**Configuration Schema**:
```typescript
{
  crmscript: {
    apiYamlPath: string,           // Default: ""
    diagnostics: { enabled: boolean }, // Default: true
    logging: { level: "error" | "warn" | "info" | "debug" } // Default: "info"
  }
}
```

---

### Diagnostics

| Method | Direction | Description |
|--------|-----------|-------------|
| `textDocument/publishDiagnostics` | Server → Client | Push syntax/semantic errors |

**Diagnostics Contract**:
```typescript
{
  uri: string,
  diagnostics: [
    {
      range: { start: { line, character }, end: { line, character } },
      severity: 1 | 2 | 3 | 4, // Error | Warning | Information | Hint
      code: string,            // e.g., "CRMSCRIPT_E001"
      message: string,
      source: "crmscript-lsp",
      relatedInformation?: [
        {
          location: { uri, range },
          message: string
        }
      ]
    }
  ]
}
```

---

### Language Features

#### Completion

| Method | Direction | Description |
|--------|-----------|-------------|
| `textDocument/completion` | Client → Server | Request code suggestions |
| `completionItem/resolve` | Client → Server | Lazy-load documentation for selected item |

**Completion Request**:
```typescript
{
  textDocument: { uri: string },
  position: { line: number, character: number },
  context?: {
    triggerKind: 1 | 2 | 3, // Invoked | TriggerCharacter | TriggerForIncompleteCompletions
    triggerCharacter?: string // e.g., "."
  }
}
```

**Completion Response**:
```typescript
{
  isIncomplete: boolean, // True if >1000 items (not all returned)
  items: [
    {
      label: string,
      kind: number, // CompletionItemKind (Variable=6, Function=3, etc.)
      detail?: string,
      documentation?: string | { kind: "markdown", value: string },
      sortText?: string, // For custom ordering (e.g., "0_local", "2_api")
      filterText?: string,
      insertText?: string,
      insertTextFormat?: 1 | 2, // PlainText | Snippet
      textEdit?: { range, newText },
      data?: any // For resolve (symbol ID, API method ID)
    }
  ]
}
```

**Resolve Request/Response**:
```typescript
// Request: CompletionItem with data field
// Response: Same CompletionItem with documentation populated
```

---

#### Hover

| Method | Direction | Description |
|--------|-----------|-------------|
| `textDocument/hover` | Client → Server | Show symbol info on hover |

**Hover Request**:
```typescript
{
  textDocument: { uri: string },
  position: { line: number, character: number }
}
```

**Hover Response**:
```typescript
{
  contents: string | { kind: "markdown", value: string },
  range?: { start, end } // Symbol identifier range
}
```

---

#### Definition

| Method | Direction | Description |
|--------|-----------|-------------|
| `textDocument/definition` | Client → Server | Go-to-definition for symbol |

**Definition Request**:
```typescript
{
  textDocument: { uri: string },
  position: { line: number, character: number }
}
```

**Definition Response** (LocationLink[]):
```typescript
[
  {
    targetUri: string,
    targetRange: { start, end },        // Full declaration range
    targetSelectionRange: { start, end }, // Identifier range
    originSelectionRange?: { start, end } // Source identifier range
  }
]
```

---

#### Document Symbols

| Method | Direction | Description |
|--------|-----------|-------------|
| `textDocument/documentSymbol` | Client → Server | Get document outline |

**DocumentSymbol Request**:
```typescript
{
  textDocument: { uri: string }
}
```

**DocumentSymbol Response** (Hierarchical):
```typescript
[
  {
    name: string,
    detail?: string,
    kind: number, // SymbolKind (Function=12, Variable=13, Struct=23, etc.)
    range: { start, end },        // Full symbol range (including body)
    selectionRange: { start, end }, // Identifier range
    children?: DocumentSymbol[]   // Nested symbols (e.g., struct members)
  }
]
```

---

#### Semantic Tokens

| Method | Direction | Description |
|--------|-----------|-------------|
| `textDocument/semanticTokens/full` | Client → Server | Get all semantic tokens |

**SemanticTokens Request**:
```typescript
{
  textDocument: { uri: string }
}
```

**SemanticTokens Response** (Delta-Encoded):
```typescript
{
  data: number[] // [deltaLine, deltaStartChar, length, tokenType, tokenModifiers] repeated
}
```

**Encoding Example**:
```
Source: "function myFunc() { }"
Tokens: 
  - "function" (keyword, L1:C0, len=8, type=20, mods=0)
  - "myFunc" (function decl, L1:C9, len=6, type=13, mods=1)

Encoded data: [1, 0, 8, 20, 0,  0, 9, 6, 13, 1]
              [line, char, len, type, mods] x2
```

---

## Error Handling

### Parse Errors
- **Trigger**: Syntax errors during parsing
- **Response**: Publish diagnostics with `severity: 1` (Error)
- **Code**: `CRMSCRIPT_E001` - `CRMSCRIPT_E099` (syntax errors)

### Semantic Errors
- **Trigger**: Undefined variables, type mismatches, duplicates
- **Response**: Publish diagnostics with `severity: 1` (Error) or `2` (Warning)
- **Code**: `CRMSCRIPT_E100` - `CRMSCRIPT_E299` (semantic errors)

### YAML Load Errors
- **Trigger**: API YAML parse failure (FR-016 clarification)
- **Response**: Log error, skip API enrichment, continue with base features
- **Behavior**: Completion/hover work for local symbols only (no API methods)

### Memory Pressure
- **Trigger**: Process memory >500MB (SC-006 clarification)
- **Response**: LRU eviction of oldest 50% of documents
- **Behavior**: Evicted documents re-parsed on next access

### Rapid Edits
- **Trigger**: Multiple `didChange` events before debounce (FR-006 clarification)
- **Response**: Cancel stale parse operations, process only latest version
- **Behavior**: Only latest document version gets diagnostics

---

## Performance Targets

| Operation | Target (p95) | Measurement |
|-----------|--------------|-------------|
| Parse + diagnostics | <50ms | 1000-line file, local edits |
| Initial open parse | <200ms | 1000-line file, first parse |
| Completion | <100ms | No YAML errors |
| Completion (API) | <150ms | With API enrichment |
| Hover | <50ms | Symbol lookup + format |
| Definition | <30ms | Symbol resolution |
| Document symbols | <100ms | Full outline extraction |
| Semantic tokens | <40ms | 1000-line file, full tokenization |

---

## No Custom Extensions

The CRMScript Language Server uses **only standard LSP 3.17 protocol**. No custom methods, custom notifications, or custom capabilities are defined. This ensures:
- ✅ Compatibility with all LSP-compliant clients (VS Code, Neovim, Emacs, etc.)
- ✅ No client-side extension code required
- ✅ Future-proof against LSP spec evolution

---

**Status**: ✅ Contracts Complete (Standard LSP 3.17, No Extensions)
