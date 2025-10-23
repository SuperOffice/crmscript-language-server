# CRMScript Language Support for VS Code

This extension provides rich language support for CRMScript, including IntelliSense, diagnostics, navigation, and semantic highlighting.

## Features

- **Syntax Highlighting**: TextMate grammar for CRMScript syntax
- **IntelliSense**: Auto-completion for variables, functions, and built-in APIs
- **Diagnostics**: Real-time error detection and warnings
- **Go to Definition**: Navigate to function and variable declarations
- **Hover Information**: View type information and documentation
- **Semantic Tokens**: Advanced syntax highlighting based on semantic analysis

## Installation

### Prerequisites

- Visual Studio Code 1.75.0 or higher
- Node.js LTS (≥18) installed

### Setup

1. Clone the repository:

   ```powershell
   git clone <repository-url>
   cd crmscript-language-server
   ```

2. Install dependencies:

   ```powershell
   npm install
   cd vscode-extension
   npm install
   ```

3. Build the language server:

   ```powershell
   cd ..
   npm run build
   ```

4. Launch the extension:
   - Press `F5` in VS Code (this opens Extension Development Host)
   - Or run: Debug → Start Debugging

## Usage

1. Create or open a file with `.crmscript` or `.crm` extension
2. The extension automatically activates
3. Start typing to see IntelliSense suggestions
4. Hover over identifiers to see type information
5. Use F12 (Go to Definition) to navigate to declarations

## Configuration

The extension can be configured in VS Code settings:

- `crmscript.apiYamlPath`: Path to API reference YAML file
- `crmscript.diagnostics.enabled`: Enable/disable diagnostics (default: true)
- `crmscript.logging.level`: Logging level (error/warn/info/debug)

## Development

### Building

```powershell
# Build extension
npm run compile

# Watch mode
npm run watch
```

### Packaging

```powershell
npm run package
```

This creates a `.vsix` file that can be installed in VS Code.

## Troubleshooting

### Extension Not Activating

- Check that the file extension is `.crmscript` or `.crm`
- Verify language server is built: `dist/lsp/server.js` should exist
- Check Output panel → CRMScript Language Server for errors

### No IntelliSense

- Ensure diagnostics are enabled in settings
- Check that the API YAML file is configured (if using external API)
- Restart the extension: Command Palette → Reload Window

### Performance Issues

- Language server optimized for files <10K lines
- For large files, consider splitting into multiple modules
- Check Output panel for performance warnings

## Features in Detail

### Diagnostics

Real-time error detection for:

- Syntax errors (missing semicolons, brackets)
- Type mismatches (assigning String to Integer)
- Undefined variables and functions
- Invalid struct member access

### IntelliSense

Context-aware completions for:

- Variables in scope
- Function names and parameters
- Struct members
- Built-in API methods
- Control flow keywords

### Semantic Highlighting

Advanced token classification:

- Variables, parameters, functions
- Types and structs
- Keywords and operators
- String literals and comments

## License

MIT

## Contributing

See the main repository README for contribution guidelines.
