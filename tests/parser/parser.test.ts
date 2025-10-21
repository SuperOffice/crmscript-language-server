import { parse, parserInstance } from '../../src/parser/parser';
import { CRMLexer } from '../../src/parser/tokens';

describe('CRMParser', () => {
  afterEach(() => {
    // Clear parser state
    parserInstance.input = [];
  });

  describe('Basic Statements', () => {
    it('should parse empty program', () => {
      const tokens = CRMLexer.tokenize('').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse return statement with value', () => {
      const tokens = CRMLexer.tokenize('return 42;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse return statement without value', () => {
      const tokens = CRMLexer.tokenize('return;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse variable declaration', () => {
      const tokens = CRMLexer.tokenize('Integer x;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse variable declaration with initialization', () => {
      const tokens = CRMLexer.tokenize('String name = "test";').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse assignment statement', () => {
      const tokens = CRMLexer.tokenize('x = 10;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse compound assignment', () => {
      const tokens = CRMLexer.tokenize('x += 5;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Function Definitions', () => {
    it('should parse function with no parameters', () => {
      const tokens = CRMLexer.tokenize('Integer getValue() { return 0; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse function with single parameter', () => {
      const tokens = CRMLexer.tokenize('String greet(String name) { return name; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse function with multiple parameters', () => {
      const tokens = CRMLexer.tokenize('Integer add(Integer a, Integer b) { return a + b; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Control Flow', () => {
    it('should parse if statement', () => {
      const tokens = CRMLexer.tokenize('if (x > 0) { return true; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse if-else statement', () => {
      const tokens = CRMLexer.tokenize('if (x > 0) { return 1; } else { return 0; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse while loop', () => {
      const tokens = CRMLexer.tokenize('while (i < 10) { i++; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse for loop', () => {
      const tokens = CRMLexer.tokenize('for (i = 0; i < 10; i++) { x = x + 1; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse foreach loop', () => {
      const tokens = CRMLexer.tokenize('foreach (Integer item in items) { total = total + item; }').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Struct Definitions', () => {
    it('should parse empty struct', () => {
      const tokens = CRMLexer.tokenize('struct { };').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse struct with variables', () => {
      const tokens = CRMLexer.tokenize('struct { Integer x; String name; };').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse struct with function', () => {
      const tokens = CRMLexer.tokenize('struct { Integer getValue() { return 42; } };').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Expressions', () => {
    it('should parse arithmetic expressions', () => {
      const tokens = CRMLexer.tokenize('x = 1 + 2 * 3;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse comparison expressions', () => {
      const tokens = CRMLexer.tokenize('result = x > 10;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse equality expressions', () => {
      const tokens = CRMLexer.tokenize('result = x == y;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse negation', () => {
      const tokens = CRMLexer.tokenize('result = !flag;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse parenthesized expressions', () => {
      const tokens = CRMLexer.tokenize('x = (a + b) * c;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Function Calls', () => {
    it('should parse function call with no arguments', () => {
      const tokens = CRMLexer.tokenize('getValue();').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse function call with single argument', () => {
      const tokens = CRMLexer.tokenize('print("hello");').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse function call with multiple arguments', () => {
      const tokens = CRMLexer.tokenize('add(1, 2);').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse chained method calls', () => {
      const tokens = CRMLexer.tokenize('obj.getValue().toString();').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Array Support', () => {
    it('should parse array type declaration', () => {
      const tokens = CRMLexer.tokenize('Integer[] arr;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse multi-dimensional array', () => {
      const tokens = CRMLexer.tokenize('String[][] matrix;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse sized array declaration', () => {
      const tokens = CRMLexer.tokenize('Integer[10] fixedArray;').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse array element access', () => {
      const tokens = CRMLexer.tokenize('x = arr[0];').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Pre-compile Directives', () => {
    it('should parse hash directive', () => {
      const tokens = CRMLexer.tokenize('#include("lib.crm");').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse include statement', () => {
      const tokens = CRMLexer.tokenize('include "mylib.crm";').tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });

  describe('Error Recovery', () => {
    it('should recover from missing semicolon', () => {
      const tokens = CRMLexer.tokenize('Integer x return 42;').tokens;
      const cst = parse(tokens);
      // Parser should have errors but still produce CST
      expect(cst).toBeDefined();
      expect(parserInstance.errors.length).toBeGreaterThan(0);
    });

    it('should recover from missing closing brace', () => {
      const tokens = CRMLexer.tokenize('if (true) { x = 1; return;').tokens;
      const cst = parse(tokens);
      expect(cst).toBeDefined();
      // Errors expected
      expect(parserInstance.errors.length).toBeGreaterThan(0);
    });
  });

  describe('Complex Programs', () => {
    it('should parse program with multiple functions', () => {
      const code = `
        Integer add(Integer a, Integer b) {
          return a + b;
        }
        
        Integer multiply(Integer a, Integer b) {
          return a * b;
        }
      `;
      const tokens = CRMLexer.tokenize(code).tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });

    it('should parse nested control structures', () => {
      const code = `
        for (i = 0; i < 10; i++) {
          if (i % 2 == 0) {
            result = result + i;
          } else {
            result = result - i;
          }
        }
      `;
      const tokens = CRMLexer.tokenize(code).tokens;
      const cst = parse(tokens);
      expect(parserInstance.errors).toHaveLength(0);
      expect(cst).toBeDefined();
    });
  });
});
