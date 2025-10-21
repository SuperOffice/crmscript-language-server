import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';

describe('Type Validator (CRMSCRIPT_E103)', () => {
  it('should report type mismatch on variable assignment', () => {
    const code = `
      Integer x = "hello";
    `;
  const diags = computeDiagnostics(code);
    const codes = diags.map(d => String(d.code));
    expect(codes).toContain('CRMSCRIPT_E103');
  });

  it('should report return type mismatch', () => {
    const code = `
      Integer add(Integer a, Integer b) {
        return "x";
      }
    `;
  const diags = computeDiagnostics(code);
  // eslint-disable-next-line no-console
  console.log('Nested struct diags:', JSON.stringify(diags, null, 2));
    const codes = diags.map(d => String(d.code));
    expect(codes).toContain('CRMSCRIPT_E103');
  });

  it('should not report for compatible types', () => {
    const code = `
      Integer x = 5;
      Integer add(Integer a) { return a; }
    `;
    const diags = computeDiagnostics(code);
    const codes = diags.map(d => String(d.code));
    expect(codes).not.toContain('CRMSCRIPT_E103');
  });

  it('should infer array element types and allow assignment', () => {
    const code = `
      Integer[] arr;
      Integer x = arr[0];
    `;
    const diags = computeDiagnostics(code);
    const codes = diags.map(d => String(d.code));
    expect(codes).not.toContain('CRMSCRIPT_E103');
  });

  it('should detect nested struct member types', () => {
    const code = `
      struct Inner { Integer v; };
      struct Outer { Inner i; };
      Outer o;
      Integer x = o.i.v;
    `;
    const diags = computeDiagnostics(code);
    const codes = diags.map(d => String(d.code));
    expect(codes).not.toContain('CRMSCRIPT_E103');
  });
});
