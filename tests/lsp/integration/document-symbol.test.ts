/**
 * Integration test for textDocument/documentSymbol (T102)
 * 
 * Tests document outline extraction for:
 * - Functions
 * - Variables (global)
 * - Structs (with members as children)
 * - Hierarchical symbol structure
 * 
 * Note: These tests now use the actual handler implemented in T117
 */

import { DocumentSymbol } from '../../../src/lsp/entities/document-symbol.js';
import { getDocumentSymbols as getDocumentSymbolsHandler } from '../../../src/lsp/handlers/document-symbol.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { SymbolKind } from 'vscode-languageserver';

/**
 * Get document symbols (outline)
 * Wrapper to convert string code to TextDocument and call handler
 * 
 * @param code - Source code
 * @returns Array of DocumentSymbol representing the document outline
 */
function getDocumentSymbols(code: string): DocumentSymbol[] {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  return getDocumentSymbolsHandler(document);
}

describe('LSP Integration - textDocument/documentSymbol', () => {
  describe('Function symbols', () => {
    it('should list top-level functions', () => {
      const code = `
void functionA() {
  print("A");
}

void functionB() {
  print("B");
}
`.trim();

      const symbols = getDocumentSymbols(code);

      expect(symbols.length).toBeGreaterThanOrEqual(2);

      // Should have functionA and functionB
      const funcA = symbols.find((s) => s.name === 'functionA');
      const funcB = symbols.find((s) => s.name === 'functionB');

      expect(funcA).toBeDefined();
      expect(funcA?.kind).toBe(SymbolKind.Function);

      expect(funcB).toBeDefined();
      expect(funcB?.kind).toBe(SymbolKind.Function);
    });

    it('should include function signature in detail', () => {
      const code = `
Integer add(Integer a, Integer b) {
  return a + b;
}
`.trim();

      const symbols = getDocumentSymbols(code);

      const addFunc = symbols.find((s) => s.name === 'add');

      expect(addFunc).toBeDefined();
      expect(addFunc?.kind).toBe(SymbolKind.Function);
      expect(addFunc?.detail).toBeDefined();

      // Detail should contain signature info
      expect(addFunc?.detail).toContain('Integer');
      const hasParamInfo = addFunc?.detail?.includes('a') || addFunc?.detail?.includes('b');
      expect(hasParamInfo).toBe(true);
    });
  });

  describe('Variable symbols', () => {
    it('should list global variables', () => {
      const code = `
Integer globalVar = 42;
String globalStr = "hello";
`.trim();

      const symbols = getDocumentSymbols(code);

      expect(symbols.length).toBeGreaterThanOrEqual(2);

      const intVar = symbols.find((s) => s.name === 'globalVar');
      const strVar = symbols.find((s) => s.name === 'globalStr');

      expect(intVar).toBeDefined();
      expect(intVar?.kind).toBe(SymbolKind.Variable);

      expect(strVar).toBeDefined();
      expect(strVar?.kind).toBe(SymbolKind.Variable);
    });

    it('should include variable type in detail', () => {
      const code = `
Integer myVar = 123;
`.trim();

      const symbols = getDocumentSymbols(code);

      const myVar = symbols.find((s) => s.name === 'myVar');

      expect(myVar).toBeDefined();
      expect(myVar?.kind).toBe(SymbolKind.Variable);
      expect(myVar?.detail).toBeDefined();
      expect(myVar?.detail).toContain('Integer');
    });
  });

  describe('Struct symbols', () => {
    it('should list struct declarations', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}
`.trim();

      const symbols = getDocumentSymbols(code);

      const pointStruct = symbols.find((s) => s.name === 'Point');

      expect(pointStruct).toBeDefined();
      expect(pointStruct?.kind).toBe(SymbolKind.Struct);
    });

    it('should include struct members as children', () => {
      const code = `
struct Rectangle {
  Integer width;
  Integer height;
}
`.trim();

      const symbols = getDocumentSymbols(code);

      const rectStruct = symbols.find((s) => s.name === 'Rectangle');

      expect(rectStruct).toBeDefined();
      expect(rectStruct?.children).toBeDefined();
      expect(rectStruct?.children.length).toBeGreaterThanOrEqual(2);

      // Should have width and height as children
      const widthMember = rectStruct?.children.find((c) => c.name === 'width');
      const heightMember = rectStruct?.children.find((c) => c.name === 'height');

      expect(widthMember).toBeDefined();
      expect(widthMember?.kind).toBe(SymbolKind.Field);

      expect(heightMember).toBeDefined();
      expect(heightMember?.kind).toBe(SymbolKind.Field);
    });
  });

  describe('Hierarchical structure', () => {
    it('should build correct hierarchy for nested symbols', () => {
      const code = `
struct Person {
  String name;
  Integer age;
}

void processPerson() {
  print("Processing");
}

Integer globalCount = 0;
`.trim();

      const symbols = getDocumentSymbols(code);

      expect(symbols.length).toBeGreaterThanOrEqual(3);

      // Should have struct, function, and global variable
      const structSymbol = symbols.find((s) => s.kind === SymbolKind.Struct);
      const funcSymbol = symbols.find((s) => s.kind === SymbolKind.Function);
      const varSymbol = symbols.find((s) => s.kind === SymbolKind.Variable);

      expect(structSymbol).toBeDefined();
      expect(funcSymbol).toBeDefined();
      expect(varSymbol).toBeDefined();

      // Struct should have children
      expect(structSymbol?.children.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Range validation', () => {
    it('should have valid ranges for all symbols', () => {
      const code = `
void myFunction() {
  Integer x = 42;
}
`.trim();

      const symbols = getDocumentSymbols(code);

      expect(symbols.length).toBeGreaterThanOrEqual(1);

      symbols.forEach((symbol) => {
        // Range should be valid
        expect(symbol.range.start.line).toBeGreaterThanOrEqual(0);
        expect(symbol.range.start.character).toBeGreaterThanOrEqual(0);
        expect(symbol.range.end.line).toBeGreaterThanOrEqual(symbol.range.start.line);

        // selectionRange should be within range
        expect(symbol.selectionRange.start.line).toBeGreaterThanOrEqual(symbol.range.start.line);
        expect(symbol.selectionRange.end.line).toBeLessThanOrEqual(symbol.range.end.line);
      });
    });

    it('should have selectionRange within range', () => {
      const code = `
Integer globalVar = 123;
`.trim();

      const symbols = getDocumentSymbols(code);

      const varSymbol = symbols.find((s) => s.name === 'globalVar');

      if (varSymbol) {
        // selectionRange must be within range
        expect(varSymbol.selectionRange.start.line).toBeGreaterThanOrEqual(varSymbol.range.start.line);
        expect(varSymbol.selectionRange.end.line).toBeLessThanOrEqual(varSymbol.range.end.line);

        if (varSymbol.selectionRange.start.line === varSymbol.range.start.line) {
          expect(varSymbol.selectionRange.start.character).toBeGreaterThanOrEqual(varSymbol.range.start.character);
        }

        if (varSymbol.selectionRange.end.line === varSymbol.range.end.line) {
          expect(varSymbol.selectionRange.end.character).toBeLessThanOrEqual(varSymbol.range.end.character);
        }
      }
    });
  });

  describe('Edge cases', () => {
    it('should return empty array for empty document', () => {
      const code = '';

      const symbols = getDocumentSymbols(code);

      expect(symbols).toEqual([]);
    });

    it('should return empty array for document with only comments', () => {
      const code = `
// This is a comment
// Another comment
`.trim();

      const symbols = getDocumentSymbols(code);

      expect(symbols).toEqual([]);
    });

    it('should handle document with syntax errors gracefully', () => {
      const code = `
void validFunction() {
}

Integer broken = 
`.trim();

      const symbols = getDocumentSymbols(code);

      // Should still extract validFunction even if there's an error later
      const validFunc = symbols.find((s) => s.name === 'validFunction');
      expect(validFunc).toBeDefined();
    });
  });
});
