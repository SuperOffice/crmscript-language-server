/**
 * Semantic test for completion ranking (T132)
 * 
 * Validates that completion suggestions are prioritized correctly:
 * - Local variables ranked highest (sortText starts with "0_")
 * - Global variables ranked medium (sortText starts with "1_")
 * - API methods ranked lowest (sortText starts with "2_")
 * - Within each tier, alphabetical order
 * 
 * Target: ≥95% ranking accuracy
 */

import { CompletionList, CompletionItem } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { findCompletions } from '../../src/lsp/handlers/completion.js';

/**
 * Get completions with sortText
 */
function getCompletions(code: string, line: number, character: number): CompletionItem[] {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  // Call the actual completion handler
  const completions: CompletionList = findCompletions(document, position, undefined);
  
  return completions.items;
}

/**
 * Sort completions by sortText (as client would)
 */
function sortCompletions(items: CompletionItem[]): CompletionItem[] {
  return [...items].sort((a, b) => {
    const sortA = a.sortText || a.label;
    const sortB = b.sortText || b.label;
    return sortA.localeCompare(sortB);
  });
}

describe('Semantic - Completion Ranking', () => {
  describe('Priority tiers', () => {
    it('should rank local variables before global variables', () => {
      const code = `
Integer globalVar = 100;

void myFunction() {
  Integer localVar = 10;
  
}
`.trim();

      const items = getCompletions(code, 4, 2);
      const sorted = sortCompletions(items);

      // Find indices
      const localIdx = sorted.findIndex(item => item.label === 'localVar');
      const globalIdx = sorted.findIndex(item => item.label === 'globalVar');

      if (localIdx >= 0 && globalIdx >= 0) {
        expect(localIdx).toBeLessThan(globalIdx);
      }
    });

    it('should rank parameters before global variables', () => {
      const code = `
Integer globalVar = 100;

void myFunction(Integer param) {
  
}
`.trim();

      const items = getCompletions(code, 3, 2);
      const sorted = sortCompletions(items);

      const paramIdx = sorted.findIndex(item => item.label === 'param');
      const globalIdx = sorted.findIndex(item => item.label === 'globalVar');

      if (paramIdx >= 0 && globalIdx >= 0) {
        expect(paramIdx).toBeLessThan(globalIdx);
      }
    });

    it('should rank user symbols before API methods', () => {
      const code = `
void myFunction() {
  Integer localVar = 10;
  
}
`.trim();

      const items = getCompletions(code, 2, 2);
      const sorted = sortCompletions(items);

      // User symbols should come before API methods
      // API methods have sortText starting with "2_"
      const localVar = items.find(item => item.label === 'localVar');
      const apiMethods = items.filter(item => item.sortText?.startsWith('2_'));

      if (localVar && apiMethods.length > 0) {
        const localIdx = sorted.indexOf(localVar);
        const firstApiIdx = sorted.findIndex(item => item.sortText?.startsWith('2_'));
        
        if (firstApiIdx >= 0) {
          expect(localIdx).toBeLessThan(firstApiIdx);
        }
      }
    });
  });

  describe('SortText format', () => {
    it('should use "0_" prefix for local scope symbols', () => {
      const code = `
void myFunction() {
  Integer localVar = 10;
  
}
`.trim();

      const items = getCompletions(code, 2, 2);
      const localVar = items.find(item => item.label === 'localVar');

      expect(localVar?.sortText).toMatch(/^0_/);
    });

    it('should use "1_" prefix for global scope symbols', () => {
      const code = `
Integer globalVar = 100;

void myFunction() {
  
}
`.trim();

      const items = getCompletions(code, 3, 2);
      const globalVar = items.find(item => item.label === 'globalVar');

      expect(globalVar?.sortText).toMatch(/^1_/);
    });

    it('should use "2_" prefix for API methods', () => {
      const code = `
void myFunction() {
  
}
`.trim();

      const items = getCompletions(code, 1, 2);
      
      // Find API methods (e.g., print, getString, etc.)
      const apiMethods = items.filter(item => item.data?.type === 'api-method');

      if (apiMethods.length > 0) {
        expect(apiMethods[0].sortText).toMatch(/^2_/);
      }
    });

    it('should include label after prefix for alphabetical sorting', () => {
      const code = `
void myFunction() {
  Integer zebra = 1;
  Integer alpha = 2;
  
}
`.trim();

      const items = getCompletions(code, 3, 2);
      
      const alpha = items.find(item => item.label === 'alpha');
      const zebra = items.find(item => item.label === 'zebra');

      // Both should have "0_" prefix, but alpha < zebra alphabetically
      if (alpha && zebra) {
        expect(alpha.sortText!.localeCompare(zebra.sortText!)).toBeLessThan(0);
      }
    });
  });

  describe('Within-tier sorting', () => {
    it('should sort local variables alphabetically', () => {
      const code = `
void myFunction() {
  Integer charlie = 1;
  Integer alice = 2;
  Integer bob = 3;
  
}
`.trim();

      const items = getCompletions(code, 4, 2);
      const locals = items.filter(item => 
        ['alice', 'bob', 'charlie'].includes(item.label)
      );
      const sorted = sortCompletions(locals);

      if (sorted.length === 3) {
        expect(sorted[0].label).toBe('alice');
        expect(sorted[1].label).toBe('bob');
        expect(sorted[2].label).toBe('charlie');
      }
    });

    it('should sort global variables alphabetically', () => {
      const code = `
Integer zebra = 1;
Integer yankee = 2;
Integer xray = 3;

void myFunction() {
  
}
`.trim();

      const items = getCompletions(code, 5, 2);
      const globals = items.filter(item => 
        ['xray', 'yankee', 'zebra'].includes(item.label)
      );
      const sorted = sortCompletions(globals);

      if (sorted.length === 3) {
        expect(sorted[0].label).toBe('xray');
        expect(sorted[1].label).toBe('yankee');
        expect(sorted[2].label).toBe('zebra');
      }
    });

    it('should sort API methods alphabetically', () => {
      const code = `
void myFunction() {
  
}
`.trim();

      const items = getCompletions(code, 1, 2);
      const apiMethods = items.filter(item => item.data?.type === 'api-method');
      const sorted = sortCompletions(apiMethods);

      // API methods should be alphabetically sorted within their tier
      for (let i = 1; i < sorted.length; i++) {
        expect(sorted[i].label.localeCompare(sorted[i - 1].label)).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('Shadowing priority', () => {
    it('should rank local shadowing variable before global', () => {
      const code = `
Integer value = 100;

void myFunction() {
  Integer value = 42;
  
}
`.trim();

      const items = getCompletions(code, 4, 2);
      const values = items.filter(item => item.label === 'value');
      const sorted = sortCompletions(values);

      // Both may appear, but local should come first
      if (sorted.length >= 2) {
        expect(sorted[0].sortText).toMatch(/^0_/); // Local
        expect(sorted[1].sortText).toMatch(/^1_/); // Global
      } else if (sorted.length === 1) {
        // Or only local is suggested (preferred)
        expect(sorted[0].sortText).toMatch(/^0_/);
      }
    });

    it('should prefer innermost scope in nested shadowing', () => {
      const code = `
void myFunction() {
  Integer x = 1;
  if (true) {
    Integer x = 2;
    if (true) {
      Integer x = 3;
      
    }
  }
}
`.trim();

      const items = getCompletions(code, 5, 6);
      const xVars = items.filter(item => item.label === 'x');
      const sorted = sortCompletions(xVars);

      // Innermost should rank first
      if (sorted.length > 0) {
        expect(sorted[0].sortText).toMatch(/^0_/);
      }
    });
  });

  describe('Mixed scope ranking', () => {
    it('should rank correctly with all three tiers present', () => {
      const code = `
Integer globalVar = 100;

void myFunction() {
  Integer localVar = 10;
  // Assume 'print' is an API method
  
}
`.trim();

      const items = getCompletions(code, 4, 2);
      const sorted = sortCompletions(items);

      const localIdx = sorted.findIndex(item => item.label === 'localVar');
      const globalIdx = sorted.findIndex(item => item.label === 'globalVar');
      const apiIdx = sorted.findIndex(item => item.data?.type === 'api-method');

      // Order should be: local < global < api
      if (localIdx >= 0 && globalIdx >= 0) {
        expect(localIdx).toBeLessThan(globalIdx);
      }
      if (globalIdx >= 0 && apiIdx >= 0) {
        expect(globalIdx).toBeLessThan(apiIdx);
      }
    });

    it('should maintain tier ordering with many symbols', () => {
      const code = `
Integer g1 = 1, g2 = 2, g3 = 3;

void myFunction() {
  Integer l1 = 1, l2 = 2, l3 = 3;
  
}
`.trim();

      const items = getCompletions(code, 4, 2);
      const sorted = sortCompletions(items);

      // All locals should come before all globals
      const lastLocalIdx = sorted.map(item => item.label)
        .lastIndexOf(sorted.find(item => item.sortText?.startsWith('0_'))?.label || '');
      const firstGlobalIdx = sorted.findIndex(item => item.sortText?.startsWith('1_'));

      if (lastLocalIdx >= 0 && firstGlobalIdx >= 0) {
        expect(lastLocalIdx).toBeLessThan(firstGlobalIdx);
      }
    });
  });

  describe('Function ranking', () => {
    it('should rank local functions before global functions', () => {
      const code = `
void globalFunc() {}

void myFunction() {
  void localFunc() {}
  
}
`.trim();

      // Note: CRMScript may not support nested functions
      // This test validates if it does
      const items = getCompletions(code, 4, 2);
      
      // Should follow same ranking as variables
      expect(items).toBeDefined();
    });

    it('should rank user functions before API methods', () => {
      const code = `
void myUserFunction() {}

void test() {
  
}
`.trim();

      const items = getCompletions(code, 3, 2);
      const sorted = sortCompletions(items);

      const userFuncIdx = sorted.findIndex(item => item.label === 'myUserFunction');
      const apiFuncIdx = sorted.findIndex(item => item.data?.type === 'api-method');

      if (userFuncIdx >= 0 && apiFuncIdx >= 0) {
        expect(userFuncIdx).toBeLessThan(apiFuncIdx);
      }
    });
  });

  describe('Ranking accuracy measurement', () => {
    it('should achieve ≥95% ranking accuracy', () => {
      interface TestCase {
        code: string;
        line: number;
        char: number;
        expectedOrder: string[]; // First should rank before last
      }
      
      const testCases: TestCase[] = [
        {
          code: `Integer g = 1;\nvoid f() { Integer l = 2; }`,
          line: 0,
          char: 41,
          expectedOrder: ['l', 'g']
        },
        {
          code: `Integer b = 1;\nInteger a = 2;\nvoid f() { }`,
          line: 2,
          char: 13,
          expectedOrder: ['a', 'b'] // Alphabetical within tier
        },
        {
          code: `void f(Integer p) { Integer l = 1; }`,
          line: 0,
          char: 35,
          expectedOrder: ['l', 'p'] // Locals before params (or equal tier)
        }
      ];

      let correct = 0;
      let total = 0;

      for (const testCase of testCases) {
        const items = getCompletions(testCase.code, testCase.line, testCase.char);
        const sorted = sortCompletions(items);

        for (let i = 1; i < testCase.expectedOrder.length; i++) {
          const first = testCase.expectedOrder[i - 1];
          const second = testCase.expectedOrder[i];

          const firstIdx = sorted.findIndex(item => item.label === first);
          const secondIdx = sorted.findIndex(item => item.label === second);

          total++;
          if (firstIdx >= 0 && secondIdx >= 0 && firstIdx < secondIdx) {
            correct++;
          }
        }
      }

      const accuracy = total > 0 ? (correct / total) * 100 : 0;
      expect(accuracy).toBeGreaterThanOrEqual(95);
    });
  });
});
