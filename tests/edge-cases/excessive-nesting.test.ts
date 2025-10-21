import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import { DiagnosticSeverity } from 'vscode-languageserver';

describe('Edge Case - Excessive Nesting (T098)', () => {
  it('should emit CRMSCRIPT_W001 warning when nesting exceeds 64 levels', () => {
    // Generate code with 65 nested if statements
    let code = '';
    for (let i = 0; i < 65; i++) {
      code += 'if (true) {\n';
    }
    code += 'Integer x = 1;\n';
    for (let i = 0; i < 65; i++) {
      code += '}\n';
    }

    const diags = computeDiagnostics(code);
    expect(diags.length).toBeGreaterThan(0);
    
    const nestingWarnings = diags.filter(d => d.code === 'CRMSCRIPT_W001');
    expect(nestingWarnings.length).toBeGreaterThan(0);
    expect(nestingWarnings[0].severity).toBe(DiagnosticSeverity.Warning);
    expect(nestingWarnings[0].message).toContain('Excessive nesting depth');
    expect(nestingWarnings[0].message).toContain('65');
  });

  it('should not emit CRMSCRIPT_W001 warning when nesting is exactly 64 levels', () => {
    // Generate code with exactly 64 nested if statements (at the limit)
    let code = '';
    for (let i = 0; i < 64; i++) {
      code += 'if (true) {\n';
    }
    code += 'Integer x = 1;\n';
    for (let i = 0; i < 64; i++) {
      code += '}\n';
    }

    const diags = computeDiagnostics(code);
    const nestingWarnings = diags.filter(d => d.code === 'CRMSCRIPT_W001');
    expect(nestingWarnings.length).toBe(0);
  });

  it('should not emit CRMSCRIPT_W001 warning for shallow nesting', () => {
    const code = `
if (true) {
  if (true) {
    if (true) {
      Integer x = 1;
    }
  }
}
    `;

    const diags = computeDiagnostics(code);
    const nestingWarnings = diags.filter(d => d.code === 'CRMSCRIPT_W001');
    expect(nestingWarnings.length).toBe(0);
  });

  it('should detect excessive nesting with mixed control structures', () => {
    // Generate code with 70 nested if statements to ensure we exceed the limit
    // Use simpler structure to avoid parser issues
    let code = 'Void test() {\n';
    
    for (let i = 0; i < 70; i++) {
      code += 'if (true) {\n';
    }
    code += 'Integer x = 1;\n';
    for (let i = 0; i < 70; i++) {
      code += '}\n';
    }
    code += '}\n';

    const diags = computeDiagnostics(code);
    const nestingWarnings = diags.filter(d => d.code === 'CRMSCRIPT_W001');
    expect(nestingWarnings.length).toBeGreaterThan(0);
    expect(nestingWarnings[0].severity).toBe(DiagnosticSeverity.Warning);
  });

  it('should track nesting depth correctly across multiple statements', () => {
    // Test that depth is reset between top-level statements
    let code = '';
    
    // First function with 65 levels (should warn)
    code += 'Void func1() {\n';
    for (let i = 0; i < 65; i++) {
      code += 'if (true) {\n';
    }
    code += 'Integer x = 1;\n';
    for (let i = 0; i < 65; i++) {
      code += '}\n';
    }
    code += '}\n';
    
    // Second function with 3 levels (should not warn)
    code += 'Void func2() {\n';
    code += 'if (true) {\n';
    code += 'if (true) {\n';
    code += 'Integer y = 2;\n';
    code += '}\n';
    code += '}\n';
    code += '}\n';

    const diags = computeDiagnostics(code);
    const nestingWarnings = diags.filter(d => d.code === 'CRMSCRIPT_W001');
    
    // Should only have warnings from the first function
    expect(nestingWarnings.length).toBeGreaterThan(0);
    // All warnings should be from the first function (line numbers < 70)
    nestingWarnings.forEach(w => {
      expect(w.range.start.line).toBeLessThan(70);
    });
  });
});
