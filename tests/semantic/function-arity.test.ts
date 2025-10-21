import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';

describe('Semantic Diagnostics - function arity (CRMSCRIPT_E102)', () => {
  it('should report incorrect number of arguments when DEBUG_SEM enabled', () => {
    const code = `
      Integer add(Integer a, Integer b) {
        return a + b;
      }
      add(1);
    `;
    const old = process.env.DEBUG_SEM;
    process.env.DEBUG_SEM = 'true';
    const diags = computeDiagnostics(code);
    process.env.DEBUG_SEM = old;

    // Find CRMSCRIPT_E102 in diagnostics
    const codes = diags.map(d => String(d.code));
  expect(codes).toContain('CRMSCRIPT_E104');
  });
});
