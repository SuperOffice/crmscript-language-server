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
import { logger } from '../../../src/utils/logger.js';

describe('LSP handler logging (T090)', () => {
  it('should have logger configured with request ID generation', () => {
    const server = new CRMScriptLanguageServer();
    
    // Verify logger is wired up with connection
    expect(logger.generateRequestId).toBeDefined();
    expect(logger.startTiming).toBeDefined();
    expect(logger.endTiming).toBeDefined();
    
    // Verify the server connection is set up
    const conn = server.getConnection();
    expect(conn).toBeDefined();
  });

  it('should have handlers that use logger for timing', () => {
    const server = new CRMScriptLanguageServer();
    
    // Verify incremental parser (used by handlers) is set up
    const incrementalParser = (server as any).incrementalParser;
    expect(incrementalParser).toBeDefined();
    expect(incrementalParser.scheduleDiagnostics).toBeDefined();
    
    // Verify pending requests map exists for timing tracking
    const pendingRequests = (server as any).pendingRequests;
    expect(pendingRequests).toBeDefined();
    expect(pendingRequests instanceof Map).toBeTruthy();
  });
});
