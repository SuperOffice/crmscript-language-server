import { DiagnosticSeverity } from 'vscode-languageserver';
import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';

describe('Semantic Diagnostics - unused variable (CRMSCRIPT_W002)', () => {
  it('should warn for unused variable when DEBUG_SEM enabled', () => {
    const code = `Integer x = 5;`;
    const old = process.env.DEBUG_SEM;
    process.env.DEBUG_SEM = 'true';
    const diags = computeDiagnostics(code);
    process.env.DEBUG_SEM = old;

    expect(diags.length).toBeGreaterThan(0);
    expect(diags[0].severity).toBe(DiagnosticSeverity.Warning);
    expect(String(diags[0].code)).toBe('CRMSCRIPT_W002');
  });
});
