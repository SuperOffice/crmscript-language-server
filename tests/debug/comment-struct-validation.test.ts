import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import type { Diagnostic } from 'vscode-languageserver/node';

describe('Comments Impact Struct Validation', () => {
  beforeAll(() => {
    // Enable debug output
    process.env.DEBUG_STRUCT = 'true';
  });
  
  afterAll(() => {
    delete process.env.DEBUG_STRUCT;
  });

  it('should not report invalid member access when comments are present', () => {
    const code = `
void test() {
  DateTime dt = DateTime.Now();
  // why is this failing?
  dt = dt.addMonth(4);
  
  NSAppointmentAgent aa = NSAppointmentAgent();
  NSRecurrenceInfo ae = NSRecurrenceInfo();
  // this causes red squiggle
  NSRecurrenceInfo ri = aa.CalculateDays(ae);
}
    `;

    const diagnostics = computeDiagnostics(code);
    // eslint-disable-next-line no-console
    console.log('Diagnostics found:', diagnostics.map((d: Diagnostic) => ({ 
      line: d.range.start.line,
      message: d.message,
      code: d.code 
    })));
    
    // Should not report any CRMSCRIPT_E102 errors for addMonth or CalculateDays
    const structErrors = diagnostics.filter((d: Diagnostic) => d.code === 'CRMSCRIPT_E102');
    expect(structErrors).toHaveLength(0);
  });
});