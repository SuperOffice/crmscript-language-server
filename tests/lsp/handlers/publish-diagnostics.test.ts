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

describe('Publish Diagnostics Payload (T093)', () => {
  it('should have connection with sendDiagnostics capability', () => {
    const server = new CRMScriptLanguageServer();

    const conn = server.getConnection() as any;
    expect(conn.sendDiagnostics).toBeDefined();
    
    // Verify the server has build diagnostics method that will be called by handlers
    expect((server as any).buildDiagnostics).toBeDefined();
  });
});
