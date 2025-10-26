/**
 * Test specifically for String[] array completion bug fix
 * 
 * Verifies that String[] arrays properly resolve to "String[]" type
 * and show Array methods like pushBack, popBack, length, etc.
 */

import * as path from 'path';
import { CompletionList, CompletionItem, CompletionItemKind } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { findCompletions } from '../../../src/lsp/handlers/completion.js';
import { ApiReferenceCache } from '../../../src/utils/api-cache.js';
import { ApiCacheAdapter } from '../../../src/lsp/adapters/api-cache-adapter.js';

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

describe('Array Type Completion Fix', () => {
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
  it('should suggest Array methods for String[] arrays', () => {
    const code = `
void test() {
  String[] strings;
  strings.
}
`.trim();

    // Trigger completion after "strings." (line 2, after dot)
    const completions = getCompletions(code, 2, 10, apiCacheAdapter);

    // Should suggest Array methods
    const pushBackItem = findCompletion(completions.items, 'pushBack');
    const lengthItem = findCompletion(completions.items, 'length');
    const clearItem = findCompletion(completions.items, 'clear');
    const popBackItem = findCompletion(completions.items, 'popBack');
    
    expect(pushBackItem).toBeDefined();
    expect(pushBackItem?.kind).toBe(CompletionItemKind.Method);
    
    expect(lengthItem).toBeDefined();
    expect(lengthItem?.kind).toBe(CompletionItemKind.Method);
    
    expect(clearItem).toBeDefined();
    expect(clearItem?.kind).toBe(CompletionItemKind.Method);
    
    expect(popBackItem).toBeDefined();
    expect(popBackItem?.kind).toBe(CompletionItemKind.Method);
  });

  it('should suggest Array methods for Integer[] arrays', () => {
    const code = `
void test() {
  Integer[] numbers;
  numbers.
}
`.trim();

    // Trigger completion after "numbers." (line 2, after dot)
    const completions = getCompletions(code, 2, 10, apiCacheAdapter);

    // Should suggest Array methods
    const pushBackItem = findCompletion(completions.items, 'pushBack');
    const lengthItem = findCompletion(completions.items, 'length');
    
    expect(pushBackItem).toBeDefined();
    expect(lengthItem).toBeDefined();
  });

  it('should suggest Array methods for multi-dimensional arrays', () => {
    const code = `
void test() {
  String[][] matrix;
  matrix.
}
`.trim();

    // Trigger completion after "matrix." (line 2, after dot)
    const completions = getCompletions(code, 2, 9, apiCacheAdapter);

    // Should suggest Array methods for the outer array
    const pushBackItem = findCompletion(completions.items, 'pushBack');
    const lengthItem = findCompletion(completions.items, 'length');
    
    expect(pushBackItem).toBeDefined();
    expect(lengthItem).toBeDefined();
  });

  it('should not suggest Array methods for non-array types', () => {
    const code = `
void test() {
  String str;
  str.
}
`.trim();

    // Trigger completion after "str." (line 2, after dot)
    const completions = getCompletions(code, 2, 6, apiCacheAdapter);

    // Should NOT suggest Array methods (since String is not an array)
    // But should suggest String methods
    const pushBackItem = findCompletion(completions.items, 'pushBack');
    const afterItem = findCompletion(completions.items, 'after'); // String method
    
    expect(pushBackItem).toBeUndefined();
    expect(afterItem).toBeDefined(); // String should have its own methods
  });
});