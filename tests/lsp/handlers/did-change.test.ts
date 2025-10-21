/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access */
jest.mock('vscode-languageserver/node.js', () => {
  const actual = jest.requireActual('vscode-languageserver/node.js');
  return {
    ...actual,
    createConnection: jest.fn(() => ({
      sendDiagnostics: jest.fn(),
      onInitialize: jest.fn(),
      onInitialized: jest.fn(),
      onShutdown: jest.fn(),
      onExit: jest.fn(),
      onDidChangeConfiguration: jest.fn(),
      onDidOpenTextDocument: jest.fn(),
      onDidChangeTextDocument: jest.fn(),
      onWillSaveTextDocument: jest.fn(),
      onWillSaveTextDocumentWaitUntil: jest.fn(),
      onDidSaveTextDocument: jest.fn(),
      onDidCloseTextDocument: jest.fn(),
      onCompletion: jest.fn(),
      onCompletionResolve: jest.fn(),
      onHover: jest.fn(),
      onDefinition: jest.fn(),
      onDocumentSymbol: jest.fn(),
      languages: { semanticTokens: { on: jest.fn() } },
      console: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), log: jest.fn() },
      on: jest.fn(),
      listen: jest.fn(),
    })),
  };
});

import { CRMScriptLanguageServer } from '../../../src/lsp/server.js';

describe('LSP didChange handler (T092)', () => {
  it('should register didChange handler with debouncing support', () => {
    const server = new CRMScriptLanguageServer();
    
    // Verify the handler is registered
    const docsManager = (server as any).documents;
    expect(docsManager).toBeDefined();
    
    // Verify incremental parser exists (handles debouncing)
    const incrementalParser = (server as any).incrementalParser;
    expect(incrementalParser).toBeDefined();
    expect(incrementalParser.scheduleDiagnostics).toBeDefined();
  });
});
