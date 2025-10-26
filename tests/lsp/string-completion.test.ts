import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position, CompletionList } from 'vscode-languageserver';
import { findCompletions } from '../../src/lsp/handlers/completion.js';
import { ApiReferenceCache } from '../../src/utils/api-cache.js';
import { ApiCacheAdapter } from '../../src/lsp/adapters/api-cache-adapter.js';
import * as path from 'path';

/**
 * Get completion suggestions at position without API cache
 */
function getCompletionsBasic(code: string, line: number, character: number): CompletionList {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  return findCompletions(document, position, undefined, undefined);
}

/**
 * Get completion suggestions at position with API cache
 */
function getCompletionsWithApi(code: string, line: number, character: number, apiCacheAdapter: ApiCacheAdapter): CompletionList {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  return findCompletions(document, position, undefined, apiCacheAdapter);
}

describe('String Method Completion with API Cache', () => {
  let apiCache: ApiReferenceCache;
  let apiCacheAdapter: ApiCacheAdapter;

  beforeAll(() => {
    apiCache = new ApiReferenceCache();
    
    // Load the API reference YAML file
    const yamlPath = path.resolve(process.cwd(), 'assets/api-reference.yaml');
    const success = apiCache.load(yamlPath);
    
    if (!success) {
      throw new Error(`Failed to load API reference from ${yamlPath}: ${apiCache.loadError?.message}`);
    }
    
    apiCacheAdapter = new ApiCacheAdapter(apiCache);
  });

  it('should detect member access context', () => {
    const code = `void test() {
  String s = "hello";
  s.
}`;
    
    // Test basic completion without API to verify basic member access detection
    const basicCompletions = getCompletionsBasic(code, 2, 4); // After "s."
    
    // Basic member access should return 0 items because we don't have struct members defined
    // but it should not crash, which indicates member access was detected correctly
    expect(basicCompletions.items).toBeDefined();
    expect(Array.isArray(basicCompletions.items)).toBe(true);
    
    // Now test with API cache
    const completions = getCompletionsWithApi(code, 2, 4, apiCacheAdapter);
    
    // With API cache, we should get String methods
    if (completions.items.length === 0) {
      // Debug: Let's see what API cache has for String type
      const stringMembers = apiCacheAdapter.getTypeMembers('String');
      
      if (stringMembers.length === 0) {
        throw new Error('API cache has no String members - API not loaded correctly');
      } else {
        throw new Error(`API cache has ${stringMembers.length} String members but completion returned 0 items`);
      }
    }
    
    expect(completions.items.length).toBeGreaterThan(0);
    
    // Check for specific String methods
    const labels = completions.items.map(item => item.label);
    expect(labels).toContain('after');
    expect(labels).toContain('getLength');
    expect(labels).toContain('append');
    expect(labels).toContain('find');  // Changed from 'contains' to 'find'
    expect(labels).toContain('subString');  // Changed from 'substr' to 'subString'
  });

  it('should provide String method completions for string literals', () => {
    const code = `void test() {
  "hello".
}`;
    
    const completions = getCompletionsWithApi(code, 1, 9, apiCacheAdapter); // After "hello".
    
    expect(completions.items.length).toBeGreaterThan(0);
    
    // Check for specific String methods
    const labels = completions.items.map(item => item.label);
    expect(labels).toContain('after');
    expect(labels).toContain('getLength');
    expect(labels).toContain('append');
  });

  it('should not provide String method completions for non-String types', () => {
    const code = `void test() {
  Integer i = 5;
  i.
}`;
    
    const completions = getCompletionsWithApi(code, 2, 4, apiCacheAdapter); // After "i."
    
    // Should not have String methods for Integer type
    const labels = completions.items.map(item => item.label);
    expect(labels).not.toContain('after');
    expect(labels).not.toContain('getLength');
    expect(labels).not.toContain('append');
  });
});