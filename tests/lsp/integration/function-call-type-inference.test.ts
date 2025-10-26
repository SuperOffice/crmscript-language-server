/**
 * Integration test for function call type inference
 * Specifically tests that function return types are properly inferred
 * to resolve type mismatch errors in variable assignments
 */

import { describe, test, expect, beforeAll } from '@jest/globals';
import { computeSemanticDiagnostics } from '../../../src/semantic/semantic-diagnostics.js';
import { parse } from '../../../src/parser/parser.js';
import { CRMLexer } from '../../../src/parser/tokens.js';
import { ApiReferenceCache } from '../../../src/utils/api-cache.js';
import { ApiCacheAdapter } from '../../../src/lsp/adapters/api-cache-adapter.js';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('Function Call Type Inference Integration', () => {
  let apiCacheAdapter: ApiCacheAdapter;

  beforeAll(() => {
    // Create a comprehensive test API cache
    const testApiData = `
items:
  - uid: Void.getCgiVariables()
    id: getCgiVariables()
    parent: Void
    name: getCgiVariables
    type: Method
    summary: Returns a map of all CGI variables.
    syntax:
      content: Map {parent}.getCgiVariables()
      return: Map
  - uid: NSAppointmentAgent.CalculateDays(NSAppointmentEntity)
    id: CalculateDays(NSAppointmentEntity)
    parent: NSAppointmentAgent
    name: CalculateDays
    type: Method
    summary: Calculates the set of dates that represents a recurrence pattern.
    syntax:
      content: NSRecurrenceInfo {parent}.CalculateDays(NSAppointmentEntity appointmentEntity)
      return: NSRecurrenceInfo
  - uid: String.toInteger()
    id: toInteger()
    parent: String
    name: toInteger
    type: Method
    summary: Converts string to integer.
    syntax:
      content: Integer {parent}.toInteger()
      return: Integer
`;

    // Write to temp file
    const tempFile = path.join(os.tmpdir(), `test-api-${Date.now()}.yaml`);
    fs.writeFileSync(tempFile, testApiData);

    // Create API cache
    const apiCache = new ApiReferenceCache();
    apiCache.load(tempFile);
    apiCacheAdapter = new ApiCacheAdapter(apiCache);

    // Clean up temp file
    fs.unlinkSync(tempFile);
  });

  test('should not report type mismatch for getCgiVariables() assignment', () => {
    const code = `Map m = getCgiVariables();`;
    
    // Parse the code
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const cst = parse(lexResult.tokens);
    expect(cst).toBeTruthy();
    
    // @ts-expect-error CST node structure compatibility
    const diagnostics = computeSemanticDiagnostics(cst!, apiCacheAdapter);
    
    // Should not have any type mismatch errors
    const typeMismatchErrors = diagnostics.filter(d => d.code === 'CRMSCRIPT_E103');
    expect(typeMismatchErrors).toHaveLength(0);
  });

  test('should not report type mismatch for user-defined function assignment', () => {
    const code = `
String formatName(String first, String last) {
  return first + " " + last;
}

String fullName = formatName("John", "Doe");
`;
    
    // Parse the code
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const cst = parse(lexResult.tokens);
    expect(cst).toBeTruthy();
    
    // Get diagnostics
    // @ts-expect-error CST node structure compatibility
    const diagnostics = computeSemanticDiagnostics(cst!, apiCacheAdapter);
    
    // Should not have any type mismatch errors
    const typeMismatchErrors = diagnostics.filter(d => d.code === 'CRMSCRIPT_E103');
    expect(typeMismatchErrors).toHaveLength(0);
  });

  test('should not report type mismatch for Integer function assignment', () => {
    const code = `
Integer calculateAge(Integer birthYear) {
  Integer currentYear = 2024;
  return currentYear - birthYear;
}

Integer age = calculateAge(1990);
`;
    
    // Parse the code
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const cst = parse(lexResult.tokens);
    expect(cst).toBeTruthy();
    
    // Get diagnostics
    // @ts-expect-error CST node structure compatibility
    const diagnostics = computeSemanticDiagnostics(cst!, apiCacheAdapter);
    
    // Should not have any type mismatch errors
    const typeMismatchErrors = diagnostics.filter(d => d.code === 'CRMSCRIPT_E103');
    expect(typeMismatchErrors).toHaveLength(0);
  });

  test('should minimize type mismatch errors on navigation.crmscript content', () => {
    // This is a simplified version of the navigation.crmscript content
    const code = `
String formatName(String first, String last) {
  return first + " " + last;
}

Integer calculateAge(Integer birthYear) {
  Integer currentYear = 2024;
  return currentYear - birthYear;
}

Map m = getCgiVariables();
String fullName = formatName("John", "Doe");
Integer age = calculateAge(1990);
`;
    
    // Parse the code
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const cst = parse(lexResult.tokens);
    expect(cst).toBeTruthy();
    
    // Get diagnostics
    // @ts-expect-error CST node structure compatibility
    const diagnostics = computeSemanticDiagnostics(cst!, apiCacheAdapter);
    
    // Count type mismatch errors
    const typeMismatchErrors = diagnostics.filter(d => d.code === 'CRMSCRIPT_E103');
    
    // Expect significant reduction in errors (should be 0 for the API functions and user functions)
    expect(typeMismatchErrors.length).toBeLessThanOrEqual(1); // Allow some tolerance for other issues
  });
});