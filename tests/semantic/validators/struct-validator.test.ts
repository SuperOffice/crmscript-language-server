import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';

describe('Struct Member Validator', () => {
  it('should not warn for valid member access', () => {
    const code = `
      struct Point { Integer x; Integer y; };
      Point p;
      p.x;
    `;
  const diags = computeDiagnostics(code);
  // Debug output
  // eslint-disable-next-line no-console
  console.log('Struct valid diags:', JSON.stringify(diags, null, 2));
    expect(diags.length).toBe(0);
  });

  it('should report invalid member access', () => {
    const code = `
      struct Point { Integer x; Integer y; };
      Point p;
      p.123invalid;
    `;
  const diags = computeDiagnostics(code);
  // eslint-disable-next-line no-console
  console.log('Struct invalid diags:', JSON.stringify(diags, null, 2));
    const codes = diags.map(d => String(d.code));
    expect(codes).toContain('CRMSCRIPT_E102');
  });
});
