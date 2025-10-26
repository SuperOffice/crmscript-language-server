import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';

describe('Array Diagnostic Fix - CRMSCRIPT_E102', () => {
  it('should not report invalid member access for array pushBack method', () => {
    const code = `
      void test() {
        String[] strings;
        strings.pushBack("test");
      }
    `;
    const diags = computeDiagnostics(code);
    
    // Debug output to see all diagnostics
    // eslint-disable-next-line no-console
    console.log('Array pushBack diags:', JSON.stringify(diags, null, 2));
    
    // Should not have any CRMSCRIPT_E102 errors for valid array method access
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    expect(structMemberErrors).toHaveLength(0);
  });

  it('should not report invalid member access for Integer array methods', () => {
    const code = `
      void test() {
        Integer[] numbers;
        numbers.pushBack(42);
        numbers.length();
        numbers.clear();
      }
    `;
    const diags = computeDiagnostics(code);
    
    // Should not have any CRMSCRIPT_E102 errors for valid array method access
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    expect(structMemberErrors).toHaveLength(0);
  });

  it('should not report invalid member access for multi-dimensional arrays', () => {
    const code = `
      void test() {
        String[][] matrix;
        matrix.pushBack(StringArray());
        matrix.length();
      }
    `;
    const diags = computeDiagnostics(code);
    
    // Should not have any CRMSCRIPT_E102 errors for valid array method access
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    expect(structMemberErrors).toHaveLength(0);
  });

  it('should still report actual invalid member access on arrays', () => {
    const code = `
      void test() {
        String[] strings;
        strings.invalidProperty;
      }
    `;
    
    const diags = computeDiagnostics(code);
    
    // Should have CRMSCRIPT_E102 error for truly invalid member
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    expect(structMemberErrors.length).toBeGreaterThan(0);
    
    // Verify it mentions the invalid member
    const errorMessage = structMemberErrors[0]?.message || '';
    expect(errorMessage.toLowerCase()).toContain('invalidproperty');
  });
});