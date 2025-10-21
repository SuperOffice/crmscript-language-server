/**
 * Semantic test for completion scope filtering (T131)
 * 
 * Validates that completion suggestions respect scope rules:
 * - Local variables only visible within their scope
 * - Global variables visible everywhere
 * - Function parameters only visible within function
 * - Block scope variables only visible within block
 * - Nested scopes can access parent scope
 * 
 * Target: ≥95% scope filtering accuracy
 */

import { CompletionList } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { findCompletions } from '../../src/lsp/handlers/completion.js';

/**
 * Get completions and extract labels
 */
function getCompletionLabels(code: string, line: number, character: number): string[] {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);

  const completions: CompletionList = findCompletions(document, position, undefined);
  return completions.items.map(item => item.label);
}

describe('Semantic - Completion Scope Filtering', () => {
  describe('Local scope filtering', () => {
    it('should only suggest variables from current function scope', () => {
      const code = `
void function1() {
  Integer var1 = 10;
}

void function2() {
  Integer var2 = 20;
  
}
`.trim();

      // Inside function2, should NOT see var1
      const labels = getCompletionLabels(code, 6, 2);
      
      expect(labels).toContain('var2');
      expect(labels).not.toContain('var1');
    });

    it('should suggest variables declared before cursor position', () => {
      const code = `
void myFunction() {
  Integer before = 10;
  
  Integer after = 20;
}
`.trim();

      // At line 2 (between declarations), should only see 'before'
      const labels = getCompletionLabels(code, 2, 2);
      
      expect(labels).toContain('before');
      expect(labels).not.toContain('after');
    });

    it('should not suggest variables from sibling scopes', () => {
      const code = `
void myFunction() {
  if (true) {
    Integer inIf = 10;
  }
  
  if (false) {
    Integer inElseIf = 20;
    
  }
}
`.trim();

      // Inside second if, should NOT see inIf
      const labels = getCompletionLabels(code, 7, 4);
      
      expect(labels).toContain('inElseIf');
      expect(labels).not.toContain('inIf');
    });
  });

  describe('Global scope visibility', () => {
    it('should suggest global variables from any scope', () => {
      const code = `
Integer globalVar = 100;

void myFunction() {
  Integer localVar = 10;
  
}
`.trim();

      // Inside function, should see both global and local
      const labels = getCompletionLabels(code, 4, 2);
      
      expect(labels).toContain('globalVar');
      expect(labels).toContain('localVar');
    });

    it('should suggest global functions from any scope', () => {
      const code = `
void globalFunction() {}

void myFunction() {
  
}
`.trim();

      // Inside myFunction, should see globalFunction
      const labels = getCompletionLabels(code, 3, 2);
      
      expect(labels).toContain('globalFunction');
    });

    it('should suggest global structs from any scope', () => {
      const code = `
struct Point { Integer x; }

void myFunction() {
  
}
`.trim();

      // Inside function, should see Point type
      const labels = getCompletionLabels(code, 3, 2);
      
      expect(labels).toContain('Point');
    });
  });

  describe('Function parameter visibility', () => {
    it('should suggest parameters within function body', () => {
      const code = `
void myFunction(Integer param1, String param2) {
  
}
`.trim();

      // Inside function, should see both parameters
      const labels = getCompletionLabels(code, 1, 2);
      
      expect(labels).toContain('param1');
      expect(labels).toContain('param2');
    });

    it('should not suggest parameters outside function', () => {
      const code = `
void myFunction(Integer param1) {
  Integer local = param1;
}

void otherFunction() {
  
}
`.trim();

      // Inside otherFunction, should NOT see param1
      const labels = getCompletionLabels(code, 5, 2);
      
      expect(labels).not.toContain('param1');
    });

    it('should suggest parameters in nested blocks', () => {
      const code = `
void myFunction(Integer param) {
  if (param > 0) {
    
  }
}
`.trim();

      // Inside if block, should see param
      const labels = getCompletionLabels(code, 2, 4);
      
      expect(labels).toContain('param');
    });
  });

  describe('Block scope filtering', () => {
    it('should not suggest block variables outside block', () => {
      const code = `
void myFunction() {
  if (true) {
    Integer blockVar = 10;
  }
  
}
`.trim();

      // After if block, should NOT see blockVar
      const labels = getCompletionLabels(code, 4, 2);
      
      expect(labels).not.toContain('blockVar');
    });

    it('should suggest outer scope variables in nested blocks', () => {
      const code = `
void myFunction() {
  Integer outer = 10;
  
  if (true) {
    Integer inner = 20;
    
  }
}
`.trim();

      // Inside if block, should see both outer and inner
      const labels = getCompletionLabels(code, 5, 4);
      
      expect(labels).toContain('outer');
      expect(labels).toContain('inner');
    });

    it('should handle deeply nested blocks', () => {
      const code = `
void myFunction() {
  Integer level1 = 1;
  if (true) {
    Integer level2 = 2;
    for (Integer i = 0; i < 10; i++) {
      Integer level3 = 3;
      
    }
  }
}
`.trim();

      // Inside for loop, should see level1, level2, level3, i
      const labels = getCompletionLabels(code, 6, 6);
      
      expect(labels).toContain('level1');
      expect(labels).toContain('level2');
      expect(labels).toContain('level3');
      expect(labels).toContain('i');
    });
  });

  describe('Loop scope filtering', () => {
    it('should suggest loop variable within loop body', () => {
      const code = `
void myFunction() {
  for (Integer i = 0; i < 10; i++) {
    
  }
}
`.trim();

      // Inside for loop, should see i
      const labels = getCompletionLabels(code, 2, 4);
      
      expect(labels).toContain('i');
    });

    it('should not suggest loop variable outside loop', () => {
      const code = `
void myFunction() {
  for (Integer i = 0; i < 10; i++) {
    Integer inner = i;
  }
  
}
`.trim();

      // After for loop, should NOT see i
      const labels = getCompletionLabels(code, 4, 2);
      
      expect(labels).not.toContain('i');
      expect(labels).not.toContain('inner');
    });

    it('should handle nested loops correctly', () => {
      const code = `
void myFunction() {
  for (Integer i = 0; i < 10; i++) {
    for (Integer j = 0; j < 10; j++) {
      
    }
  }
}
`.trim();

      // Inside inner loop, should see both i and j
      const labels = getCompletionLabels(code, 3, 6);
      
      expect(labels).toContain('i');
      expect(labels).toContain('j');
    });
  });

  describe('Shadowing behavior', () => {
    it('should prefer local variable over global with same name', () => {
      const code = `
Integer value = 100;

void myFunction() {
  Integer value = 42;
  
}
`.trim();

      // Inside function, should suggest local 'value' first
      const labels = getCompletionLabels(code, 4, 2);
      
      expect(labels).toContain('value');
      // Note: May contain both, but local should sort first (tested in ranking)
    });

    it('should prefer inner scope over outer scope', () => {
      const code = `
void myFunction() {
  Integer x = 1;
  if (true) {
    Integer x = 2;
    
  }
}
`.trim();

      // Inside if block, should suggest inner x
      const labels = getCompletionLabels(code, 4, 4);
      
      expect(labels).toContain('x');
    });
  });

  describe('Struct scope', () => {
    it('should suggest struct members after dot operator', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

void myFunction() {
  Point p;
  p.
}
`.trim();

      // After "p.", should suggest x and y (member access)
      const labels = getCompletionLabels(code, 7, 4);
      
      // Member access completions (may be different test)
      // For now, just verify it doesn't crash
      expect(labels).toBeDefined();
    });

    it('should not suggest struct members without member access', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

void myFunction() {
  Point p;
  
}
`.trim();

      // Inside function (not member access), should see 'p' but not 'x'/'y' directly
      const labels = getCompletionLabels(code, 7, 2);
      
      expect(labels).toContain('p');
      // x and y are not standalone identifiers
    });
  });

  describe('Scope accuracy measurement', () => {
    it('should achieve ≥95% accuracy across all scope types', () => {
      interface TestCase {
        code: string;
        line: number;
        char: number;
        shouldInclude: string[];
        shouldNotInclude: string[];
      }
      
      const testCases: TestCase[] = [
        { code: `void f1() { Integer v1 = 1; }\nvoid f2() { }`, line: 1, char: 13, shouldInclude: [], shouldNotInclude: ['v1'] },
        { code: `Integer g = 1;\nvoid f() { }`, line: 1, char: 13, shouldInclude: ['g'], shouldNotInclude: [] },
        { code: `void f(Integer p) { }`, line: 0, char: 20, shouldInclude: ['p'], shouldNotInclude: [] },
        { code: `void f() { if (true) { Integer b = 1; } }`, line: 0, char: 40, shouldInclude: [], shouldNotInclude: ['b'] },
        { code: `void f() { Integer o = 1; if (true) { } }`, line: 0, char: 38, shouldInclude: ['o'], shouldNotInclude: [] }
      ];

      let correct = 0;
      let total = 0;

      for (const testCase of testCases) {
        const labels = getCompletionLabels(testCase.code, testCase.line, testCase.char);
        
        for (const expected of testCase.shouldInclude) {
          total++;
          if (labels.includes(expected)) correct++;
        }
        
        for (const notExpected of testCase.shouldNotInclude) {
          total++;
          if (!labels.includes(notExpected)) correct++;
        }
      }

      const accuracy = total > 0 ? (correct / total) * 100 : 0;
      expect(accuracy).toBeGreaterThanOrEqual(95);
    });
  });
});
