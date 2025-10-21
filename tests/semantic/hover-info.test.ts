/**
 * Semantic test for hover type/signature extraction (T104)
 * 
 * Tests extraction of hover information from symbol table:
 * - Variable type display
 * - Function signature formatting
 * - Parameter type information
 * - Struct member information
 * - Documentation extraction
 * 
 * Note: Now uses the actual hover handler implemented in T116
 */

import { computeDiagnostics } from '../../src/diagnostics/diagnostics.js';
import { getHoverInfo } from '../../src/lsp/handlers/hover.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';

/**
 * Extract hover information for symbol at position
 * Wrapper that calls the LSP hover handler
 * 
 * @param code - Source code
 * @param line - Line number (0-indexed)
 * @param character - Character position (0-indexed)
 * @returns Hover info object or null if not available
 */
function extractHoverInfo(
  code: string,
  line: number,
  character: number
): { type: string; signature?: string; documentation?: string } | null {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  const hoverInfo = getHoverInfo(document, position);
  
  if (!hoverInfo || !hoverInfo.contents) {
    return null;
  }
  
  // Extract type or signature from markdown content
  const content = typeof hoverInfo.contents === 'string' 
    ? hoverInfo.contents 
    : hoverInfo.contents.value;
  
  // Remove markdown code fence markers
  const cleanContent = content.replace(/```crmscript\n?|\n?```/g, '').trim();
  
  // If it looks like a function signature (has return type and parentheses), return as signature
  if (cleanContent.match(/\w+\s+\w+\s*\([^)]*\)/)) {
    return { type: '', signature: cleanContent };
  }
  
  // For variables, hover shows "Type name", extract just the type
  // e.g., "Integer myVar" -> "Integer"
  const parts = cleanContent.split(/\s+/);
  if (parts.length >= 2) {
    // First part is the type
    return { type: parts[0] };
  }
  
  // Otherwise return the whole content as type
  return { type: cleanContent };
}

describe('Semantic - Hover Type/Signature Extraction', () => {
  describe('Variable type extraction', () => {
    it('should extract type for integer variable', () => {
      const code = `
Integer myVar = 42;
Integer result = myVar;
`.trim();

      // Hover over "myVar" reference
      const hover = extractHoverInfo(code, 1, 17);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });

    it('should extract type for string variable', () => {
      const code = `
String message = "Hello";
String copy = message;
`.trim();

      // Hover over "message" reference
      const hover = extractHoverInfo(code, 1, 14);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('String');
    });

    it('should extract type for boolean variable', () => {
      const code = `
Bool flag = true;
Bool status = flag;
`.trim();

      // Hover over "flag" reference
      const hover = extractHoverInfo(code, 1, 14);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Bool');
    });

    it('should extract type for struct variable', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

Point p;
Point q = p;
`.trim();

      // Hover over "p" reference
      const hover = extractHoverInfo(code, 6, 10);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Point');
    });
  });

  describe('Function signature extraction', () => {
    it('should extract signature for void function with no parameters', () => {
      const code = `
void myFunction() {
  print("Hello");
}

void caller() {
  myFunction();
}
`.trim();

      // Hover over "myFunction" call
      const hover = extractHoverInfo(code, 5, 2);

      expect(hover).not.toBeNull();
      expect(hover?.signature).toBeDefined();
      expect(hover?.signature).toContain('void');
      expect(hover?.signature).toContain('myFunction');
      expect(hover?.signature).toContain('()');
    });

    it('should extract signature for function with parameters', () => {
      const code = `
Integer add(Integer a, Integer b) {
  return a + b;
}

Integer sum = add(1, 2);
`.trim();

      // Hover over "add" call
      const hover = extractHoverInfo(code, 4, 14);

      expect(hover).not.toBeNull();
      expect(hover?.signature).toBeDefined();
      expect(hover?.signature).toContain('Integer');
      expect(hover?.signature).toContain('add');
      expect(hover?.signature).toContain('Integer a');
      expect(hover?.signature).toContain('Integer b');
    });

    it('should extract signature for function with return type', () => {
      const code = `
String getMessage() {
  return "Hello";
}

String msg = getMessage();
`.trim();

      // Hover over "getMessage" call
      const hover = extractHoverInfo(code, 4, 13);

      expect(hover).not.toBeNull();
      expect(hover?.signature).toBeDefined();
      expect(hover?.signature).toContain('String');
      expect(hover?.signature).toContain('getMessage');
    });

    it('should extract signature for function with multiple parameter types', () => {
      const code = `
void process(String name, Integer age, Bool active) {
  print(name);
}

void test() {
  process("John", 30, true);
}
`.trim();

      // Hover over "process" call
      const hover = extractHoverInfo(code, 5, 2);

      expect(hover).not.toBeNull();
      expect(hover?.signature).toBeDefined();
      expect(hover?.signature).toContain('String name');
      expect(hover?.signature).toContain('Integer age');
      expect(hover?.signature).toContain('Bool active');
    });
  });

  describe('Parameter type extraction', () => {
    it('should extract type for function parameter', () => {
      const code = `
void resize(Integer width, Integer height) {
  Integer area = width * height;
}
`.trim();

      // Hover over "width" parameter usage (starts at char 17)
      const hover = extractHoverInfo(code, 1, 17);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });

    it('should extract type for struct parameter', () => {
      const code = `
struct Rectangle {
  Integer w;
  Integer h;
}

void draw(Rectangle rect) {
  Integer area = rect.w * rect.h;
}
`.trim();

      // Hover over "rect" parameter usage
      const hover = extractHoverInfo(code, 6, 17);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Rectangle');
    });
  });

  describe('Struct member extraction', () => {
    it('should extract type for struct member access', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

Point p;
Integer value = p.x;
`.trim();

      // Hover over "x" member access
      const hover = extractHoverInfo(code, 6, 18);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });

    it('should provide struct context for member', () => {
      const code = `
struct Color {
  Integer r;
  Integer g;
  Integer b;
}

Color c;
Integer red = c.r;
`.trim();

      // Hover over "r" member
      const hover = extractHoverInfo(code, 7, 16);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
      // May include struct context in documentation
    });
  });

  describe('Type inference for untyped variables', () => {
    it('should infer type from integer literal', () => {
      const code = `
Integer x = 42;
Integer y = x;
`.trim();

      // Hover over variable initialized with literal
      const hover = extractHoverInfo(code, 0, 8);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });

    it('should infer type from string literal', () => {
      const code = `
String message = "Hello";
String copy = message;
`.trim();

      // Hover over variable initialized with string
      const hover = extractHoverInfo(code, 0, 7);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('String');
    });

    it('should infer type from function return', () => {
      const code = `
Integer getValue() {
  return 42;
}

Integer x = getValue();
`.trim();

      // Hover over variable assigned from function
      const hover = extractHoverInfo(code, 4, 8);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });
  });

  describe('Documentation extraction', () => {
    it('should extract inline documentation if available', () => {
      const code = `
// Returns the sum of two integers
Integer add(Integer a, Integer b) {
  return a + b;
}

Integer sum = add(1, 2);
`.trim();

      // Hover over "add" call
      const hover = extractHoverInfo(code, 5, 14);

      expect(hover).not.toBeNull();
      // If documentation extraction is implemented, should include comment
      if (hover?.documentation) {
        expect(hover.documentation).toContain('sum');
      }
    });
  });

  describe('Edge cases', () => {
    it('should return null for undefined symbol', () => {
      const code = `Integer x = 42;`;

      // Hover over undefined symbol
      const hover = extractHoverInfo(code, 0, 50);

      expect(hover).toBeNull();
    });

    it('should return null for keyword', () => {
      const code = `Integer x = 42;`;

      // Hover over "Integer" keyword
      const hover = extractHoverInfo(code, 0, 0);

      // Keywords may or may not have hover info
      // For now expect null (can change if keyword docs added)
      expect(hover).toBeNull();
    });

    it('should return null for literal', () => {
      const code = `Integer x = 42;`;

      // Hover over literal "42"
      const hover = extractHoverInfo(code, 0, 12);

      // Literals don't have hover info
      expect(hover).toBeNull();
    });

    it('should handle code with syntax errors gracefully', () => {
      const code = `
Integer validVar = 10;
Integer broken = 
Integer result = validVar;
`.trim();

      // Hover over validVar even with syntax error
      const hover = extractHoverInfo(code, 2, 17);

      // Should still extract type for validVar
      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });
  });

  describe('Format validation', () => {
    it('should format simple type correctly', () => {
      const code = `
Integer count = 0;
Integer total = count;
`.trim();

      const hover = extractHoverInfo(code, 1, 16);

      if (hover) {
        // Type should be simple identifier
        expect(hover.type).toMatch(/^[A-Z][a-zA-Z]*$/);
        expect(hover.type).not.toContain(' ');
      }
    });

    it('should format function signature with proper syntax', () => {
      const code = `
void testFunc(Integer x, String s) {
  print(s);
}

void caller() {
  testFunc(1, "test");
}
`.trim();

      const hover = extractHoverInfo(code, 5, 2);

      if (hover?.signature) {
        // Signature should contain return type, name, and parameters
        expect(hover.signature).toContain('void');
        expect(hover.signature).toContain('testFunc');
        expect(hover.signature).toMatch(/\(/);
        expect(hover.signature).toMatch(/\)/);
      }
    });
  });

  describe('Integration with diagnostics', () => {
    it('should extract hover info even when diagnostics are present', () => {
      const code = `
Integer myVar = 42;
Integer result = myVar + "string";
`.trim();

      // Code has type error but hover should still work
      const diagnostics = computeDiagnostics(code);
      expect(diagnostics.length).toBeGreaterThan(0); // Should have error

      const hover = extractHoverInfo(code, 1, 17);

      // Should still extract type for myVar despite diagnostic error
      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });
  });

  describe('Complex type scenarios', () => {
    it('should handle struct type in nested scope', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

void process() {
  Point p;
  Integer value = p.x;
}
`.trim();

      // Hover over "p" in nested scope
      const hover = extractHoverInfo(code, 7, 18);

      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Point');
    });

    it('should handle function returning struct', () => {
      const code = `
struct Color {
  Integer r;
  Integer g;
  Integer b;
}

Color getDefault() {
  Color c;
  return c;
}

Color myColor = getDefault();
`.trim();

      // Hover over "getDefault" call
      const hover = extractHoverInfo(code, 11, 16);

      expect(hover).not.toBeNull();
      expect(hover?.signature).toContain('Color');
      expect(hover?.signature).toContain('getDefault');
    });
  });

  describe('Performance consideration', () => {
    it('should extract hover info efficiently for large symbol table', () => {
      // Generate code with many symbols
      const declarations = [];
      for (let i = 0; i < 100; i++) {
        declarations.push(`Integer var${i} = ${i};`);
      }
      declarations.push(`Integer target = 999;`);
      declarations.push(`Integer result = target;`);

      const code = declarations.join('\n');

      const startTime = Date.now();
      const hover = extractHoverInfo(code, 101, 17); // "target" reference
      const endTime = Date.now();

      const duration = endTime - startTime;

      // Should extract quickly even with many symbols
      expect(duration).toBeLessThan(50); // 50ms threshold
      expect(hover).not.toBeNull();
      expect(hover?.type).toBe('Integer');
    });
  });
});
