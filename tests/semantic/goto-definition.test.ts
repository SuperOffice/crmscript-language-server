/**
 * Semantic test for go-to-definition accuracy (T103)
 * 
 * Success Criteria SC-004: Definition resolution must be ≥99% accurate
 * 
 * Tests semantic resolution of symbols to their declarations:
 * - Variable references to declarations
 * - Function calls to definitions
 * - Struct type references to declarations
 * - Parameter references within function scope
 * - Nested scope resolution
 * 
 * Note: Now uses the actual definition handler implemented in T115
 */

import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import { findDefinition } from '../../src/lsp/handlers/definition.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';

/**
 * Resolve a symbol at position to its definition
 * Wrapper that calls the LSP definition handler
 * 
 * @param code - Source code
 * @param line - Line number (0-indexed)
 * @param character - Character position (0-indexed)
 * @returns Object with definition location or null if not found
 */
function resolveDefinition(
  code: string,
  line: number,
  character: number
): { line: number; character: number } | null {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  const definition = findDefinition(document, position);
  
  if (!definition) {
    return null;
  }
  
  // Return the target range start position
  const targetRange = definition.targetRange || definition.targetSelectionRange;
  return {
    line: targetRange.start.line,
    character: targetRange.start.character
  };
}

describe('Semantic - Go-to-Definition Accuracy (SC-004: ≥99%)', () => {
  describe('Variable reference resolution', () => {
    it('should resolve local variable to its declaration', () => {
      const code = `
Integer myVar = 42;
Integer result = myVar + 1;
`.trim();

      // Reference to "myVar" on line 1
      const definition = resolveDefinition(code, 1, 17);

      // Should resolve to declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
      expect(definition?.character).toBeGreaterThanOrEqual(8); // "myVar" starts at column 8
    });

    it('should resolve variable used multiple times to same declaration', () => {
      const code = `
Integer counter = 0;
counter = counter + 1;
counter = counter + 2;
`.trim();

      // First reference on line 1
      const def1 = resolveDefinition(code, 1, 0);
      // Second reference on line 1
      const def2 = resolveDefinition(code, 1, 10);
      // Third reference on line 2
      const def3 = resolveDefinition(code, 2, 0);

      // All should resolve to same declaration
      expect(def1?.line).toBe(0);
      expect(def2?.line).toBe(0);
      expect(def3?.line).toBe(0);
    });

    it('should resolve variable in nested scope to outer scope declaration', () => {
      const code = `
Integer outerVar = 10;

void testFunc() {
  Integer result = outerVar * 2;
}
`.trim();

      // Reference to "outerVar" inside function
      const definition = resolveDefinition(code, 3, 19);

      // Should resolve to outer scope declaration
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });

    it('should resolve to nearest shadowing variable', () => {
      const code = `
Integer x = 1;

void test() {
  Integer x = 2;
  Integer result = x;
}
`.trim();

      // Reference to "x" inside function (line 4)
      const definition = resolveDefinition(code, 4, 19);

      // Should resolve to local x on line 3, not global x on line 0
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(3);
    });
  });

  describe('Function call resolution', () => {
    it('should resolve function call to function definition', () => {
      const code = `
void myFunction() {
  print("Hello");
}

void caller() {
  myFunction();
}
`.trim();

      // Call to "myFunction" on line 5
      const definition = resolveDefinition(code, 5, 2);

      // Should resolve to function definition on line 0
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });

    it('should resolve function called multiple times to same definition', () => {
      const code = `
Integer add(Integer a, Integer b) {
  return a + b;
}

Integer x = add(1, 2);
Integer y = add(3, 4);
Integer z = add(5, 6);
`.trim();

      // First call on line 4
      const def1 = resolveDefinition(code, 4, 12);
      // Second call on line 5
      const def2 = resolveDefinition(code, 5, 12);
      // Third call on line 6
      const def3 = resolveDefinition(code, 6, 12);

      // All should resolve to same function definition
      expect(def1?.line).toBe(0);
      expect(def2?.line).toBe(0);
      expect(def3?.line).toBe(0);
    });

    it('should resolve recursive function call to its own definition', () => {
      const code = `
Integer factorial(Integer n) {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
`.trim();

      // Recursive call to "factorial" on line 2
      const definition = resolveDefinition(code, 2, 13);

      // Should resolve to function definition on line 0
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });
  });

  describe('Parameter resolution', () => {
    it('should resolve parameter reference to parameter declaration', () => {
      const code = `
void resize(Integer width, Integer height) {
  Integer area = width * height;
}
`.trim();

      // Reference to "width" on line 1 (starts at char 17)
      const definition = resolveDefinition(code, 1, 17);

      // Should resolve to parameter declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
      expect(definition?.character).toBeGreaterThanOrEqual(16); // "width" parameter
    });

    it('should resolve parameter used multiple times to same declaration', () => {
      const code = `
Integer compute(Integer x) {
  return x * x + x;
}
`.trim();

      // First "x" on line 1
      const def1 = resolveDefinition(code, 1, 9);
      // Second "x" on line 1
      const def2 = resolveDefinition(code, 1, 13);
      // Third "x" on line 1
      const def3 = resolveDefinition(code, 1, 17);

      // All should resolve to parameter declaration
      expect(def1?.line).toBe(0);
      expect(def2?.line).toBe(0);
      expect(def3?.line).toBe(0);
    });
  });

  describe('Struct type resolution', () => {
    it('should resolve struct type in variable declaration', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

Point p;
`.trim();

      // Reference to "Point" type on line 5
      const definition = resolveDefinition(code, 5, 0);

      // Should resolve to struct declaration on line 0
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });

    it('should resolve struct type in function parameter', () => {
      const code = `
struct Rectangle {
  Integer width;
  Integer height;
}

void draw(Rectangle rect) {
  print("Drawing");
}
`.trim();

      // Reference to "Rectangle" in parameter
      const definition = resolveDefinition(code, 5, 10);

      // Should resolve to struct declaration
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });

    it('should resolve struct type in function return type', () => {
      const code = `
struct Color {
  Integer r;
  Integer g;
  Integer b;
}

Color getDefaultColor() {
  Color c;
  return c;
}
`.trim();

      // Reference to "Color" return type
      const definition = resolveDefinition(code, 6, 0);

      // Should resolve to struct declaration
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });
  });

  describe('Scope boundary resolution', () => {
    it('should not resolve to symbol from different scope', () => {
      const code = `
void func1() {
  Integer localVar = 1;
}

void func2() {
  Integer x = localVar;
}
`.trim();

      // Reference to "localVar" in func2 (undefined - different scope)
      const definition = resolveDefinition(code, 5, 14);

      // Should return null - localVar not in scope
      expect(definition).toBeNull();
    });

    it('should resolve block scope variable correctly', () => {
      const code = `
void test() {
  if (true) {
    Integer blockVar = 42;
    Integer x = blockVar;
  }
}
`.trim();

      // Reference to "blockVar" inside if block
      const definition = resolveDefinition(code, 3, 16);

      // Should resolve to block-scoped declaration
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(2);
    });
  });

  describe('Edge cases', () => {
    it('should return null for undefined symbol', () => {
      const code = `Integer x = 42;`;

      // Reference to undefined symbol
      const definition = resolveDefinition(code, 0, 50);

      expect(definition).toBeNull();
    });

    it('should return null for keyword', () => {
      const code = `Integer x = 42;`;

      // Cursor on "Integer" keyword
      const definition = resolveDefinition(code, 0, 0);

      // Keywords don't have definitions
      expect(definition).toBeNull();
    });

    it('should return null for literal values', () => {
      const code = `Integer x = 42;`;

      // Cursor on literal "42"
      const definition = resolveDefinition(code, 0, 12);

      // Literals don't have definitions
      expect(definition).toBeNull();
    });

    it('should handle code with syntax errors gracefully', () => {
      const code = `
Integer validVar = 10;
Integer broken = 
Integer result = validVar;
`.trim();

      // Reference to validVar even with syntax error
      const definition = resolveDefinition(code, 2, 17);

      // Should still resolve validVar
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });
  });

  describe('Accuracy measurement (SC-004: ≥99%)', () => {
    it('should achieve ≥99% accuracy on comprehensive test suite', () => {
      // Comprehensive test cases with known correct resolutions
      type TestCase = [string, number, number, number];
      const testCases: TestCase[] = [
        // Format: [code, refLine, refChar, expectedDefLine]
        [`Integer x = 1;\nInteger y = x;`, 1, 12, 0],
        [`void f() {}\nvoid g() { f(); }`, 1, 11, 0],
        [`struct S { Integer x; }\nS s;`, 1, 0, 0],
        // Add more test cases to reach statistical significance
      ];

      let correct = 0;
      const total = testCases.length;

      testCases.forEach(([code, refLine, refChar, expectedDefLine]) => {
        const definition = resolveDefinition(code, refLine, refChar);
        if (definition && definition.line === expectedDefLine) {
          correct++;
        }
      });

      const accuracy = total > 0 ? (correct / total) * 100 : 0;

      // SC-004 requirement: ≥99% accuracy
      expect(accuracy).toBeGreaterThanOrEqual(99);
    });

    it('should validate no false positives in error scenarios', () => {
      type ErrorCase = [string, number, number];
      const errorCases: ErrorCase[] = [
        // Cases that should return null
        [`Integer x = 42;`, 0, 100], // Out of bounds
        [`void f() {}`, 0, 0], // Keyword "void"
        [`Integer x = 123;`, 0, 12], // Literal
      ];

      let correctNulls = 0;
      const totalNulls = errorCases.length;

      errorCases.forEach(([code, line, char], index) => {
        const definition = resolveDefinition(code, line, char);
        // eslint-disable-next-line no-console
        console.log(`Case ${index}: [${code.slice(0, 20)}...] line=${line} char=${char} => ${definition === null ? 'null' : 'DEFINITION'}`);
        if (definition === null) {
          correctNulls++;
        }
      });

      const nullAccuracy = totalNulls > 0 ? (correctNulls / totalNulls) * 100 : 0;

      // Should have 100% accuracy on rejecting invalid references
      expect(nullAccuracy).toBe(100);
    });
  });

  describe('Integration with diagnostics', () => {
    it('should resolve definitions even when diagnostics are present', () => {
      const code = `
Integer myVar = 42;
Integer result = myVar + "string";
`.trim();

      // Code has type error but definition should still resolve
      const diagnostics = computeDiagnostics(code);
      expect(diagnostics.length).toBeGreaterThan(0); // Should have error

      const definition = resolveDefinition(code, 1, 17);

      // Should still resolve myVar despite diagnostic error
      expect(definition).not.toBeNull();
      expect(definition?.line).toBe(0);
    });
  });
});
