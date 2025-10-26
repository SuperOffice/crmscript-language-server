import { describe, test, expect } from '@jest/globals';
import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';
import type { Diagnostic } from 'vscode-languageserver';

describe('Incremental Parsing - Semantic Diagnostics', () => {
  test('should compute semantic diagnostics on full document even with incremental changes', () => {
    // This code has a function definition and a function call with potential type mismatch
    const code = `
String formatName(String first, String last) {
  return first + " " + last;
}

// This line will be "changed" in incremental parsing
String result = formatName("John", "Doe");
`;

    // Simulate incremental change - only line 6 changed
    const changedRange = { startLine: 5, endLine: 5 };
    
    // Compute diagnostics with changed range
    const diagnostics = computeDiagnostics(code, changedRange);
    
    // Should NOT have type mismatch errors because semantic analysis uses full context
    const typeMismatchErrors = diagnostics.filter((d: Diagnostic) => d.code === 'CRMSCRIPT_E103');
    expect(typeMismatchErrors).toHaveLength(0);
    
    // Verify that the function call type was properly inferred from the function definition
    // (Even though the function definition is outside the changed range)
  });

  test('should compute semantic diagnostics on full document without changed range', () => {
    const code = `
String formatName(String first, String last) {
  return first + " " + last;
}

String result = formatName("John", "Doe");
`;

    // No changed range - full document analysis
    const diagnostics = computeDiagnostics(code);
    
    // Should NOT have type mismatch errors
    const typeMismatchErrors = diagnostics.filter((d: Diagnostic) => d.code === 'CRMSCRIPT_E103');
    expect(typeMismatchErrors).toHaveLength(0);
  });
});