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

/**
 * Helper to find completion item by label
 */
function findCompletion(items: CompletionItem[], label: string): CompletionItem | undefined {
  return items.find(item => item.label === label);
}

describe('IntelliSense Member Completion Bug', () => {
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

  it('should show NSAppointmentAgent methods when typing "aa." after NSAppointmentAgent declaration', async () => {
    // This reproduces the user's issue
    const code = `NSAppointmentAgent aa = GetAppointmentAgent();
// Some comment
aa.`;
    
    // eslint-disable-next-line no-console
    console.debug('=== MEMBER COMPLETION DEBUG TEST ===');
    // eslint-disable-next-line no-console
    console.debug('Code:', code);
    // eslint-disable-next-line no-console
    console.debug('Testing completion at position after "aa."');
    
    // Test completion at the end (after the dot)
    const completions = getCompletions(code, 2, 3, apiCacheAdapter);
    
    // eslint-disable-next-line no-console
    console.debug('Completions returned:', completions.items.length);
    // eslint-disable-next-line no-console
    console.debug('First 10 completion labels:', completions.items.slice(0, 10).map((c: CompletionItem) => c.label));
    
    // Should have method completions
    expect(completions.items.length).toBeGreaterThan(0);
    
    // Should have NSAppointmentAgent specific methods like CalculateDays
    const hasCalculateDays = completions.items.some((c: CompletionItem) => c.label === 'CalculateDays');
    // eslint-disable-next-line no-console
    console.debug('Has CalculateDays method:', hasCalculateDays);
    
    // Should NOT have generic keywords like "age", "Bool", "DateTime"
    const hasGenericKeywords = completions.items.some((c: CompletionItem) => 
      ['age', 'Bool', 'DateTime', 'department'].includes(c.label)
    );
    // eslint-disable-next-line no-console
    console.debug('Has generic keywords (should be false):', hasGenericKeywords);
    
    expect(hasCalculateDays).toBe(true);
    expect(hasGenericKeywords).toBe(false);
  });
  
  it('should show type members in API cache for NSAppointmentAgent', () => {
    // eslint-disable-next-line no-console
    console.debug('=== API CACHE DEBUG ===');
    
    // Check if NSAppointmentAgent type exists in cache
    const allTypes = apiCacheAdapter.getNamespaces();
    // eslint-disable-next-line no-console
    console.debug('Total types in cache:', allTypes.length);
    // eslint-disable-next-line no-console
    console.debug('First 10 types:', allTypes.slice(0, 10));
    
    const hasNSAppointmentAgent = allTypes.includes('NSAppointmentAgent');
    // eslint-disable-next-line no-console
    console.debug('Has NSAppointmentAgent type:', hasNSAppointmentAgent);
    
    if (hasNSAppointmentAgent) {
      const members = apiCacheAdapter.getTypeMembers('NSAppointmentAgent');
      // eslint-disable-next-line no-console
      console.debug('NSAppointmentAgent members count:', members.length);
      // eslint-disable-next-line no-console
      console.debug('First 10 member names:', members.slice(0, 10).map((m: any) => m.name)); // eslint-disable-line @typescript-eslint/no-explicit-any
      
      const hasCalculateDays = members.some((m: any) => m.name === 'CalculateDays'); // eslint-disable-line @typescript-eslint/no-explicit-any
      // eslint-disable-next-line no-console
      console.debug('NSAppointmentAgent has CalculateDays:', hasCalculateDays);
      
      expect(members.length).toBeGreaterThan(0);
      expect(hasCalculateDays).toBe(true);
    }
    
    expect(hasNSAppointmentAgent).toBe(true);
  });
});