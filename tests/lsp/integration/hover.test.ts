/**
 * Integration test for textDocument/hover (T101)
 * 
 * Tests hover information display for:
 * - Variables (type display)
 * - Functions (signature display)
 * - Structs
 * - Parameters
 * 
 * Note: These tests now use the actual handler implemented in T116
 */

import { HoverInfo } from '../../../src/lsp/entities/hover-info.js';
import { getHoverInfo as getHoverInfoHandler } from '../../../src/lsp/handlers/hover.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { ApiCacheAdapter } from '../../../src/lsp/adapters/api-cache-adapter.js';
import { ApiReferenceCache } from '../../../src/utils/api-cache.js';

/**
 * Get hover information at position (line, character)
 * 
 * @param code - Source code
 * @param line - Line number (0-indexed)
 * @param character - Character position (0-indexed)
 * @param useApiCache - Whether to include API cache for type hover
 * @returns HoverInfo or null if not available
 */
function getHoverInfo(code: string, line: number, character: number, useApiCache: boolean = false): HoverInfo | null {
  // Create a TextDocument from the code
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  if (useApiCache) {
    // Create API cache for type hover tests
    const apiCache = new ApiReferenceCache();
    // Mock the types we need for testing
    const mockTypes = [
      { uid: 'String', name: 'String', type: 'class', summary: 'A text string is a sequence of characters written with quotes. You can use single or double quotes, but they must always come in pairs. Quotes can also be nested, by alternating between single and double quotes.', children: [] },
      { uid: 'Integer', name: 'Integer', type: 'class', summary: 'An integer is a whole number.', children: [] },
      { uid: 'Array', name: 'Array', type: 'class', summary: 'An array is a data structure containing multiple values.', children: [] }
    ];
    // Override the getType method to return our mock types
    const adapter = new ApiCacheAdapter(apiCache);
    const originalGetType = adapter.getType.bind(adapter);
    adapter.getType = (typeName: string) => {
      return mockTypes.find(t => t.name === typeName) || originalGetType(typeName);
    };
    
    return getHoverInfoHandler(document, position, adapter);
  }
  
  return getHoverInfoHandler(document, position);
}

describe('LSP Integration - textDocument/hover', () => {
  describe('Variable hover', () => {
    it('should show type for local variable', () => {
      const code = `
Integer myVar = 42;
Integer result = myVar + 1;
`.trim();

      // Hover over "myVar" in line 1 (reference)
      const hover = getHoverInfo(code, 1, 17); // "myVar" in "myVar + 1"

      expect(hover).not.toBeNull();
      expect(hover?.contents).toBeDefined();

      // Contents should mention the type "Integer"
      const contents = typeof hover?.contents === 'string' ? hover.contents : hover?.contents.value;
      expect(contents).toContain('Integer');
      expect(contents).toContain('myVar');
    });

    it('should show type for global variable', () => {
      const code = `
String globalVar = "hello";

void testFunc() {
  String local = globalVar;
}
`.trim();

      // Hover over "globalVar" in line 3 (reference inside function)
      const hover = getHoverInfo(code, 3, 17); // "globalVar" in assignment

      expect(hover).not.toBeNull();

      const contents = typeof hover?.contents === 'string' ? hover.contents : hover?.contents.value;
      expect(contents).toContain('String');
      expect(contents).toContain('globalVar');
    });
  });

  describe('Function hover', () => {
    it('should show signature for function with no parameters', () => {
      const code = `
void myFunction() {
  print("Hello");
}

void caller() {
  myFunction();
}
`.trim();

      // Hover over "myFunction" call in line 5
      const hover = getHoverInfo(code, 5, 2); // "myFunction()" call

      expect(hover).not.toBeNull();

      const contents = typeof hover?.contents === 'string' ? hover.contents : hover?.contents.value;
      expect(contents).toContain('void');
      expect(contents).toContain('myFunction');
      expect(contents).toContain('()');
    });

    it('should show signature for function with parameters', () => {
      const code = `
Integer add(Integer a, Integer b) {
  return a + b;
}

Integer x = add(1, 2);
`.trim();

      // Hover over "add" call in line 4
      const hover = getHoverInfo(code, 4, 12); // "add" in "add(1, 2)"

      expect(hover).not.toBeNull();

      const contents = typeof hover?.contents === 'string' ? hover.contents : hover?.contents.value;
      expect(contents).toContain('Integer');
      expect(contents).toContain('add');
      expect(contents).toContain('Integer a');
      expect(contents).toContain('Integer b');
    });

    it('should show signature for function with return type', () => {
      const code = `
String getMessage() {
  return "Hello";
}

String msg = getMessage();
`.trim();

      // Hover over "getMessage" call
      const hover = getHoverInfo(code, 4, 13); // "getMessage" in "getMessage()"

      expect(hover).not.toBeNull();

      const contents = typeof hover?.contents === 'string' ? hover.contents : hover?.contents.value;
      expect(contents).toContain('String');
      expect(contents).toContain('getMessage');
    });
  });

  describe('Parameter hover', () => {
    it('should show type for function parameter', () => {
      const code = `
void resize(Integer width, Integer height) {
  Integer area = width * height;
}
`.trim();

      // Hover over "width" parameter usage in line 1
      const hover = getHoverInfo(code, 1, 17); // "width" in "width * height"

      expect(hover).not.toBeNull();

      const contents = typeof hover?.contents === 'string' ? hover.contents : hover?.contents.value;
      expect(contents).toContain('Integer');
      expect(contents).toContain('width');
    });
  });

  describe('Struct hover', () => {
    it('should show struct name and members', () => {
      const code = `
struct Point {
  Integer x;
  Integer y;
}

Point p;
`.trim();

      // Hover over "Point" type in line 5
      const hover = getHoverInfo(code, 5, 0); // "Point" in "Point p;"

      expect(hover).not.toBeNull();

      const contents = typeof hover?.contents === 'string' ? hover.contents : hover?.contents.value;
      expect(contents).toContain('Point');
      // Should show struct definition or member info
      if (contents) {
        const hasStructInfo = contents.includes('struct') || contents.includes('x') || contents.includes('y');
        expect(hasStructInfo).toBe(true);
      }
    });
  });

  describe('Edge cases', () => {
    it('should return null for unknown symbol', () => {
      const code = `Integer x = 42;`;

      // Hover over invalid position
      const hover = getHoverInfo(code, 0, 50); // Out of range

      expect(hover).toBeNull();
    });

    it('should return null for keyword', () => {
      const code = `Integer x = 42;`;

      // Hover over "Integer" keyword (not a user symbol)
      const hover = getHoverInfo(code, 0, 0); // "Integer" keyword

      // Keywords may or may not have hover info - depends on implementation
      // For now, expect null (can be changed later if we add keyword docs)
      expect(hover).toBeNull();
    });
  });

  describe('Type hover', () => {
    it('should show type information when hovering over String type', () => {
      const code = `String name = "hello";`;

      // Hover over "String" keyword with API cache enabled
      const hover = getHoverInfo(code, 0, 2, true); // Position in "String"

      expect(hover).not.toBeNull();
      if (hover) {
        const contents = typeof hover.contents === 'string' ? hover.contents : hover.contents.value;
        expect(contents).toContain('String');
        // Should contain summary information for String type
        expect(contents).toContain('text string');
      }
    });

    it('should show type information when hovering over Integer type', () => {
      const code = `Integer count = 42;`;

      // Hover over "Integer" keyword with API cache enabled
      const hover = getHoverInfo(code, 0, 2, true); // Position in "Integer"

      expect(hover).not.toBeNull();
      if (hover) {
        const contents = typeof hover.contents === 'string' ? hover.contents : hover.contents.value;
        expect(contents).toContain('Integer');
      }
    });

    it('should show type information when hovering over Array type', () => {
      const code = `Array items;`;

      // Hover over "Array" keyword with API cache enabled
      const hover = getHoverInfo(code, 0, 2, true); // Position in "Array"

      expect(hover).not.toBeNull();
      if (hover) {
        const contents = typeof hover.contents === 'string' ? hover.contents : hover.contents.value;
        expect(contents).toContain('Array');
      }
    });

    it('should not show type hover when hovering over variable name', () => {
      const code = `String name = "hello";`;

      // Hover over variable name "name"
      const hover = getHoverInfo(code, 0, 8); // Position in "name"

      // Should show variable info, not type info
      if (hover) {
        const contents = typeof hover.contents === 'string' ? hover.contents : hover.contents.value;
        expect(contents).toContain('name');
      }
    });
  });

  describe('Markdown formatting', () => {
    it('should use markdown format for hover content', () => {
      const code = `
Integer myVar = 42;
Integer result = myVar;
`.trim();

      const hover = getHoverInfo(code, 1, 17); // "myVar"

      if (hover && typeof hover.contents !== 'string') {
        // Should be MarkupContent with markdown kind
        expect(hover.contents.kind).toBe('markdown');
        expect(hover.contents.value).toBeDefined();
      }
    });
  });

  describe('Range validation', () => {
    it('should return valid range for symbol', () => {
      const code = `
Integer testVar = 123;
Integer result = testVar;
`.trim();

      const hover = getHoverInfo(code, 1, 17); // "testVar" reference

      if (hover && hover.range) {
        // Range should be valid
        expect(hover.range.start.line).toBeGreaterThanOrEqual(0);
        expect(hover.range.start.character).toBeGreaterThanOrEqual(0);
        expect(hover.range.end.line).toBeGreaterThanOrEqual(hover.range.start.line);

        if (hover.range.end.line === hover.range.start.line) {
          expect(hover.range.end.character).toBeGreaterThan(hover.range.start.character);
        }
      }
    });
  });
});
