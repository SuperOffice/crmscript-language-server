import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import { DiagnosticSeverity } from 'vscode-languageserver';

describe('Semantic Diagnostics (T084)', () => {
  it('should filter diagnostics by changedRange', () => {
    const code = `Integer x = "hello";\nInteger y = 5;`;
    
    // Test with consistent DEBUG_SEM setting
    process.env.DEBUG_SEM = 'true';
    const full = computeDiagnostics(code);
    expect(full.length).toBeGreaterThan(0);

    // Request diagnostics only for line 1 (second line) 
    const partial = computeDiagnostics(code, { startLine: 1, endLine: 1 });
    process.env.DEBUG_SEM = 'false';
    
    // Should only include diagnostics on line 1 (unused variable 'y')
    expect(partial.length).toBe(1);
    expect(partial[0].message).toContain("Unused variable 'y'");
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
