import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import { DiagnosticSeverity } from 'vscode-languageserver';

describe('Semantic Diagnostics (T084)', () => {
  it('should filter diagnostics by changedRange', () => {
    const code = `Integer x = "hello";\nInteger y = 5;`;
    const full = computeDiagnostics(code);
    expect(full.length).toBeGreaterThan(0);

    // Request diagnostics only for line 1 (second line) - should be empty
    const partial = computeDiagnostics(code, { startLine: 1, endLine: 1 });
    expect(partial.length).toBe(0);
  });

  it('should include CRMSCRIPT_ diagnostic codes for semantic issues', () => {
    const code = `Integer x = "hello";`;
    const diags = computeDiagnostics(code);
    const hasCrm = diags.some(d => typeof d.code === 'string' && (d.code as string).startsWith('CRMSCRIPT_'));
    expect(hasCrm).toBeTruthy();
    const err = diags.find(d => d.severity === DiagnosticSeverity.Error);
    expect(err).toBeDefined();
  });
});
