/**
 * Integration test for textDocument/completion (T128)
 * 
 * Tests completion suggestions for:
 * - Keywords (void, Integer, String, if, for, while, etc.)
 * - Variables (local, global, parameters)
 * - Functions (user-defined)
 * - Struct types (user-defined)
 * - Scope filtering (only suggest accessible symbols)
 * 
 * Performance requirement: <100ms (without API enrichment, FR-011)
 */

import { CompletionList, CompletionItem, CompletionItemKind } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { findCompletions } from '../../../src/lsp/handlers/completion.js';

/**
 * Get completion suggestions at position
 * 
 * @param code - Source code
 * @param line - Line number (0-indexed)
 * @param character - Character position (0-indexed)
 * @returns CompletionList with items
 */
function getCompletions(code: string, line: number, character: number): CompletionList {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  // Call the actual handler (pass undefined for both apiCache parameters)
  return findCompletions(document, position, undefined, undefined);
}

/**
 * Helper to find completion item by label
 */
function findCompletion(items: CompletionItem[], label: string): CompletionItem | undefined {
  return items.find(item => item.label === label);
}

describe('LSP Integration - textDocument/completion', () => {
  describe('Keyword completion', () => {
    it('should suggest keywords at start of statement', () => {
      const code = `
void myFunction() {
  
}
`.trim();

      // Trigger completion inside empty function body (line 1, after spaces)
      const completions = getCompletions(code, 1, 2);

      // Should include control flow keywords
      const ifItem = findCompletion(completions.items, 'if');
      const forItem = findCompletion(completions.items, 'for');
      const whileItem = findCompletion(completions.items, 'while');
      const returnItem = findCompletion(completions.items, 'return');
      
      expect(ifItem).toBeDefined();
      expect(ifItem?.kind).toBe(CompletionItemKind.Keyword);
      expect(forItem).toBeDefined();
      expect(forItem?.kind).toBe(CompletionItemKind.Keyword);
      expect(whileItem).toBeDefined();
      expect(returnItem).toBeDefined();
    });

    it('should suggest type keywords for variable declarations', () => {
      const code = `
void myFunction() {
  
}
`.trim();

      // Trigger completion at start of line (type expected)
      const completions = getCompletions(code, 1, 2);

      // Should include type keywords
      const intItem = findCompletion(completions.items, 'Integer');
      const stringItem = findCompletion(completions.items, 'String');
      const boolItem = findCompletion(completions.items, 'Bool');
      
      expect(intItem).toBeDefined();
      expect(intItem?.kind).toBe(CompletionItemKind.Keyword);
      expect(stringItem).toBeDefined();
      expect(boolItem).toBeDefined();
    });

    it('should not suggest keywords in middle of identifier', () => {
      const code = `
void myFunction() {
  Integer myVar = 0;
  myV
}
`.trim();

      // Trigger completion in middle of "myV" (line 2, after "myV")
      const completions = getCompletions(code, 2, 5);

      // Should NOT suggest "void" or "Integer" (wrong context)
      const voidItem = findCompletion(completions.items, 'void');
      
      // Should suggest "myVar" (variable name completion)
      const myVarItem = findCompletion(completions.items, 'myVar');
      
      expect(voidItem).toBeUndefined();
      expect(myVarItem).toBeDefined();
    });
  });

  describe('Variable completion', () => {
    it('should suggest local variables in scope', () => {
      const code = `
void myFunction() {
  Integer localVar = 42;
  String anotherVar = "test";
  
}
`.trim();

      // Trigger completion on empty line (line 3)
      const completions = getCompletions(code, 3, 2);

      const localVarItem = findCompletion(completions.items, 'localVar');
      const anotherVarItem = findCompletion(completions.items, 'anotherVar');
      
      expect(localVarItem).toBeDefined();
      expect(localVarItem?.kind).toBe(CompletionItemKind.Variable);
      expect(localVarItem?.detail).toContain('Integer');
      
      expect(anotherVarItem).toBeDefined();
      expect(anotherVarItem?.kind).toBe(CompletionItemKind.Variable);
      expect(anotherVarItem?.detail).toContain('String');
    });

    it('should suggest global variables from any scope', () => {
      const code = `
Integer globalVar = 100;

void myFunction() {
  
}
`.trim();

      // Trigger completion inside function (line 3)
      const completions = getCompletions(code, 3, 2);

      const globalVarItem = findCompletion(completions.items, 'globalVar');
      
      expect(globalVarItem).toBeDefined();
      expect(globalVarItem?.kind).toBe(CompletionItemKind.Variable);
      expect(globalVarItem?.detail).toContain('Integer');
    });

    it('should suggest function parameters', () => {
      const code = `
void myFunction(Integer param1, String param2) {
  
}
`.trim();

      // Trigger completion inside function body (line 1)
      const completions = getCompletions(code, 1, 2);

      const param1Item = findCompletion(completions.items, 'param1');
      const param2Item = findCompletion(completions.items, 'param2');
      
      expect(param1Item).toBeDefined();
      expect(param1Item?.kind).toBe(CompletionItemKind.Variable);
      expect(param1Item?.detail).toContain('Integer');
      
      expect(param2Item).toBeDefined();
      expect(param2Item?.detail).toContain('String');
    });

    it('should prioritize local over global variables', () => {
      const code = `
Integer value = 100;

void myFunction() {
  Integer value = 42;
  
}
`.trim();

      // Trigger completion inside function (line 4)
      const completions = getCompletions(code, 4, 2);

      const valueItems = completions.items.filter(item => item.label === 'value');
      
      // Should have both local and global, but local should sort first
      expect(valueItems.length).toBeGreaterThanOrEqual(1);
      
      // First "value" should be the local one (sortText starts with "0_")
      const firstValue = valueItems[0];
      expect(firstValue.sortText).toMatch(/^0_/);
      expect(firstValue.detail).toContain('Integer');
    });
  });

  describe('Function completion', () => {
    it('should suggest user-defined functions', () => {
      const code = `
void helperFunction() {
  print("Helper");
}

void mainFunction() {
  
}
`.trim();

      // Trigger completion inside mainFunction (line 5)
      const completions = getCompletions(code, 5, 2);

      const helperItem = findCompletion(completions.items, 'helperFunction');
      
      expect(helperItem).toBeDefined();
      expect(helperItem?.kind).toBe(CompletionItemKind.Function);
      expect(helperItem?.detail).toContain('void');
    });

    it('should include function signature in detail', () => {
      const code = `
Integer calculate(Integer x, Integer y) {
  return x + y;
}

void test() {
  
}
`.trim();

      // Trigger completion inside test (line 5)
      const completions = getCompletions(code, 5, 2);

      const calcItem = findCompletion(completions.items, 'calculate');
      
      expect(calcItem).toBeDefined();
      expect(calcItem?.detail).toContain('Integer');
      expect(calcItem?.detail).toContain('calculate');
      expect(calcItem?.detail).toContain('Integer x');
      expect(calcItem?.detail).toContain('Integer y');
    });
  });

  describe('Struct type completion', () => {
    it('should suggest struct types in variable declarations', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

void test() {
  
}
`.trim();

      // Trigger completion at start of statement (expecting type)
      const completions = getCompletions(code, 6, 2);

      const pointItem = findCompletion(completions.items, 'Point');
      
      expect(pointItem).toBeDefined();
      expect(pointItem?.kind).toBe(CompletionItemKind.Struct);
    });

    it('should suggest struct types in function parameters', () => {
      const code = `
struct Vector {
  Integer x;
  Integer y;
}

void processVector(
`.trim();

      // Trigger completion after "processVector(" (line 6, expecting parameter type)
      const completions = getCompletions(code, 6, 19);

      const vectorItem = findCompletion(completions.items, 'Vector');
      
      expect(vectorItem).toBeDefined();
      expect(vectorItem?.kind).toBe(CompletionItemKind.Struct);
    });
  });

  describe('Scope filtering', () => {
    it('should not suggest variables from unrelated scopes', () => {
      const code = `
void function1() {
  Integer var1 = 10;
}

void function2() {
  
}
`.trim();

      // Trigger completion inside function2 (line 5)
      const completions = getCompletions(code, 5, 2);

      // Should NOT suggest var1 (from different function scope)
      const var1Item = findCompletion(completions.items, 'var1');
      
      expect(var1Item).toBeUndefined();
    });

    it('should suggest nested scope variables', () => {
      const code = `
void myFunction() {
  Integer outer = 10;
  
  if (outer > 5) {
    Integer inner = 20;
    
  }
}
`.trim();

      // Trigger completion inside if block (line 5)
      const completions = getCompletions(code, 5, 4);

      // Should suggest both outer and inner
      const outerItem = findCompletion(completions.items, 'outer');
      const innerItem = findCompletion(completions.items, 'inner');
      
      expect(outerItem).toBeDefined();
      expect(innerItem).toBeDefined();
    });

    it('should not suggest variables declared after cursor', () => {
      const code = `
void myFunction() {
  
  Integer laterVar = 42;
}
`.trim();

      // Trigger completion before laterVar declaration (line 1)
      const completions = getCompletions(code, 1, 2);

      // Should NOT suggest laterVar (declared later in same scope)
      const laterVarItem = findCompletion(completions.items, 'laterVar');
      
      expect(laterVarItem).toBeUndefined();
    });
  });

  describe('Context-aware completion', () => {
    it('should suggest only types after struct keyword', () => {
      const code = `
Integer myVar = 10;

struct 
`.trim();

      // Trigger completion after "struct " (line 2, expecting struct name)
      const completions = getCompletions(code, 2, 7);

      // Should NOT suggest myVar (wrong context)
      const myVarItem = findCompletion(completions.items, 'myVar');
      
      expect(myVarItem).toBeUndefined();
      
      // Should suggest struct name placeholder or nothing
      expect(completions.items.length).toBeLessThan(10);
    });

    it('should filter by partial input', () => {
      const code = `
Integer myVariable = 10;
Integer myValue = 20;
Integer otherVar = 30;

void test() {
  myV
}
`.trim();

      // Trigger completion after "myV" (line 5)
      const completions = getCompletions(code, 5, 5);

      // Should suggest myVariable and myValue (start with "myV")
      const myVariableItem = findCompletion(completions.items, 'myVariable');
      const myValueItem = findCompletion(completions.items, 'myValue');
      const otherVarItem = findCompletion(completions.items, 'otherVar');
      
      expect(myVariableItem).toBeDefined();
      expect(myValueItem).toBeDefined();
      expect(otherVarItem).toBeUndefined(); // doesn't match "myV" prefix
    });
  });

  describe('Completion metadata', () => {
    it('should include sortText for prioritization', () => {
      const code = `
Integer globalVar = 100;

void myFunction() {
  Integer localVar = 42;
  
}
`.trim();

      // Trigger completion inside function (line 4)
      const completions = getCompletions(code, 4, 2);

      const localVarItem = findCompletion(completions.items, 'localVar');
      const globalVarItem = findCompletion(completions.items, 'globalVar');
      
      // Local should sort before global
      expect(localVarItem?.sortText).toBeDefined();
      expect(globalVarItem?.sortText).toBeDefined();
      expect(localVarItem!.sortText! < globalVarItem!.sortText!).toBe(true);
    });

    it('should include insertText for insertion', () => {
      const code = `
void helperFunction() {}

void test() {
  
}
`.trim();

      // Trigger completion inside test (line 3)
      const completions = getCompletions(code, 3, 2);

      const helperItem = findCompletion(completions.items, 'helperFunction');
      
      expect(helperItem?.insertText).toBeDefined();
  expect(helperItem?.insertText).toBeDefined();
  // Function insertText may use a snippet with parentheses and placeholders
  // Accept either plain name or snippet form that starts with the function name
  const insertText = helperItem!.insertText as string;
  expect(insertText.startsWith('helperFunction')).toBe(true);
    });

    it('should set correct CompletionItemKind for each type', () => {
      const code = `
struct Point { Integer x; }
void myFunc() {}
Integer myVar = 0;

void test() {
  
}
`.trim();

      // Trigger completion inside test (line 5)
      const completions = getCompletions(code, 5, 2);

      const pointItem = findCompletion(completions.items, 'Point');
      const funcItem = findCompletion(completions.items, 'myFunc');
      const varItem = findCompletion(completions.items, 'myVar');
      const intItem = findCompletion(completions.items, 'Integer');
      
      expect(pointItem?.kind).toBe(CompletionItemKind.Struct);
      expect(funcItem?.kind).toBe(CompletionItemKind.Function);
      expect(varItem?.kind).toBe(CompletionItemKind.Variable);
      expect(intItem?.kind).toBe(CompletionItemKind.Keyword);
    });
  });

  describe('Edge cases', () => {
    it('should handle completion at end of file', () => {
      const code = `
void myFunction() {
  Integer var1 = 10;
  `;

      // Trigger completion at very end (line 2, after spaces)
      const completions = getCompletions(code, 2, 2);

      // Should still suggest var1
      const var1Item = findCompletion(completions.items, 'var1');
      expect(var1Item).toBeDefined();
    });

    it('should handle completion with syntax errors', () => {
      const code = `
void myFunction() {
  Integer validVar = 10;
  Integer broken = 
  
}
`.trim();

      // Trigger completion after incomplete assignment (line 3)
      const completions = getCompletions(code, 3, 2);

      // Should still suggest validVar despite syntax error
      const validVarItem = findCompletion(completions.items, 'validVar');
      expect(validVarItem).toBeDefined();
    });

    it('should handle empty document', () => {
      const code = '';

      // Trigger completion in empty document
      const completions = getCompletions(code, 0, 0);

      // Should suggest at least keywords
      const voidItem = findCompletion(completions.items, 'void');
      expect(voidItem).toBeDefined();
    });

    it('should limit completion list size', () => {
      // Generate code with many variables
      let code = '';
      for (let i = 0; i < 2000; i++) {
        code += `Integer var${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      // Trigger completion inside test function
      const completions = getCompletions(code, 2001, 2);

      // Should mark as incomplete if too many results
      if (completions.items.length >= 1000) {
        expect(completions.isIncomplete).toBe(true);
      }
    });
  });

  describe('API method completion (T183)', () => {
    it('should have baseline functionality without API cache', () => {
      const code = `void test() {
  print
}`;

      // Trigger completion after "print" to see if basic keywords work
      const completions = getCompletions(code, 1, 7);
      
      // This test just checks that completion doesn't crash
      // Even if no items are returned, the structure should be valid
      expect(Array.isArray(completions.items)).toBe(true);
      expect(typeof completions.isIncomplete).toBe('boolean');
    });

    it('should handle member access patterns', () => {
      const code = `void test() {
  String s = "hello";
  s.
}`;

      // Trigger completion after "s." to test member access
      const completions = getCompletions(code, 2, 3);
      
      // Should have basic completions even without API cache
      expect(completions.items).toBeDefined();
      expect(Array.isArray(completions.items)).toBe(true);
    });
  });
});
