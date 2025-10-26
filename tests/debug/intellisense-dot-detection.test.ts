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

describe('IntelliSense Dot Detection Issues', () => {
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

  it('should show what happens when completion is requested right before the dot', () => {
    // Test completion right before the dot instead of after
    const code = `NSAppointmentAgent aa = GetAppointmentAgent();
aa.`;
    
    // eslint-disable-next-line no-console
    console.debug('=== COMPLETION BEFORE DOT TEST ===');
    // eslint-disable-next-line no-console
    console.debug('Code:', code);
    
    // Test completion right BEFORE the dot (position 2, 2 instead of 2, 3)
    const completions = getCompletions(code, 1, 2, apiCacheAdapter);
    
    // eslint-disable-next-line no-console
    console.debug('Completions before dot:', completions.items.length);
    // eslint-disable-next-line no-console
    console.debug('First 10 completion labels:', completions.items.slice(0, 10).map((c: CompletionItem) => c.label));
    
    // Check what we get when not in member access mode
    const hasKeywords = completions.items.some((c: CompletionItem) => 
      ['Bool', 'DateTime', 'String', 'Integer'].includes(c.label)
    );
    
    const hasGlobalMethods = completions.items.some((c: CompletionItem) => 
      c.label.includes('getAgent')
    );
    
    // eslint-disable-next-line no-console
    console.debug('Has keywords when not in member mode:', hasKeywords);
    // eslint-disable-next-line no-console
    console.debug('Has global methods when not in member mode:', hasGlobalMethods);
  });
  
  it('should test completion at different character positions around the dot', () => {
    const code = `NSAppointmentAgent aa = GetAppointmentAgent();
aa.CalculateDays`;
    
    // eslint-disable-next-line no-console
    console.debug('=== POSITION TESTING ===');
    
    // Test at position of 'a' (character 0)
    const comp0 = getCompletions(code, 1, 0, apiCacheAdapter);
    // eslint-disable-next-line no-console
    console.debug('At position "a" (0):', comp0.items.length, 'items');
    
    // Test at position after 'a' (character 1)  
    const comp1 = getCompletions(code, 1, 1, apiCacheAdapter);
    // eslint-disable-next-line no-console
    console.debug('After "a" (1):', comp1.items.length, 'items');
    
    // Test at position after 'aa' (character 2)
    const comp2 = getCompletions(code, 1, 2, apiCacheAdapter);
    // eslint-disable-next-line no-console
    console.debug('After "aa" (2):', comp2.items.length, 'items');
    
    // Test at position of '.' (character 3)
    const comp3 = getCompletions(code, 1, 3, apiCacheAdapter);
    // eslint-disable-next-line no-console
    console.debug('At dot "." (3):', comp3.items.length, 'items');
    
    // Test at position after '.' (character 4)
    const comp4 = getCompletions(code, 1, 4, apiCacheAdapter);
    // eslint-disable-next-line no-console
    console.debug('After dot (4):', comp4.items.length, 'items');
    
    // Test completion in middle of 'CalculateDays' 
    const comp10 = getCompletions(code, 1, 10, apiCacheAdapter);
    // eslint-disable-next-line no-console
    console.debug('In middle of method name (10):', comp10.items.length, 'items');
    
    // Show first few items for each position that has results
    [comp0, comp1, comp2, comp3, comp4, comp10].forEach((comp, i) => {
      if (comp.items.length > 0) {
        // eslint-disable-next-line no-console
        console.debug(`Position ${i} first 3 items:`, comp.items.slice(0, 3).map((c: CompletionItem) => c.label));
      }
    });
  });
  
  it('should test what happens with malformed syntax that might confuse parsing', () => {
    // Test scenarios that might break the dot detection
    const scenarios = [
      'aa .',  // Space before dot
      'aa. ',  // Space after dot  
      'aa.\n', // Newline after dot
      'aa..', // Double dot
      'aa.;', // Semicolon after dot
    ];
    
    scenarios.forEach((suffix, index) => {
      const code = `NSAppointmentAgent aa = GetAppointmentAgent();
${suffix}`;
      
      // eslint-disable-next-line no-console
      console.debug(`=== MALFORMED SYNTAX TEST ${index + 1}: "${suffix}" ===`);
      
      // Try completion at the end
      const lines = code.split('\n');
      const lastLine = lines[lines.length - 1];
      const completions = getCompletions(code, lines.length - 1, lastLine.length, apiCacheAdapter);
      
      // eslint-disable-next-line no-console
      console.debug(`Completions for "${suffix}":`, completions.items.length);
      
      if (completions.items.length > 0) {
        // eslint-disable-next-line no-console
        console.debug('First 5 items:', completions.items.slice(0, 5).map((c: CompletionItem) => c.label));
        
        const hasCalculateDays = completions.items.some((c: CompletionItem) => c.label === 'CalculateDays');
        const hasKeywords = completions.items.some((c: CompletionItem) => 
          ['Bool', 'DateTime', 'String'].includes(c.label)
        );
        
        // eslint-disable-next-line no-console
        console.debug('Has CalculateDays:', hasCalculateDays, 'Has keywords:', hasKeywords);
      }
    });
  });
});