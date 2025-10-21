# CRMScript Language Server - Developer Quickstart

**Branch**: 001-crmscript-language-server  
**Date**: 2025-10-20  
**Target Audience**: Developers implementing or extending the CRMScript LSP

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Project Setup](#project-setup)
3. [Architecture Overview](#architecture-overview)
4. [Development Workflow](#development-workflow)
5. [Testing Guide](#testing-guide)
6. [Debugging Tips](#debugging-tips)
7. [Performance Profiling](#performance-profiling)
8. [Common Tasks](#common-tasks)
9. [Troubleshooting](#troubleshooting)
10. [Resources](#resources)

---

## Prerequisites

### Required Tools

- **Node.js**: LTS version ≥18 (verify: `node --version`)
- **npm**: Version 8+ (comes with Node.js)
- **TypeScript**: 5.x (installed via npm, verify: `npx tsc --version`)
- **Git**: For version control
- **VS Code**: Recommended editor (LSP testing)

### Recommended Extensions (VS Code)

- **ESLint**: Code linting
- **Prettier**: Code formatting
- **Jest Runner**: Run tests inline
- **TypeScript + JavaScript**: Built-in (enhanced IntelliSense)

---

## Project Setup

### 1. Clone & Install

```bash
# Clone repository
git clone <repository-url>
cd crmscript-language-server

# Install dependencies
npm install

# Verify installation
npm run test
```

### 2. Project Structure

```
crmscript-language-server/
├── src/                    # Source code
│   ├── parser/             # Lexer & parser (Chevrotain)
│   ├── semantic/           # Symbol table, diagnostics
│   ├── lsp/                # LSP protocol handlers
│   └── utils/              # Logging, config
├── tests/                  # Test suites (Jest)
│   ├── lexer/
│   ├── parser/
│   ├── semantic/
│   └── lsp/
├── assets/                 # Grammar file, API YAML
├── specs/                  # Feature specs & planning
├── dist/                   # Compiled output (generated)
├── coverage/               # Test coverage reports (generated)
├── package.json            # Dependencies & scripts
├── tsconfig.json           # TypeScript configuration
└── jest.config.cjs         # Jest configuration
```

### 3. Build & Run

```bash
# Compile TypeScript → JavaScript
npm run build

# Watch mode (auto-recompile on changes)
npm run build:watch

# Run language server (stdio mode for LSP client)
npm run start

# Development mode (with logging)
npm run dev
```

---

## Architecture Overview

### High-Level Flow

```
Client (VS Code)
  ↓ LSP Protocol (JSON-RPC over stdio)
src/lsp/server.ts (LSP lifecycle)
  ↓
src/lsp/handlers.ts (textDocument/*, workspace/*)
  ↓
src/parser/ (Lexer → Tokens → Parser → CST)
  ↓
src/semantic/ (CST → AST → SymbolTable → Diagnostics)
  ↓
Response (Diagnostics, Completion, Hover, etc.)
  ↑
src/utils/ (Logger, Config)
```

### Key Components

| Component | Responsibility | Files |
|-----------|----------------|-------|
| **Lexer** | Tokenize source → `Token[]` | `src/parser/lexer.ts` |
| **Parser** | Parse tokens → CST (Chevrotain) | `src/parser/parser.ts` |
| **Semantic Analyzer** | CST → AST, build symbol table | `src/semantic/` |
| **LSP Server** | Handle LSP lifecycle, routing | `src/lsp/server.ts` |
| **LSP Handlers** | Implement LSP features | `src/lsp/handlers.ts` |
| **Logger** | Structured JSON logging | `src/utils/logger.ts` |
| **Config** | VS Code settings management | `src/utils/config.ts` |

### Data Model Summary

- **SourceDocument**: Represents open file (content, version, caches)
- **Token**: Lexer output (type, image, location)
- **CstNode**: Concrete syntax tree (preserves all grammar details)
- **AstNode**: Abstract syntax tree (semantic analysis)
- **SymbolTable**: Scopes + symbols (variables, functions, structs)
- **Diagnostic**: Errors/warnings with ranges and codes

Full data model: See `specs/001-crmscript-language-server/data-model.md`

---

## Development Workflow

### 1. Start a New Feature

```bash
# Create feature branch (per constitution)
git checkout -b 002-feature-name

# Create spec (optional, if new feature requires planning)
# Edit specs/002-feature-name/spec.md
```

### 2. Write Tests First (Test-First, Constitution Principle III)

```bash
# Create test file
touch tests/semantic/my-feature.test.ts

# Write failing test
# Example: tests/semantic/symbol-resolution.test.ts
import { SymbolTable } from '../../src/semantic/symbol-table';

describe('SymbolTable', () => {
  test('resolves variable in current scope', () => {
    const table = new SymbolTable('file:///test.crmscript');
    // ... setup ...
    expect(table.resolve('myVar')).toBeDefined();
  });
});

# Run tests (should fail - Red phase)
npm run test -- my-feature.test.ts
```

### 3. Implement Feature (Green phase)

```bash
# Edit source file
code src/semantic/symbol-table.ts

# Implement minimal code to pass test
# Run tests incrementally
npm run test:watch -- my-feature.test.ts
```

### 4. Refactor (Refactor phase)

- Improve code quality (naming, structure)
- Add documentation comments
- Check coverage: `npm run coverage`
- Ensure ≥90% coverage for parser/semantic (Constitution goal)

### 5. Commit & Pre-Merge Checks

```bash
# Lint & type check (Constitution gate)
npm run lint
npm run type-check

# All tests must pass (Constitution gate)
npm run test

# Performance smoke test (if applicable)
npm run perf

# Commit
git add .
git commit -m "feat: Add symbol resolution for variables"

# Push & create PR
git push origin 002-feature-name
```

---

## Testing Guide

### Test Structure

```typescript
// tests/parser/expressions.test.ts
import { CRMScriptParser } from '../../src/parser/parser';
import { CRMScriptLexer } from '../../src/parser/lexer';

describe('Parser - Expressions', () => {
  let lexer: CRMScriptLexer;
  let parser: CRMScriptParser;

  beforeEach(() => {
    lexer = new CRMScriptLexer();
    parser = new CRMScriptParser();
  });

  test('parses binary expression', () => {
    const input = '1 + 2';
    const tokens = lexer.tokenize(input);
    const cst = parser.parse(tokens);
    
    expect(cst.name).toBe('expression');
    expect(cst.children.operator[0].image).toBe('+');
  });

  test('reports error on unterminated expression', () => {
    const input = '1 +';
    const tokens = lexer.tokenize(input);
    const cst = parser.parse(tokens);
    
    expect(parser.errors).toHaveLength(1);
    expect(parser.errors[0].message).toContain('unexpected');
  });
});
```

### Run Tests

```bash
# All tests
npm run test

# Watch mode (auto-rerun on changes)
npm run test:watch

# Specific test file
npm run test -- parser/expressions.test.ts

# Coverage report
npm run coverage
# Open: coverage/lcov-report/index.html
```

### Test Fixtures

Store test files in `tests/fixtures/`:

```
tests/fixtures/
├── valid/
│   ├── simple-function.crmscript
│   ├── nested-structs.crmscript
│   └── all-features.crmscript
├── invalid/
│   ├── syntax-error.crmscript
│   ├── undefined-variable.crmscript
│   └── duplicate-declaration.crmscript
```

Load fixtures in tests:

```typescript
import * as fs from 'fs';
import * as path from 'path';

const fixtureContent = fs.readFileSync(
  path.join(__dirname, '../fixtures/valid/simple-function.crmscript'),
  'utf-8'
);
```

---

## Debugging Tips

### 1. Debug LSP Server in VS Code

**Launch configuration** (`.vscode/launch.json`):

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug LSP Server",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/dist/lsp/server.js",
      "args": ["--stdio"],
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal",
      "sourceMaps": true,
      "outFiles": ["${workspaceFolder}/dist/**/*.js"]
    }
  ]
}
```

**Steps**:
1. Build: `npm run build`
2. Set breakpoints in `src/lsp/handlers.ts`
3. Press F5 (Start Debugging)
4. Type in integrated terminal to trigger LSP requests

### 2. Debug Parser with Jest

```bash
# Run single test with Node debugger
node --inspect-brk node_modules/.bin/jest tests/parser/expressions.test.ts

# In Chrome: chrome://inspect → Open dedicated DevTools for Node
# Set breakpoints in parser code
```

### 3. Enable Detailed Logging

**Edit `src/utils/logger.ts`**:

```typescript
const config = {
  level: 'debug', // Instead of 'info'
  // ...
};
```

**View logs** (written to stderr):

```bash
npm run start 2> server.log
# Tail logs: tail -f server.log | jq '.'
```

### 4. Inspect CST/AST

```typescript
// In test or handler
console.log(JSON.stringify(cst, null, 2));
console.log(JSON.stringify(ast, null, 2));
```

---

## Performance Profiling

### 1. Benchmark Tests

```typescript
// tests/performance/parse-benchmark.test.ts
import { performance } from 'perf_hooks';

test('parse 1000-line file in <50ms', () => {
  const largeFile = generateLargeFile(1000); // Helper to generate test file
  
  const start = performance.now();
  const tokens = lexer.tokenize(largeFile);
  const cst = parser.parse(tokens);
  const duration = performance.now() - start;
  
  expect(duration).toBeLessThan(50); // p95 target per SC-001
});
```

### 2. Node.js Profiler

```bash
# Profile server startup
node --prof dist/lsp/server.js --stdio < test-input.txt

# Generate report
node --prof-process isolate-*.log > profile.txt
# Inspect: Look for hot functions
```

### 3. Chrome DevTools Profiler

```bash
# Run with inspector
node --inspect dist/lsp/server.js --stdio

# In Chrome: chrome://inspect
# Click "Profiler" tab
# Start profiling → trigger LSP requests → stop
# Analyze flame graph
```

### 4. Memory Profiling

```typescript
// Add to handlers for memory tracking
const usage = process.memoryUsage();
logger.info('Memory usage', {
  heapUsedMB: (usage.heapUsed / 1024 / 1024).toFixed(2),
  heapTotalMB: (usage.heapTotal / 1024 / 1024).toFixed(2)
});
```

---

## Common Tasks

### Add a New Token Type

**1. Define token in lexer** (`src/parser/lexer.ts`):

```typescript
const MyNewToken = createToken({
  name: 'MyNewToken',
  pattern: /my_pattern/,
  categories: [Keyword] // If keyword
});

// Add to allTokens array
const allTokens = [
  // ... existing tokens ...
  MyNewToken
];
```

**2. Add test** (`tests/lexer/tokens.test.ts`):

```typescript
test('tokenizes MyNewToken', () => {
  const result = lexer.tokenize('my_pattern');
  expect(result.tokens[0].tokenType.name).toBe('MyNewToken');
});
```

### Add a New Grammar Rule

**1. Define rule in parser** (`src/parser/parser.ts`):

```typescript
public myNewRule = this.RULE('myNewRule', () => {
  this.CONSUME(MyNewToken);
  this.SUBRULE(this.someExistingRule);
});
```

**2. Reference in parent rule**:

```typescript
public statement = this.RULE('statement', () => {
  this.OR([
    { ALT: () => this.SUBRULE(this.variableDeclaration) },
    { ALT: () => this.SUBRULE(this.myNewRule) }, // Add here
    // ...
  ]);
});
```

**3. Add test** (`tests/parser/my-new-rule.test.ts`).

### Add a New LSP Feature

**Example: Implement `textDocument/references`** (find all references to a symbol):

**1. Declare capability** (`src/lsp/server.ts`):

```typescript
capabilities: {
  // ... existing ...
  referencesProvider: true
}
```

**2. Add handler** (`src/lsp/handlers.ts`):

```typescript
connection.onReferences(params => {
  const { textDocument, position } = params;
  const doc = documentCache.get(textDocument.uri);
  if (!doc) return null;
  
  // Resolve symbol at position
  const symbol = resolveSymbolAtPosition(doc, position);
  if (!symbol) return null;
  
  // Return all reference locations
  return symbol.references.map(range => ({
    uri: textDocument.uri,
    range
  }));
});
```

**3. Update data model** (add `references` field to `Symbol` if not present).

**4. Add test** (`tests/lsp/references.test.ts`).

---

## Troubleshooting

### Issue: Tests failing after Chevrotain upgrade

**Symptom**: `Cannot find module 'chevrotain'` or version conflicts.

**Solution**:
1. Check `package.json`: Ensure Chevrotain v10 (not v11, per constitution)
2. Clear cache: `rm -rf node_modules package-lock.json && npm install`
3. Rebuild: `npm run build`

---

### Issue: Parser not recovering from errors

**Symptom**: Single syntax error cascades, entire file marked as error.

**Solution**:
1. Verify error recovery enabled: `recoveryEnabled: true` in parser constructor
2. Check recovery tokens defined: `Semicolon`, `RCurly`, `EOF`
3. Add explicit recovery alternatives in `OR` rules:

```typescript
{ ALT: () => {
  this.CONSUME(Unknown);
  this.ACTION(() => this.recordErrorRecovery());
}}
```

---

### Issue: Memory leak, server crashes after 100+ document opens

**Symptom**: `FATAL ERROR: Reached heap limit`.

**Solution**:
1. Verify LRU eviction implemented in `DocumentCache`
2. Check `maxOpenDocuments` config (default: 100)
3. Ensure `lastAccessTime` updated on every document access
4. Profile memory: `node --inspect --expose-gc dist/lsp/server.js`

---

### Issue: Slow completions (>150ms)

**Symptom**: VS Code shows "Loading..." for >1 second.

**Solution**:
1. Check if API YAML parsing on every request → cache parsed methods
2. Lazy-load documentation: Return minimal `CompletionItem`, populate on `resolve`
3. Profile: `npm run perf` or Chrome DevTools
4. Verify symbol table cached per document (not rebuilt each time)

---

### Issue: Diagnostics not updating after edit

**Symptom**: Old errors persist after fixing code.

**Solution**:
1. Verify `didChange` handler invalidates caches: `doc.ast = null; doc.symbolTable = null`
2. Check debounce not too long (default: 40ms, max: 100ms)
3. Ensure diagnostics cleared before publishing: `doc.diagnostics = []`
4. Verify version tracking: `doc.version` incremented on each change

---

## Resources

### Documentation

- **Spec**: `specs/001-crmscript-language-server/spec.md` - Feature requirements
- **Plan**: `specs/001-crmscript-language-server/plan.md` - Implementation plan
- **Research**: `specs/001-crmscript-language-server/research.md` - Best practices
- **Data Model**: `specs/001-crmscript-language-server/data-model.md` - Entity definitions
- **Contracts**: `specs/001-crmscript-language-server/contracts/lsp-protocol.md` - LSP contracts
- **Constitution**: `.specify/memory/constitution.md` - Project governance

### External Resources

- **LSP Specification**: https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/
- **Chevrotain Docs**: https://chevrotain.io/docs/
- **VS Code LSP Guide**: https://code.visualstudio.com/api/language-extensions/language-server-extension-guide
- **TypeScript Handbook**: https://www.typescriptlang.org/docs/handbook/intro.html
- **Jest Docs**: https://jestjs.io/docs/getting-started

### Key Scripts

| Script | Description |
|--------|-------------|
| `npm run build` | Compile TypeScript → JavaScript |
| `npm run build:watch` | Watch mode (auto-recompile) |
| `npm run start` | Run LSP server (stdio mode) |
| `npm run dev` | Development mode (with logging) |
| `npm run test` | Run all tests |
| `npm run test:watch` | Watch mode (auto-rerun tests) |
| `npm run coverage` | Generate coverage report |
| `npm run lint` | Run ESLint |
| `npm run type-check` | Run TypeScript compiler (no emit) |
| `npm run perf` | Run performance benchmarks |

---

## Quick Reference

### Test-First Workflow (Constitution Principle III)

1. **Red**: Write failing test
2. **Green**: Implement minimal code to pass
3. **Refactor**: Improve code quality
4. **Repeat**: Next test

### Pre-Merge Gates (Constitution)

- ✅ Lint passes: `npm run lint`
- ✅ Type check passes: `npm run type-check`
- ✅ All tests green: `npm run test`
- ✅ Coverage ≥90% (parser/semantic): `npm run coverage`
- ✅ Performance targets met: `npm run perf`

### LSP Request Flow

```
Client → textDocument/completion
  → handlers.ts: onCompletion()
  → Get SourceDocument from cache
  → Ensure AST + SymbolTable exist (parse if needed)
  → Resolve scope at cursor position
  → Collect symbols (current scope + parent chain)
  → Merge with API methods (if YAML loaded)
  → Generate CompletionEntry[] (minimal)
  → Return CompletionList
Client → completionItem/resolve (on selection)
  → handlers.ts: onCompletionResolve()
  → Lookup symbol/API method by data.id
  → Populate documentation
  → Return resolved CompletionEntry
```

---

**Welcome to the CRMScript Language Server project!** 🚀

For questions or issues, refer to the spec/plan documents or check the troubleshooting section above.

**Status**: ✅ Quickstart Complete - Ready for development
