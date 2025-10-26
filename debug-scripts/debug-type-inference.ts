/**
 * Test script to check diagnostics on navigation.crmscript
 * to verify that type inference fixes have resolved the type mismatch errors
 */

import { readFileSync } from 'fs';
import { CRMLexer } from '../src/parser/tokens.js';
import { parse } from '../src/parser/parser.js';
import { computeSemanticDiagnostics } from '../src/semantic/semantic-diagnostics.js';
import { ApiReferenceCache } from '../src/utils/api-cache.js';
import { ApiCacheAdapter } from '../src/lsp/adapters/api-cache-adapter.js';
import path from 'path';

async function testNavigationDiagnostics() {
  // Read the navigation file
  const filePath = './test-workspace/navigation.crmscript';
  const code = readFileSync(filePath, 'utf-8');
  
  console.log('Testing type inference fixes on navigation.crmscript...\n');
  
  // Load API cache
  const apiCache = new ApiReferenceCache();
  const yamlPath = path.resolve(__dirname, '../assets/api-reference.yaml');
  const success = apiCache.load(yamlPath);
  if (!success) {
    console.log('Failed to load API cache');
    return;
  }
  const apiCacheAdapter = new ApiCacheAdapter(apiCache);
  
  // Parse the code
  const lexResult = CRMLexer.tokenize(code);
  if (lexResult.errors.length > 0) {
    console.log('Lexer errors:', lexResult.errors);
    return;
  }
  
  const cst = parse(lexResult.tokens);
  if (!cst) {
    console.log('Parse failed');
    return;
  }
  
  // Get diagnostics
  const diagnostics = computeSemanticDiagnostics(cst as any, apiCacheAdapter);
  
  console.log(`Found ${diagnostics.length} diagnostic(s):`);
  
  if (diagnostics.length === 0) {
    console.log('✅ No type mismatch errors found! Type inference fixes are working.');
  } else {
    diagnostics.forEach((diag, index) => {
      console.log(`${index + 1}. Line ${diag.range.start.line + 1}: ${diag.message} (${diag.code})`);
    });
  }
  
  // Check specific lines that should be fixed
  const typeMismatchErrors = diagnostics.filter(d => d.code === 'CRMSCRIPT_E103');
  console.log(`\nType mismatch errors: ${typeMismatchErrors.length}`);
  
  if (typeMismatchErrors.length === 0) {
    console.log('✅ All type mismatch errors have been resolved!');
  } else {
    console.log('❌ Still have type mismatch errors:');
    typeMismatchErrors.forEach((diag, index) => {
      console.log(`  ${index + 1}. Line ${diag.range.start.line + 1}: ${diag.message}`);
    });
  }
}

testNavigationDiagnostics().catch(console.error);