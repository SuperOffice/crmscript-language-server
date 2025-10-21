import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';
import { DiagnosticSeverity } from 'vscode-languageserver';

describe('LSP Integration - publishDiagnostics', () => {
  it('should publish diagnostics after parse (syntax and semantic)', () => {
    const code = `Integer x = "hello";`;
    const diagnostics = computeDiagnostics(code);
    expect(diagnostics.length).toBeGreaterThan(0);
    // Expect type/assignment error
    const diag = diagnostics.find(d => String(d.code).startsWith('CRMSCRIPT_E'));
    expect(diag).toBeDefined();
    expect(diag?.severity).toBe(DiagnosticSeverity.Error);
  });

  it('should return empty diagnostics for valid code', () => {
    const code = `Integer x = 42;`;
    const diagnostics = computeDiagnostics(code);
    expect(diagnostics.length).toBe(0);
  });
});
