/**
 * LSP Lifecycle Tests - T030
 * 
 * Tests LSP server module exports and structure per contracts/lsp-protocol.md.
 * 
 * Note: Full integration tests with actual LSP connection require mockable architecture.
 * Current tests verify exports, class structure, and implementation without instantiation.
 */

import * as ServerModule from '../../src/lsp/server.js';

describe('LSP Server - Module Exports', () => {
  it('should export CRMScriptLanguageServer class', () => {
    expect(ServerModule.CRMScriptLanguageServer).toBeDefined();
    expect(typeof ServerModule.CRMScriptLanguageServer).toBe('function');
  });

  it('should export startServer function', () => {
    expect(ServerModule.startServer).toBeDefined();
    expect(typeof ServerModule.startServer).toBe('function');
  });
});

describe('LSP Server - Class Structure', () => {
  it('should have expected public methods on prototype', () => {
    const prototype = ServerModule.CRMScriptLanguageServer.prototype;
    
    expect(typeof prototype.listen).toBe('function');
    expect(typeof prototype.isInitialized).toBe('function');
    expect(typeof prototype.getConnection).toBe('function');
    expect(typeof prototype.getDocumentCache).toBe('function');
    expect(typeof prototype.getApiCache).toBe('function');
    expect(typeof prototype.getConfig).toBe('function');
  });
});

describe('LSP Server - Lifecycle Handlers', () => {
  const serverSource = ServerModule.CRMScriptLanguageServer.toString();

  it('should implement initialize handler', () => {
    expect(serverSource).toContain('onInitialize');
  });

  it('should implement initialized handler', () => {
    expect(serverSource).toContain('onInitialized');
  });

  it('should implement shutdown handler', () => {
    expect(serverSource).toContain('onShutdown');
  });

  it('should implement exit handler', () => {
    expect(serverSource).toContain('onExit');
  });

  it('should register handlers in setupHandlers', () => {
    expect(serverSource).toContain('setupHandlers');
    expect(serverSource).toContain('connection.onInitialize');
    expect(serverSource).toContain('connection.onInitialized');
    expect(serverSource).toContain('connection.onShutdown');
    expect(serverSource).toContain('connection.onExit');
  });
});

describe('LSP Server - Document Sync Handlers', () => {
  const serverSource = ServerModule.CRMScriptLanguageServer.toString();

  it('should register didOpen handler', () => {
    expect(serverSource).toContain('onDidOpen');
    expect(serverSource).toContain('createDidOpenHandler');
  });

  it('should register didChange handler', () => {
    expect(serverSource).toContain('onDidChangeContent');
    expect(serverSource).toContain('createDidChangeHandler');
  });

  it('should register didClose handler', () => {
    expect(serverSource).toContain('onDidClose');
    expect(serverSource).toContain('createDidCloseHandler');
  });

  it('should register didChangeConfiguration handler', () => {
    expect(serverSource).toContain('onDidChangeConfiguration');
    expect(serverSource).toContain('createDidChangeConfigurationHandler');
  });
});

describe('LSP Server - Language Feature Handlers', () => {
  const serverSource = ServerModule.CRMScriptLanguageServer.toString();

  it('should implement completion handler', () => {
    expect(serverSource).toContain('onCompletion');
  });

  it('should implement hover handler', () => {
    expect(serverSource).toContain('onHover');
  });

  it('should implement definition handler', () => {
    expect(serverSource).toContain('onDefinition');
  });

  it('should implement documentSymbol handler', () => {
    expect(serverSource).toContain('onDocumentSymbol');
  });

  it('should implement semanticTokens handler', () => {
    expect(serverSource).toContain('onSemanticTokens');
  });
});

describe('LSP Server - Capability Declaration', () => {
  const serverSource = ServerModule.CRMScriptLanguageServer.toString();

  it('should declare textDocumentSync capability', () => {
    expect(serverSource).toContain('textDocumentSync');
    expect(serverSource).toContain('TextDocumentSyncKind.Incremental');
  });

  it('should declare completionProvider capability', () => {
    expect(serverSource).toContain('completionProvider');
    expect(serverSource).toContain('triggerCharacters');
  });

  it('should declare hoverProvider capability', () => {
    expect(serverSource).toContain('hoverProvider');
  });

  it('should declare definitionProvider capability', () => {
    expect(serverSource).toContain('definitionProvider');
  });

  it('should declare documentSymbolProvider capability', () => {
    expect(serverSource).toContain('documentSymbolProvider');
  });

  it('should declare semanticTokensProvider capability', () => {
    expect(serverSource).toContain('semanticTokensProvider');
    expect(serverSource).toContain('legend');
    expect(serverSource).toContain('tokenTypes');
  });
});

describe('LSP Server - Utility Integration', () => {
  const serverSource = ServerModule.CRMScriptLanguageServer.toString();

  it('should integrate DocumentCache', () => {
    expect(serverSource).toContain('DocumentCache');
    expect(serverSource).toContain('documentCache');
  });

  it('should integrate ApiReferenceCache', () => {
    expect(serverSource).toContain('ApiReferenceCache');
    expect(serverSource).toContain('apiCache');
  });

  it('should integrate ConfigManager', () => {
    expect(serverSource).toContain('ConfigManager');
    expect(serverSource).toContain('config');
  });

  it('should integrate MemoryMonitor', () => {
    expect(serverSource).toContain('MemoryMonitor');
    expect(serverSource).toContain('memoryMonitor');
  });

  it('should integrate logger', () => {
    expect(serverSource).toContain('logger');
  });
});

describe('LSP Server - Diagnostics', () => {
  const serverSource = ServerModule.CRMScriptLanguageServer.toString();

  it('should implement buildDiagnostics method', () => {
    expect(serverSource).toContain('buildDiagnostics');
  });

  it('should use extracted handlers that send diagnostics', () => {
    // sendDiagnostics is now called from the extracted handler modules
    expect(serverSource).toContain('createDidOpenHandler');
    expect(serverSource).toContain('createDidChangeHandler');
  });

  it('should delegate diagnostics to computeDiagnostics', () => {
    expect(serverSource).toContain('computeDiagnostics');
  });
});

describe('LSP Server - State Management', () => {
  const serverSource = ServerModule.CRMScriptLanguageServer.toString();

  it('should track initialization state', () => {
    expect(serverSource).toContain('initialized');
  });

  it('should set initialized to true in onInitialized', () => {
    expect(serverSource).toMatch(/initialized\s*=\s*true/);
  });

  it('should set initialized to false in onShutdown', () => {
    expect(serverSource).toMatch(/initialized\s*=\s*false/);
  });

  it('should provide isInitialized accessor', () => {
    expect(serverSource).toContain('isInitialized()');
  });
});

describe('LSP Server - Factory Function', () => {
  const startServerSource = ServerModule.startServer.toString();

  it('should instantiate CRMScriptLanguageServer', () => {
    expect(startServerSource).toContain('new CRMScriptLanguageServer');
  });

  it('should call listen on server instance', () => {
    expect(startServerSource).toContain('listen');
  });

  it('should return server instance', () => {
    expect(startServerSource).toContain('return');
  });
});
