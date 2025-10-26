import { findCompletions } from '../../src/lsp/handlers/completion';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position, CompletionList, CompletionItem } from 'vscode-languageserver';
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

describe('IntelliSense Member Completion Fallback Scenarios', () => {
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

  it('should show fallback completions when variable type cannot be resolved', () => {
    // Test scenario where aa is not properly declared but we still try to access members
    const code = `// aa is not declared anywhere
aa.`;
    
    // eslint-disable-next-line no-console
    console.debug('=== FALLBACK COMPLETION TEST ===');
    // eslint-disable-next-line no-console
    console.debug('Code:', code);
    
    // Test completion at the end (after the dot)
    const completions = getCompletions(code, 1, 3, apiCacheAdapter);
    
    // eslint-disable-next-line no-console
    console.debug('Fallback completions returned:', completions.items.length);
    // eslint-disable-next-line no-console
    console.debug('First 10 completion labels:', completions.items.slice(0, 10).map((c: CompletionItem) => c.label));
    
    // Check if we get the generic keywords/global functions
    const hasGenericKeywords = completions.items.some((c: CompletionItem) => 
      ['Bool', 'DateTime', 'String', 'Integer'].includes(c.label)
    );
    
    const hasGlobalMethods = completions.items.some((c: CompletionItem) => 
      ['getAgentId', 'getAgentScheduleId'].includes(c.label)
    );
    
    // eslint-disable-next-line no-console
    console.debug('Has generic keywords:', hasGenericKeywords);
    // eslint-disable-next-line no-console
    console.debug('Has global methods:', hasGlobalMethods);
    
    // In this case, we expect fallback behavior (not specific member completion)
    // Should have some completions but not type-specific ones
    expect(completions.items.length).toBeGreaterThan(0);
  });
  
  it('should handle incomplete variable declaration scenarios', () => {
    // Test scenario similar to user's but with incomplete/problematic syntax
    const code = `NSAppointmentAgent aa
// Some comment (maybe this breaks parsing?)
aa.`;
    
    // eslint-disable-next-line no-console
    console.debug('=== INCOMPLETE DECLARATION TEST ===');
    // eslint-disable-next-line no-console
    console.debug('Code:', code);
    
    const completions = getCompletions(code, 2, 3, apiCacheAdapter);
    
    // eslint-disable-next-line no-console
    console.debug('Completions returned:', completions.items.length);
    // eslint-disable-next-line no-console
    console.debug('First 10 completion labels:', completions.items.slice(0, 10).map((c: CompletionItem) => c.label));
    
    // Check what type of completions we get
    const hasCalculateDays = completions.items.some((c: CompletionItem) => c.label === 'CalculateDays');
    const hasGenericItems = completions.items.some((c: CompletionItem) => 
      ['Bool', 'DateTime', 'getAgentId'].includes(c.label)
    );
    
    // eslint-disable-next-line no-console
    console.debug('Has CalculateDays (type-specific):', hasCalculateDays);
    // eslint-disable-next-line no-console
    console.debug('Has generic items (fallback):', hasGenericItems);
  });
  
  it('should test exact reproduction of user scenario', () => {
    // Test the exact scenario from the user's screenshot
    const code = `NSAppointmentAgent aa = GetAppointmentAgent();

aa.`;
    
    // eslint-disable-next-line no-console
    console.debug('=== EXACT USER SCENARIO TEST ===');
    // eslint-disable-next-line no-console
    console.debug('Code with blank line:', code);
    
    const completions = getCompletions(code, 2, 3, apiCacheAdapter);
    
    // eslint-disable-next-line no-console
    console.debug('Completions returned:', completions.items.length);
    // eslint-disable-next-line no-console
    console.debug('First 10 completion labels:', completions.items.slice(0, 10).map((c: CompletionItem) => c.label));
    
    // This should work correctly and return NSAppointmentAgent methods
    const hasCalculateDays = completions.items.some((c: CompletionItem) => c.label === 'CalculateDays');
    const hasGenericKeywords = completions.items.some((c: CompletionItem) => 
      ['age', 'Bool', 'DateTime', 'department'].includes(c.label)
    );
    
    // eslint-disable-next-line no-console
    console.debug('Has CalculateDays method:', hasCalculateDays);
    // eslint-disable-next-line no-console
    console.debug('Has generic keywords (should be false):', hasGenericKeywords);
    
    // This should pass - we expect NSAppointmentAgent methods, not generic keywords
    expect(hasCalculateDays).toBe(true);
    expect(hasGenericKeywords).toBe(false);
  });
});