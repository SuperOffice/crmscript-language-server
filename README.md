# CRMScript Language Server

A Language Server Protocol (LSP) implementation for CRMScript that provides real-time syntax/semantic diagnostics, code navigation, intelligent completions, and semantic token classification.

## Features

- **Real-time Diagnostics**: Immediate feedback on syntax errors and semantic issues (undefined variables, duplicates, type mismatches)
- **Code Navigation**: Go-to-definition, document outline, hover information with types and signatures
- **Intelligent Completions**: Context-aware suggestions including keywords, variables, functions, and API methods
- **Semantic Tokens**: Syntax highlighting with semantic classification
- **Performance**: <50ms parse time for 1000-line files, <100ms completions, <500MB memory for 100 documents

## Quick Start

### Prerequisites

- Node.js ≥18 LTS
- TypeScript 5.x
- VS Code (recommended)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd crmscript-language-server

# Install dependencies
npm install

# Build the project
npm run build
```

### Development

```bash
# Watch mode (auto-rebuild on changes)
npm run build:watch

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run coverage

# Lint code
npm run lint

# Type check
npm run type-check
```

### Testing

The project follows a test-first approach with ≥90% coverage targets for parser and semantic modules:

```bash
# Run all tests
npm test

# Run specific test file
npm test -- tests/parser/lexer.test.ts

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run coverage
```

### Debugging

Use VS Code's built-in debugger with the provided launch configurations:

- **Launch Language Server**: Debug the LSP server process
- **Debug Jest Tests**: Debug all tests
- **Debug Current Jest Test**: Debug the currently open test file

Press `F5` to start debugging with the selected configuration.

## Project Structure

```
crmscript-language-server/
├── src/
│   ├── parser/       # Chevrotain lexer & parser
│   ├── semantic/     # Semantic analysis & diagnostics
│   ├── lsp/          # LSP protocol implementation
│   └── utils/        # Shared utilities
├── tests/            # Test suites
├── assets/           # Grammar reference
├── dist/             # Compiled output
└── coverage/         # Test coverage reports
```

## Architecture

The language server follows a 4-layer architecture:

1. **LSP Layer** (`src/lsp/`): Handles LSP protocol communication
2. **Semantic Layer** (`src/semantic/`): Symbol tables, scope tracking, diagnostics
3. **Parser Layer** (`src/parser/`): Lexer and parser with error recovery
4. **Utils Layer** (`src/utils/`): Logger, config, caching, memory management

## Performance Targets

- Parse + diagnostics: <50ms p95 for 1000-line files
- Completions: <100ms p95
- Go-to-definition: <30ms p95
- Semantic tokens: <40ms for 1000-line files
- Memory: <500MB for 100 open documents with LRU eviction

## Configuration

Configuration options will be available through VS Code settings:

- `crmscript.apiYamlPath`: Path to API reference YAML file
- `crmscript.diagnostics.enabled`: Enable/disable diagnostics
- `crmscript.logging.level`: Logging verbosity (error/warn/info/debug)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development workflow and constitution checklist.

## License

MIT
