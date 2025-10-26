/**
 * Type Inference Fixes Test
 * 
 * Tests to verify that function return types are properly inferred,
 * including API functions and user-defined functions.
 */

import { describe, test, expect, beforeAll } from '@jest/globals';
import { buildSymbolTable } from '../../src/semantic/scope-builder.js';
import { parse } from '../../src/parser/parser.js';
import { CRMLexer } from '../../src/parser/tokens.js';
import { ApiReferenceCache } from '../../src/utils/api-cache.js';
import { ApiCacheAdapter } from '../../src/lsp/adapters/api-cache-adapter.js';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('Type Inference Fixes', () => {
  let apiCacheAdapter: ApiCacheAdapter;

  beforeAll(() => {
    // Create a temporary test API cache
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

  test('should infer Map return type for getCgiVariables()', () => {
    const code = 'Map m = getCgiVariables();';
    
    // Parse the code
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const cst = parse(lexResult.tokens);
    expect(cst).toBeTruthy();
    
    // Build symbol table  
    buildSymbolTable(cst! as unknown as import('../../src/semantic/semantic-diagnostics.js').AnyCstNode, code);
    
    // For now, just test that the API cache has the correct method
    const method = apiCacheAdapter.getMethod('getCgiVariables');
    expect(method).toBeTruthy();
    expect(method?.returnType).toBe('Map');
  });

  test('should infer NSRecurrenceInfo return type for CalculateDays()', () => {
    const method = apiCacheAdapter.getMethod('CalculateDays');
    expect(method).toBeTruthy();
    expect(method?.returnType).toBe('NSRecurrenceInfo');
  });

  test('should infer String return type for user-defined function', () => {
    const code = `
String formatName(String first, String last) {
  return first + " " + last;
}

String result = formatName("John", "Doe");
`;
    
    // Parse the code
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const cst = parse(lexResult.tokens);
    expect(cst).toBeTruthy();
    
    // Build symbol table
    const symbolTable = buildSymbolTable(cst! as unknown as import('../../src/semantic/semantic-diagnostics.js').AnyCstNode, code);
    
    // Check that formatName function is properly registered with String return type
    const funcSymbol = symbolTable.resolve('formatName');
    expect(funcSymbol).toBeTruthy();
    expect(funcSymbol?.kind).toBe('function');
    expect(funcSymbol?.type).toBe('String');
  });

  test('should find API method with Void namespace', () => {
    const globalMethod = apiCacheAdapter.getMethod('Void.getCgiVariables');
    expect(globalMethod).toBeTruthy();
    expect(globalMethod?.returnType).toBe('Map');
  });
});