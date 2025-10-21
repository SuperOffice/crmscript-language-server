import { computeDiagnostics } from '../../src/diagnostics/diagnostics';

describe('Semantic Diagnostics - duplicate declaration (CRMSCRIPT_E101)', () => {
  it('reports duplicate variable declarations', () => {
    const code = 'Integer x = 1; Integer x = 2;';
    const diags = computeDiagnostics(code);
    const codes = diags.map(d => (d as unknown as { code?: string }).code);
    expect(codes).toContain('CRMSCRIPT_E101');
  });
});
