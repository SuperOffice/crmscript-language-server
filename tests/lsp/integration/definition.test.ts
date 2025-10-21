/**
 * Integration test for textDocument/definition (T100)
 * 
 * Tests go-to-definition navigation for:
 * - Variables (local, global)
 * - Functions
 * - Structs
 * 
 * Note: These tests now use the actual handler implemented in T115
 */

import { DefinitionLink } from '../../../src/lsp/entities/definition-link.js';
import { findDefinition as findDefinitionHandler } from '../../../src/lsp/handlers/definition.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';

/**
 * Find definition at position (line, character)
 * 
 * @param code - Source code
 * @param line - Line number (0-indexed)
 * @param character - Character position (0-indexed)
 * @returns DefinitionLink or null if not found
 */
function findDefinition(code: string, line: number, character: number): DefinitionLink | null {
  // Create a TextDocument from the code
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  return findDefinitionHandler(document, position);
}

describe('LSP Integration - textDocument/definition', () => {
  describe('Variable navigation', () => {
    it('should navigate to local variable declaration', () => {
      const code = `
Integer myVar = 42;
Integer result = myVar + 1;
`.trim();

      // Trigger definition on "myVar" in line 1 (reference)
      const definition = findDefinition(code, 1, 17); // "myVar" in "myVar + 1"

      // Should navigate to declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.targetRange.start.line).toBe(0);
      expect(definition?.targetSelectionRange.start.character).toBeGreaterThanOrEqual(8); // "myVar" identifier
    });

    it('should navigate to global variable declaration', () => {
      const code = `
Integer globalVar = 100;

void testFunc() {
  Integer local = globalVar;
}
`.trim();

      // Trigger definition on "globalVar" in line 3 (reference inside function)
      const definition = findDefinition(code, 3, 18); // "globalVar" in assignment

      // Should navigate to declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.targetRange.start.line).toBe(0);
      expect(definition?.targetSelectionRange.start.character).toBeGreaterThanOrEqual(8); // "globalVar" identifier
    });
  });

  describe('Function navigation', () => {
    it('should navigate to function declaration from call site', () => {
      const code = `
void myFunction() {
  print("Hello");
}

void caller() {
  myFunction();
}
`.trim();

      // Trigger definition on "myFunction" call in line 5
      const definition = findDefinition(code, 5, 2); // "myFunction()" call

      // Should navigate to declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.targetRange.start.line).toBe(0);
      expect(definition?.targetSelectionRange.start.character).toBeGreaterThanOrEqual(5); // "myFunction" identifier
    });

    it('should navigate to function from second reference', () => {
      const code = `
Integer add(Integer a, Integer b) {
  return a + b;
}

Integer x = add(1, 2);
Integer y = add(3, 4);
`.trim();

      // Trigger definition on second "add" call in line 5
      const definition = findDefinition(code, 5, 12); // "add" in "add(3, 4)"

      // Should navigate to declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.targetRange.start.line).toBe(0);
      expect(definition?.targetSelectionRange.start.character).toBeGreaterThanOrEqual(8); // "add" identifier
    });
  });

  describe('Struct navigation', () => {
    it('should navigate to struct declaration from variable type', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

Point p;
`.trim();

      // Trigger definition on "Point" type in line 5
      const definition = findDefinition(code, 5, 0); // "Point" in "Point p;"

      // Should navigate to struct declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.targetRange.start.line).toBe(0);
      expect(definition?.targetSelectionRange.start.character).toBeGreaterThanOrEqual(7); // "Point" identifier
    });

    it('should navigate to struct from parameter type', () => {
      const code = `
struct Rectangle {
  Integer width;
  Integer height;
}

void resize(Rectangle r, Integer scale) {
  r.width = r.width * scale;
}
`.trim();

      // Trigger definition on "Rectangle" in parameter on line 5
      const definition = findDefinition(code, 5, 12); // "Rectangle" in "Rectangle r"

      // Should navigate to struct declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.targetRange.start.line).toBe(0);
      expect(definition?.targetSelectionRange.start.character).toBeGreaterThanOrEqual(7); // "Rectangle" identifier
    });
  });

  describe('Edge cases', () => {
    it('should return null for undefined symbol', () => {
      const code = `Integer x = 42;`;

      // Trigger definition on unknown identifier
      const definition = findDefinition(code, 0, 50); // Out of range

      expect(definition).toBeNull();
    });

    it('should return null for keyword', () => {
      const code = `Integer x = 42;`;

      // Trigger definition on "Integer" keyword (not a user symbol)
      const definition = findDefinition(code, 0, 0); // "Integer" keyword

      // Keywords don't have definitions
      expect(definition).toBeNull();
    });
  });

  describe('Target range validation', () => {
    it('should return valid DefinitionLink structure', () => {
      const code = `
Integer testVar = 123;
Integer result = testVar;
`.trim();

      const definition = findDefinition(code, 1, 17); // "testVar" reference

      if (definition) {
        // Validate structure
        expect(definition.targetUri).toBeDefined();
        expect(definition.targetRange).toBeDefined();
        expect(definition.targetSelectionRange).toBeDefined();

        // targetSelectionRange should be within targetRange
        expect(definition.targetSelectionRange.start.line).toBeGreaterThanOrEqual(
          definition.targetRange.start.line
        );
        expect(definition.targetSelectionRange.end.line).toBeLessThanOrEqual(definition.targetRange.end.line);
      }
    });
  });
});
