/**
 * Test case to reproduce the issue where red squiggles appear when 
 * comments are above function calls
 */

import { expect, test } from '@jest/globals';
import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';

describe('Comment Interaction with Struct Validator', () => {
  test('should not report struct member errors when comments are above function calls', () => {
    // Scenario: User reports red squiggles appear when comments are above function calls
    const codeWithComments = `DateTime dt = DateTime();
// This is a comment line
dt = dt.addMonth(4);

NSAppointmentAgent aa = NSAppointmentAgent();
// Another comment
NSRecurrenceInfo ri = aa.CalculateDays(NSAppointmentEntity());`;

    const diags = computeDiagnostics(codeWithComments);
    
    // Filter for CRMSCRIPT_E102 errors (invalid struct member access)
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    // eslint-disable-next-line no-console
    console.log('CRMSCRIPT_E102 errors with comments:', structMemberErrors);
    
    // Should NOT have any struct member access errors for valid API methods
    expect(structMemberErrors.length).toBe(0);
  });

  test('should not report struct member errors when empty lines are above function calls', () => {
    // Scenario: User reports red squiggles disappear when empty lines are added
    const codeWithEmptyLines = `DateTime dt = DateTime();

dt = dt.addMonth(4);

NSAppointmentAgent aa = NSAppointmentAgent();

NSRecurrenceInfo ri = aa.CalculateDays(NSAppointmentEntity());`;

    const diags = computeDiagnostics(codeWithEmptyLines);
    
    // Filter for CRMSCRIPT_E102 errors (invalid struct member access)
    const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
    // eslint-disable-next-line no-console
    console.log('CRMSCRIPT_E102 errors with empty lines:', structMemberErrors);
    
    // Should NOT have any struct member access errors for valid API methods
    expect(structMemberErrors.length).toBe(0);
  });

  test('should compare behavior with different line structures', () => {
    // Test multiple scenarios to see if there are any differences
    const scenarios = [
      {
        name: 'no spacing',
        code: `DateTime dt = DateTime();
dt = dt.addMonth(4);
NSAppointmentAgent aa = NSAppointmentAgent();
NSRecurrenceInfo ri = aa.CalculateDays(NSAppointmentEntity());`
      },
      {
        name: 'with comments',
        code: `DateTime dt = DateTime();
// This is a comment
dt = dt.addMonth(4);
NSAppointmentAgent aa = NSAppointmentAgent();
// Another comment  
NSRecurrenceInfo ri = aa.CalculateDays(NSAppointmentEntity());`
      },
      {
        name: 'with empty lines',
        code: `DateTime dt = DateTime();

dt = dt.addMonth(4);

NSAppointmentAgent aa = NSAppointmentAgent();

NSRecurrenceInfo ri = aa.CalculateDays(NSAppointmentEntity());`
      },
      {
        name: 'mixed comments and empty lines',
        code: `DateTime dt = DateTime();
// Comment here

dt = dt.addMonth(4);

NSAppointmentAgent aa = NSAppointmentAgent();
// Final comment

NSRecurrenceInfo ri = aa.CalculateDays(NSAppointmentEntity());`
      }
    ];

    scenarios.forEach(scenario => {
      // eslint-disable-next-line no-console
      console.log(`\n=== Testing scenario: ${scenario.name} ===`);
      const diags = computeDiagnostics(scenario.code);
      const structMemberErrors = diags.filter(d => String(d.code) === 'CRMSCRIPT_E102');
      
      // eslint-disable-next-line no-console
      console.log(`CRMSCRIPT_E102 errors in ${scenario.name}:`, structMemberErrors.length);
      if (structMemberErrors.length > 0) {
        // eslint-disable-next-line no-console
        console.log('Error details:', structMemberErrors);
      }
      
      // All scenarios should have NO struct member access errors for valid API methods
      expect(structMemberErrors.length).toBe(0);
    });
  });
});