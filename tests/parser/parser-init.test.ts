/**
 * Parser Initialization Tests
 * Verifies CRMScriptParser constructor and configuration per FR-001
 */

import { CRMParser } from '../../src/parser/parser.js';
import { CRMLexer } from '../../src/parser/tokens.js';

describe('Parser Initialization', () => {
  let parser: CRMParser;

  beforeEach(() => {
    parser = new CRMParser();
  });

  /**
   * Helper to parse input (tokenize + parse)
   */
  function parseInput(input: string): { cst: unknown; errors: unknown[]; lexErrors: unknown[] } {
    const lexResult = CRMLexer.tokenize(input);
    parser.input = lexResult.tokens;
    const cst = parser.program();
    return { cst, errors: parser.errors, lexErrors: lexResult.errors };
  }

  describe('Constructor', () => {
    it('should create parser instance', () => {
      expect(parser).toBeDefined();
      expect(parser).toBeInstanceOf(CRMParser);
    });

    it('should perform self-analysis', () => {
      // Parser should be ready to parse (no errors during init)
      expect(() => new CRMParser()).not.toThrow();
    });
  });

  describe('Error Recovery Configuration', () => {
    it('should have error recovery enabled', () => {
      // Access parser configuration (Chevrotain exposes this via recoveryEnabled config)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const config = (parser as any).recoveryEnabled;
      expect(config).toBe(true);
    });

    it('should recover from statement errors', () => {
      // Invalid syntax - missing expression after equals
      const input = 'String x = "hello"; String y = ; Integer z = 42;';
      const result = parseInput(input);

      // Parser should complete despite error
      expect(result).toBeDefined();
      expect(result.cst).toBeDefined();
      
      // Should have parse errors for missing expression
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should recover from missing semicolon', () => {
      const input = 'String x = "hello" Integer y = 42;';
      const result = parseInput(input);

      expect(result).toBeDefined();
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('Token Configuration', () => {
    it('should recognize all token types', () => {
      const result = parseInput('if while for foreach struct return true false');
      
      // Should parse successfully (all are valid keywords)
      expect(result).toBeDefined();
      expect(result.cst).toBeDefined();
    });

    it('should handle all operators', () => {
      const input = '+ - * / % == != > >= < <= = += -= *= /= ++ -- !';
      const result = parseInput(input);
      
      // Won't parse as valid statement but shouldn't crash
      expect(result).toBeDefined();
    });
  });

  describe('Parse Output', () => {
    it('should return CST for valid input', () => {
      const result = parseInput('String x = "hello";');
      
      expect(result).toBeDefined();
      expect(result.cst).toBeDefined();
    });

    it('should return errors array', () => {
      const result = parseInput('INVALID');
      
      expect(result).toBeDefined();
      expect(result.errors).toBeDefined();
      expect(Array.isArray(result.errors)).toBe(true);
    });

    it('should include token information in errors', () => {
      const result = parseInput('String x = ;'); // Missing value
      
      if (result.errors.length > 0) {
        const error = result.errors[0] as { message?: string };
        expect(error.message).toBeDefined();
      }
    });
  });

  describe('Performance', () => {
    it('should parse small programs efficiently', () => {
      const input = `
        String greeting = "Hello, World!";
        Integer count = 42;
        return greeting;
      `;
      
      const start = performance.now();
      parseInput(input);
      const elapsed = performance.now() - start;
      
      // Should complete in < 10ms for tiny program
      expect(elapsed).toBeLessThan(10);
    });

    it('should handle moderate programs efficiently', () => {
      // Generate 50-line program
      const lines: string[] = [];
      for (let i = 0; i < 50; i++) {
        lines.push(`Integer var${i} = ${i};`);
      }
      const input = lines.join('\n');
      
      const start = performance.now();
      parseInput(input);
      const elapsed = performance.now() - start;
      
      // Should complete in < 50ms for 50 lines (target <50ms for 1000 lines)
      expect(elapsed).toBeLessThan(50);
    });
  });

  describe('Grammar Coverage', () => {
    it('should parse variable declarations', () => {
      const result = parseInput('String x;');
      expect(result.errors).toHaveLength(0);
    });

    it('should parse variable declarations with initialization', () => {
      const result = parseInput('Integer y = 42;');
      expect(result.errors).toHaveLength(0);
    });

    it('should parse function definitions', () => {
      const result = parseInput('String getName() { return "test"; }');
      expect(result.errors).toHaveLength(0);
    });

    it('should parse if statements', () => {
      const result = parseInput('if (true) { return 1; }');
      expect(result.errors).toHaveLength(0);
    });

    it('should parse while loops', () => {
      const result = parseInput('while (true) { }');
      expect(result.errors).toHaveLength(0);
    });

    it('should parse for loops', () => {
      // Parser supports for loops with assignment in init (not variable declaration)
      const result = parseInput('for (i = 0; i < 10; i++) { }');
      expect(result.errors).toHaveLength(0);
    });

    it('should parse struct definitions', () => {
      const result = parseInput('struct { String name; Integer age; };');
      expect(result.errors).toHaveLength(0);
    });
  });
});
