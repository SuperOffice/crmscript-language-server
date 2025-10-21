/**
 * Integration test for completionItem/resolve (T129)
 * 
 * Tests lazy-loading of completion item details:
 * - Documentation (JSDoc comments, descriptions)
 * - Additional signature information
 * - Extended type information
 * 
 * Note: completionItem/resolve is called when user selects a completion item
 * to populate expensive-to-compute fields that weren't included in initial list
 */

import { CompletionItem, CompletionItemKind, MarkupKind } from 'vscode-languageserver';
import { resolveCompletionItem as resolveItem } from '../../../src/lsp/handlers/completion-resolve.js';

/**
 * Resolve completion item to populate full details
 * 
 * @param item - Partial completion item from textDocument/completion
 * @returns Resolved completion item with documentation and additional details
 */
function resolveCompletionItem(item: CompletionItem): CompletionItem {
  // Call the actual handler (without document or API cache for now)
  return resolveItem(item, undefined, undefined);
}

describe('LSP Integration - completionItem/resolve', () => {
  describe('Variable resolution', () => {
    it('should populate documentation for variables', () => {
      // Simulate a completion item from textDocument/completion
      const item: CompletionItem = {
        label: 'myVariable',
        kind: CompletionItemKind.Variable,
        detail: 'Integer',
        data: { type: 'variable', symbolId: 'myVariable', scopeId: 0 }
      };

      const resolved = resolveCompletionItem(item);

      // Should add documentation
      expect(resolved.documentation).toBeDefined();
      expect(typeof resolved.documentation === 'string' || 
             (typeof resolved.documentation === 'object' && 'value' in resolved.documentation)).toBe(true);
    });

    it('should preserve original item properties', () => {
      const item: CompletionItem = {
        label: 'count',
        kind: CompletionItemKind.Variable,
        detail: 'Integer',
        insertText: 'count',
        sortText: '0_count',
        data: { type: 'variable', symbolId: 'count' }
      };

      const resolved = resolveCompletionItem(item);

      // Original properties should remain unchanged
      expect(resolved.label).toBe('count');
      expect(resolved.kind).toBe(CompletionItemKind.Variable);
      expect(resolved.detail).toBe('Integer');
      expect(resolved.insertText).toBe('count');
      expect(resolved.sortText).toBe('0_count');
    });

    it('should include variable scope in documentation', () => {
      const item: CompletionItem = {
        label: 'localVar',
        kind: CompletionItemKind.Variable,
        detail: 'String',
        data: { type: 'variable', symbolId: 'localVar', scopeType: 'function', scopeName: 'myFunction' }
      };

      const resolved = resolveCompletionItem(item);

      // Documentation should mention scope
      const docText = typeof resolved.documentation === 'string' 
        ? resolved.documentation 
        : resolved.documentation?.value || '';
      
      expect(docText.includes('function') || docText.includes('local')).toBe(true);
    });
  });

  describe('Function resolution', () => {
    it('should populate function signature documentation', () => {
      const item: CompletionItem = {
        label: 'calculate',
        kind: CompletionItemKind.Function,
        detail: 'Integer calculate(Integer x, Integer y)',
        data: { type: 'function', symbolId: 'calculate' }
      };

      const resolved = resolveCompletionItem(item);

      expect(resolved.documentation).toBeDefined();
      
      const docText = typeof resolved.documentation === 'string' 
        ? resolved.documentation 
        : resolved.documentation?.value || '';
      
      // Should include function information
      expect(docText.length).toBeGreaterThan(0);
    });

    it('should include parameter descriptions if available', () => {
      const item: CompletionItem = {
        label: 'processData',
        kind: CompletionItemKind.Function,
        detail: 'void processData(String data)',
        data: { 
          type: 'function', 
          symbolId: 'processData',
          hasDocumentation: true 
        }
      };

      const resolved = resolveCompletionItem(item);

      // If function has JSDoc, documentation should be populated
      if (item.data?.hasDocumentation) {
        expect(resolved.documentation).toBeDefined();
      }
    });

    it('should format documentation as Markdown', () => {
      const item: CompletionItem = {
        label: 'helper',
        kind: CompletionItemKind.Function,
        detail: 'void helper()',
        data: { type: 'function', symbolId: 'helper' }
      };

      const resolved = resolveCompletionItem(item);

      // If documentation is MarkupContent, should be markdown
      if (resolved.documentation && typeof resolved.documentation === 'object') {
        expect(resolved.documentation.kind).toBe(MarkupKind.Markdown);
      }
    });
  });

  describe('Struct resolution', () => {
    it('should populate struct member information', () => {
      const item: CompletionItem = {
        label: 'Point',
        kind: CompletionItemKind.Struct,
        detail: 'struct Point',
        data: { type: 'struct', symbolId: 'Point' }
      };

      const resolved = resolveCompletionItem(item);

      expect(resolved.documentation).toBeDefined();
      
      const docText = typeof resolved.documentation === 'string' 
        ? resolved.documentation 
        : resolved.documentation?.value || '';
      
      // Should describe struct (may include member info)
      expect(docText.length).toBeGreaterThan(0);
    });

    it('should list struct members if available', () => {
      const item: CompletionItem = {
        label: 'Vector',
        kind: CompletionItemKind.Struct,
        detail: 'struct Vector',
        data: { 
          type: 'struct', 
          symbolId: 'Vector',
          members: ['x: Integer', 'y: Integer', 'z: Integer']
        }
      };

      const resolved = resolveCompletionItem(item);

      // Should mention members
      if (item.data?.members) {
        const docText = typeof resolved.documentation === 'string' 
          ? resolved.documentation 
          : resolved.documentation?.value || '';
        
        expect(docText.includes('x') || docText.includes('member')).toBe(true);
      }
    });
  });

  describe('Keyword resolution', () => {
    it('should provide keyword usage documentation', () => {
      const item: CompletionItem = {
        label: 'for',
        kind: CompletionItemKind.Keyword,
        detail: 'for loop statement',
        data: { type: 'keyword' }
      };

      const resolved = resolveCompletionItem(item);

      // Keywords should have usage documentation
      expect(resolved.documentation).toBeDefined();
      
      const docText = typeof resolved.documentation === 'string' 
        ? resolved.documentation 
        : resolved.documentation?.value || '';
      
      expect(docText.includes('for') || docText.includes('loop')).toBe(true);
    });

    it('should include syntax examples for control flow keywords', () => {
      const item: CompletionItem = {
        label: 'if',
        kind: CompletionItemKind.Keyword,
        detail: 'if statement',
        data: { type: 'keyword' }
      };

      const resolved = resolveCompletionItem(item);

      const docText = typeof resolved.documentation === 'string' 
        ? resolved.documentation 
        : resolved.documentation?.value || '';
      
      // Should include example or syntax
      expect(docText.length).toBeGreaterThan(10);
    });
  });

  describe('API method resolution', () => {
    it('should populate API method documentation from YAML', () => {
      const item: CompletionItem = {
        label: 'print',
        kind: CompletionItemKind.Function,
        detail: 'void print(String message)',
        data: { 
          type: 'api-method', 
          methodId: 'print',
          yamlPath: 'api/print.yml'
        }
      };

      const resolved = resolveCompletionItem(item);

      // API methods should have rich documentation from YAML
      expect(resolved.documentation).toBeDefined();
    });

    it('should include parameter descriptions from YAML', () => {
      const item: CompletionItem = {
        label: 'getString',
        kind: CompletionItemKind.Function,
        detail: 'String getString(Integer id)',
        data: { 
          type: 'api-method', 
          methodId: 'getString',
          parameters: [
            { name: 'id', type: 'Integer', description: 'The ID to retrieve' }
          ]
        }
      };

      const resolved = resolveCompletionItem(item);

      const docText = typeof resolved.documentation === 'string' 
        ? resolved.documentation 
        : resolved.documentation?.value || '';
      
      // Should include parameter description from YAML
      if (item.data?.parameters) {
        expect(docText.includes('id') || docText.includes('parameter')).toBe(true);
      }
    });

    it('should include return value description from YAML', () => {
      const item: CompletionItem = {
        label: 'calculate',
        kind: CompletionItemKind.Function,
        detail: 'Integer calculate(Integer x)',
        data: { 
          type: 'api-method', 
          methodId: 'calculate',
          returnDescription: 'The calculated result'
        }
      };

      const resolved = resolveCompletionItem(item);

      const docText = typeof resolved.documentation === 'string' 
        ? resolved.documentation 
        : resolved.documentation?.value || '';
      
      // Should include return description
      if (item.data?.returnDescription) {
        expect(docText.includes('return') || docText.includes('result')).toBe(true);
      }
    });
  });

  describe('Error handling', () => {
    it('should handle items without data field', () => {
      const item: CompletionItem = {
        label: 'unknown',
        kind: CompletionItemKind.Variable
      };

      // Should not throw
      const resolved = resolveCompletionItem(item);
      
      expect(resolved).toBeDefined();
      expect(resolved.label).toBe('unknown');
    });

    it('should handle missing symbol in symbol table', () => {
      const item: CompletionItem = {
        label: 'nonExistent',
        kind: CompletionItemKind.Variable,
        data: { type: 'variable', symbolId: 'nonExistent_missing' }
      };

      // Should not throw, may return empty documentation
      const resolved = resolveCompletionItem(item);
      
      expect(resolved).toBeDefined();
    });

    it('should handle invalid data format', () => {
      const item: CompletionItem = {
        label: 'test',
        kind: CompletionItemKind.Variable,
        data: 'invalid-string-data'
      };

      // Should not throw
      const resolved = resolveCompletionItem(item);
      
      expect(resolved).toBeDefined();
    });

    it('should handle null/undefined item gracefully', () => {
      // Edge case: somehow got null item
      const item: CompletionItem = {
        label: '',
        kind: CompletionItemKind.Text
      };

      const resolved = resolveCompletionItem(item);
      
      expect(resolved).toBeDefined();
    });
  });

  describe('Performance', () => {
    it('should resolve quickly (<50ms)', () => {
      const item: CompletionItem = {
        label: 'quickResolve',
        kind: CompletionItemKind.Variable,
        detail: 'Integer',
        data: { type: 'variable', symbolId: 'quickResolve' }
      };

      const start = Date.now();
      resolveCompletionItem(item);
      const duration = Date.now() - start;

      // Resolution should be very fast (single item lookup)
      expect(duration).toBeLessThan(50);
    });

    it('should cache documentation if possible', () => {
      const item: CompletionItem = {
        label: 'cached',
        kind: CompletionItemKind.Function,
        detail: 'void cached()',
        data: { type: 'function', symbolId: 'cached' }
      };

      // First resolve
      const resolved1 = resolveCompletionItem(item);
      
      // Second resolve (should use cache if implemented)
      const start = Date.now();
      const resolved2 = resolveCompletionItem(item);
      const duration = Date.now() - start;

      // Second resolve should be very fast
      expect(duration).toBeLessThan(10);
      expect(resolved1.label).toBe(resolved2.label);
    });
  });

  describe('Markdown formatting', () => {
    it('should use code blocks for signatures', () => {
      const item: CompletionItem = {
        label: 'formatTest',
        kind: CompletionItemKind.Function,
        detail: 'void formatTest(String arg)',
        data: { type: 'function', symbolId: 'formatTest' }
      };

      const resolved = resolveCompletionItem(item);

      if (resolved.documentation && typeof resolved.documentation === 'object') {
        expect(resolved.documentation.kind).toBe(MarkupKind.Markdown);
        
        // Should use code fences for signatures
        const value = resolved.documentation.value;
        expect(value.includes('```') || value.includes('`')).toBe(true);
      }
    });

    it('should use bullet points for parameters', () => {
      const item: CompletionItem = {
        label: 'multiParam',
        kind: CompletionItemKind.Function,
        detail: 'void multiParam(Integer a, String b)',
        data: { 
          type: 'function', 
          symbolId: 'multiParam',
          parameters: ['a: Integer', 'b: String']
        }
      };

      const resolved = resolveCompletionItem(item);

      if (resolved.documentation && typeof resolved.documentation === 'object') {
        const value = resolved.documentation.value;
        
        // Should use markdown list formatting
        expect(value.includes('-') || value.includes('*') || value.includes('param')).toBe(true);
      }
    });
  });
});
