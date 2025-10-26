import { describe, test, expect, beforeAll } from '@jest/globals';
import { CompletionList, CompletionItem } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { findCompletions } from '../../../src/lsp/handlers/completion';
import { ApiReferenceCache } from '../../../src/utils/api-cache';
import { ApiCacheAdapter } from '../../../src/lsp/adapters/api-cache-adapter';
import * as path from 'path';

function getCompletions(code: string, line: number, character: number, apiCacheAdapter: ApiCacheAdapter): CompletionList {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  return findCompletions(document, position, undefined, apiCacheAdapter);
}

describe('Array Element Access Completion Fix', () => {
  let apiCacheAdapter: ApiCacheAdapter;

  beforeAll(() => {
    const apiCache = new ApiReferenceCache();
    
    // Load the API reference YAML file
    const yamlPath = path.resolve(process.cwd(), 'assets/api-reference.yaml');
    const success = apiCache.load(yamlPath);
    
    if (!success) {
      throw new Error(`Failed to load API reference from ${yamlPath}: ${apiCache.loadError?.message}`);
    }
    
    apiCacheAdapter = new ApiCacheAdapter(apiCache);
  });

  test('should suggest String methods for array element access (strings[0].)', () => {
    const code = `void test() {
  String[] strings;
  strings[0].
}`;

    const completions = getCompletions(code, 2, 13, apiCacheAdapter);
    
    // Should suggest String methods for strings[0]
    const completionLabels = completions.items.map((item: CompletionItem) => item.label);
    expect(completionLabels).toContain('getLength');
    expect(completionLabels).toContain('toUpper');
    expect(completionLabels).toContain('append');
    
    // Should NOT suggest Array methods for the element
    expect(completionLabels).not.toContain('pushBack');
  });

  test('should suggest Array methods for array variable (strings.)', () => {
    const code = `void test() {
  String[] strings;
  strings.
}`;

    const completions = getCompletions(code, 2, 10, apiCacheAdapter);
    
    // Should suggest Array methods for strings variable
    const completionLabels = completions.items.map((item: CompletionItem) => item.label);
    expect(completionLabels).toContain('pushBack');
    expect(completionLabels).toContain('length');
    expect(completionLabels).toContain('clear');
    
    // Should NOT suggest String methods for the array
    expect(completionLabels).not.toContain('getLength');
  });

  test('should handle multi-dimensional array element access', () => {
    const code = `void test() {
  String[][] matrix;
  matrix[0][1].
}`;

    const completions = getCompletions(code, 2, 15, apiCacheAdapter);
    
    // Should suggest String methods for matrix[0][1] (which is String)
    const completionLabels = completions.items.map((item: CompletionItem) => item.label);
    expect(completionLabels).toContain('getLength');
    expect(completionLabels).toContain('toUpper');
    
    // Should NOT suggest Array methods
    expect(completionLabels).not.toContain('pushBack');
  });

  test('should handle nested array access correctly', () => {
    const code = `void test() {
  String[][] matrix;
  matrix[0].
}`;

    const completions = getCompletions(code, 2, 12, apiCacheAdapter);
    
    // matrix[0] is String[], so should suggest Array methods
    const completionLabels = completions.items.map((item: CompletionItem) => item.label);
    expect(completionLabels).toContain('pushBack');
    expect(completionLabels).toContain('length');
    
    // Should NOT suggest String methods
    expect(completionLabels).not.toContain('getLength');
  });
});