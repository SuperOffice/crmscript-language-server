import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';

describe('Function Call Assignment - No False Positives', () => {
  it('should not report invalid member access for function call assignments', () => {
    const code = `
      NSAppointmentEntity ae;
      NSAppointmentAgent aa;
      NSRecurrenceInfo ri = aa.CalculateDays(ae);
    `;
    
    // Set debug environment variable to see what's in structMembers
    process.env.DEBUG_SEM = 'true';
    const diags = computeDiagnostics(code);
    process.env.DEBUG_SEM = 'false';
    
    // Debug output to see all diagnostics
    // eslint-disable-next-line no-console
    console.log('Function call assignment diags:', JSON.stringify(diags, null, 2));
    
    // Should not have any CRMSCRIPT_E102 errors for valid function calls
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    expect(structMemberErrors).toHaveLength(0);
  });

  it('should not report invalid member access for method chaining', () => {
    const code = `
      String name = "test";
      String result = name.toUpper().toLower();
    `;
    const diags = computeDiagnostics(code);
    
    // Should not have any CRMSCRIPT_E102 errors for valid method chaining
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    expect(structMemberErrors).toHaveLength(0);
  });

  it('should not report invalid member access for Map operations', () => {
    const code = `
      Map m = getCgiVariables();
      String value = m.getValue("key");
    `;
    const diags = computeDiagnostics(code);
    
    // Should not have any CRMSCRIPT_E102 errors for valid Map operations
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    expect(structMemberErrors).toHaveLength(0);
  });
});