import { computeDiagnostics } from '../../src/diagnostics/diagnostics';

describe('Semantic Diagnostics - undefined variable (CRMSCRIPT_E100)', () => {
  it('reports undefined variable usage', () => {
    const code = 'Integer x = 5; y = x + 1;';
    const diags = computeDiagnostics(code);
  const codes = diags.map(d => (d as unknown as { code?: string }).code);
    expect(codes).toContain('CRMSCRIPT_E100');
  });
});
