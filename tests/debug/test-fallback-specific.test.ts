import { findCompletions } from '../../src/lsp/handlers/completion';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position, CompletionList } from 'vscode-languageserver';
import { ApiReferenceCache } from '../../src/utils/api-cache';
import { ApiCacheAdapter } from '../../src/lsp/adapters/api-cache-adapter';
import * as path from 'path';

/**
 * Get completion suggestions at position with API cache
 */
function getCompletions(code: string, line: number, character: number, apiCacheAdapter: ApiCacheAdapter): CompletionList {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  // Call the actual handler with API cache adapter
  return findCompletions(document, position, undefined, apiCacheAdapter);
}

describe('Test Specific Fallback Case', () => {
  let apiCache: ApiReferenceCache;
  let apiCacheAdapter: ApiCacheAdapter;

  beforeAll(() => {
    apiCache = new ApiReferenceCache();
    
    // Load the API reference YAML file
    const yamlPath = path.join(__dirname, '../../assets/api-reference.yaml');
    const success = apiCache.load(yamlPath);
    expect(success).toBe(true);
    
    apiCacheAdapter = new ApiCacheAdapter(apiCache);
  });

  it('should test the exact "aa.." case to see if fallback triggers', () => {
    const sourceCode = 'NSAppointmentAgent aa;\naa..';
    const position = { line: 1, character: 4 }; // Right after the second dot
    
    // eslint-disable-next-line no-console
    console.debug('=== TESTING EXACT FALLBACK CASE: aa.. ===');
    // eslint-disable-next-line no-console
    console.debug('Source code:', JSON.stringify(sourceCode));
    // eslint-disable-next-line no-console
    console.debug('Position:', position);
    
    // Find completions
    const completions = getCompletions(sourceCode, position.line, position.character, apiCacheAdapter);
    
    // eslint-disable-next-line no-console
    console.debug('Completions count:', completions.items.length);
    // eslint-disable-next-line no-console
    console.debug('First 5 completions:', completions.items.slice(0, 5).map(c => c.label));
    
    // Should NOT show keywords/global methods, should show NSAppointmentAgent methods
    const hasKeywords = completions.items.some(c => ['Bool', 'String', 'Integer', 'if', 'else'].includes(c.label));
    const hasCalculateDays = completions.items.some(c => c.label === 'CalculateDays');
    
    // eslint-disable-next-line no-console
    console.debug('Has keywords:', hasKeywords);
    // eslint-disable-next-line no-console
    console.debug('Has CalculateDays:', hasCalculateDays);
    
    expect(hasKeywords).toBe(false); // Should not have keywords if fallback works
    expect(hasCalculateDays).toBe(true); // Should have type-specific methods
  });
});