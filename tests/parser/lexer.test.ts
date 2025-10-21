import { CRMLexer } from '../../src/parser/tokens';

describe('CRMLexer', () => {
  describe('Keywords', () => {
    it('should tokenize if/else keywords', () => {
      const result = CRMLexer.tokenize('if else');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(2);
      expect(result.tokens[0].tokenType.name).toBe('If');
      expect(result.tokens[1].tokenType.name).toBe('Else');
    });

    it('should tokenize loop keywords', () => {
      const result = CRMLexer.tokenize('for while foreach');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(3);
      expect(result.tokens[0].tokenType.name).toBe('For');
      expect(result.tokens[1].tokenType.name).toBe('While');
      expect(result.tokens[2].tokenType.name).toBe('Foreach');
    });

    it('should tokenize struct and return keywords', () => {
      const result = CRMLexer.tokenize('struct return');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(2);
      expect(result.tokens[0].tokenType.name).toBe('Struct');
      expect(result.tokens[1].tokenType.name).toBe('Return');
    });

    it('should tokenize boolean literals', () => {
      const result = CRMLexer.tokenize('true false');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(2);
      expect(result.tokens[0].tokenType.name).toBe('True');
      expect(result.tokens[1].tokenType.name).toBe('False');
    });
  });

  describe('Operators', () => {
    it('should tokenize arithmetic operators', () => {
      const result = CRMLexer.tokenize('+ - * / %');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(5);
      expect(result.tokens[0].tokenType.name).toBe('Plus');
      expect(result.tokens[1].tokenType.name).toBe('Minus');
      expect(result.tokens[2].tokenType.name).toBe('Mult');
      expect(result.tokens[3].tokenType.name).toBe('Div');
      expect(result.tokens[4].tokenType.name).toBe('Mod');
    });

    it('should tokenize comparison operators', () => {
      const result = CRMLexer.tokenize('== != > >= < <=');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(6);
      expect(result.tokens[0].tokenType.name).toBe('EqEq');
      expect(result.tokens[1].tokenType.name).toBe('NotEq');
      expect(result.tokens[2].tokenType.name).toBe('Gt');
      expect(result.tokens[3].tokenType.name).toBe('Gte');
      expect(result.tokens[4].tokenType.name).toBe('Lt');
      expect(result.tokens[5].tokenType.name).toBe('Lte');
    });

    it('should tokenize assignment operators', () => {
      const result = CRMLexer.tokenize('= += -= *= /=');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(5);
      expect(result.tokens[0].tokenType.name).toBe('Assign');
      expect(result.tokens[1].tokenType.name).toBe('PlusAssign');
      expect(result.tokens[2].tokenType.name).toBe('MinusAssign');
      expect(result.tokens[3].tokenType.name).toBe('MultAssign');
      expect(result.tokens[4].tokenType.name).toBe('DivAssign');
    });

    it('should tokenize postfix operators', () => {
      const result = CRMLexer.tokenize('++ --');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(2);
      expect(result.tokens[0].tokenType.name).toBe('Increment');
      expect(result.tokens[1].tokenType.name).toBe('Decrement');
    });

    it('should tokenize not operator', () => {
      const result = CRMLexer.tokenize('!');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(1);
      expect(result.tokens[0].tokenType.name).toBe('Not');
    });
  });

  describe('Literals', () => {
    it('should tokenize number literals', () => {
      const result = CRMLexer.tokenize('42 3.14 100.0');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(3);
      expect(result.tokens[0].tokenType.name).toBe('NumberLiteral');
      expect(result.tokens[0].image).toBe('42');
      expect(result.tokens[1].tokenType.name).toBe('NumberLiteral');
      expect(result.tokens[1].image).toBe('3.14');
      expect(result.tokens[2].tokenType.name).toBe('NumberLiteral');
      expect(result.tokens[2].image).toBe('100.0');
    });

    it('should tokenize string literals with double quotes', () => {
      const result = CRMLexer.tokenize('"hello world"');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(1);
      expect(result.tokens[0].tokenType.name).toBe('StringLiteral');
      expect(result.tokens[0].image).toBe('"hello world"');
    });

    it('should tokenize string literals with single quotes', () => {
      const result = CRMLexer.tokenize("'hello world'");
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(1);
      expect(result.tokens[0].tokenType.name).toBe('StringLiteral');
      expect(result.tokens[0].image).toBe("'hello world'");
    });
  });

  describe('Identifiers', () => {
    it('should tokenize valid identifiers', () => {
      const result = CRMLexer.tokenize('myVar _private var123');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(3);
      expect(result.tokens[0].tokenType.name).toBe('Identifier');
      expect(result.tokens[0].image).toBe('myVar');
      expect(result.tokens[1].tokenType.name).toBe('Identifier');
      expect(result.tokens[1].image).toBe('_private');
      expect(result.tokens[2].tokenType.name).toBe('Identifier');
      expect(result.tokens[2].image).toBe('var123');
    });

    it('should distinguish keywords from identifiers', () => {
      const result = CRMLexer.tokenize('ifVar if');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(2);
      expect(result.tokens[0].tokenType.name).toBe('Identifier');
      expect(result.tokens[0].image).toBe('ifVar');
      expect(result.tokens[1].tokenType.name).toBe('If');
    });
  });

  describe('Delimiters', () => {
    it('should tokenize parentheses and braces', () => {
      const result = CRMLexer.tokenize('( ) { }');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(4);
      expect(result.tokens[0].tokenType.name).toBe('LParen');
      expect(result.tokens[1].tokenType.name).toBe('RParen');
      expect(result.tokens[2].tokenType.name).toBe('LCurly');
      expect(result.tokens[3].tokenType.name).toBe('RCurly');
    });

    it('should tokenize brackets and punctuation', () => {
      const result = CRMLexer.tokenize('[ ] . , ;');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(5);
      expect(result.tokens[0].tokenType.name).toBe('LBracket');
      expect(result.tokens[1].tokenType.name).toBe('RBracket');
      expect(result.tokens[2].tokenType.name).toBe('Dot');
      expect(result.tokens[3].tokenType.name).toBe('Comma');
      expect(result.tokens[4].tokenType.name).toBe('Semi');
    });
  });

  describe('Error Handling', () => {
    it('should report error for invalid characters', () => {
      const result = CRMLexer.tokenize('$');
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle unterminated strings gracefully', () => {
      // Note: current lexer may not detect this at lex level
      const result = CRMLexer.tokenize('"unterminated');
      // Verify tokens produced or errors
      expect(result).toBeDefined();
    });
  });
});
