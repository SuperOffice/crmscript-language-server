import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import { DiagnosticSeverity } from 'vscode-languageserver';

describe('Edge Case - Unterminated String (T094)', () => {
  it('should emit CRMSCRIPT_E001 for unterminated string literals', () => {
    const code = 'String s = "unterminated';
  const diags = computeDiagnostics(code);
    expect(diags.length).toBeGreaterThan(0);
    const codes = diags.map(d => String(d.code));
    expect(codes).toContain('CRMSCRIPT_E001');
    expect(diags[0].severity).toBe(DiagnosticSeverity.Error);
  });
});
