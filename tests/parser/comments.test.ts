import { CRMParser } from '../../src/parser/parser';
import { CRMLexer } from '../../src/parser/tokens';

describe('Comment handling', () => {
  it('should parse code with line comments', () => {
    const code = `// This is a line comment
Integer x = 42; // end of line comment`;
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    expect(cst).toBeDefined();
  });

  it('should parse code with block comments', () => {
    const code = `/* 
   This is a block comment
   spanning multiple lines
*/
void test() {
    return;
}`;
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    expect(cst).toBeDefined();
  });

  it('should parse mixed comments and code', () => {
    const code = `// Top comment
/* Block comment */
Integer x = 42; // Line comment
void test() {
    // Function comment
    return;
}`;
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    expect(cst).toBeDefined();
  });

  it('should handle comments at end of file', () => {
    const code = `Integer x = 42;
// Missing closing brace - should show error`;
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    // Should parse successfully - the comment at EOF should not cause parsing errors
    expect(parser.errors).toHaveLength(0);
    expect(cst).toBeDefined();
  });

  it('should handle empty lines and comments', () => {
    const code = `// Comment line 1

// Comment after empty line
Integer x = 42;

// Final comment`;
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    expect(cst).toBeDefined();
  });
});