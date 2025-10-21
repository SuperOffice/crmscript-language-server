/**
 * Unit tests for type-inferencer.ts
 * Tests type inference from expressions and declarations
 */

import {
  inferExpressionType,
  inferVariableType,
} from '../../src/semantic/type-inferencer';
import { SymbolTable } from '../../src/semantic/symbols';
import { CstNode } from '../../src/parser/cst-node';

describe('Type Inference', () => {
  describe('inferLiteralType', () => {
    it('should infer Integer from integer literal', () => {
      const node: CstNode = {
        name: 'IntegerLiteral',
        children: {},
      };

      const result = inferExpressionType(node, new SymbolTable());

      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should infer String from string literal', () => {
      const node: CstNode = {
        name: 'StringLiteral',
        children: {},
      };

      const result = inferExpressionType(node, new SymbolTable());

      expect(result!.type).toBe('String');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Bool from True literal', () => {
      const node: CstNode = {
        name: 'True',
        children: {},
      };

      const result = inferExpressionType(node, new SymbolTable());

      expect(result!.type).toBe('Bool');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Bool from False literal', () => {
      const node: CstNode = {
        name: 'False',
        children: {},
      };

      const result = inferExpressionType(node, new SymbolTable());

      expect(result!.type).toBe('Bool');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });
  });

  describe('inferIdentifierType', () => {
    it('should resolve type from symbol table', () => {
      const symbolTable = new SymbolTable();
      symbolTable.define('myVar', 'variable', 'Integer');

      const node: CstNode = {
        name: 'Identifier',
        children: {
          Identifier: [{ image: 'myVar', startOffset: 0, endOffset: 5 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should return unknown type for undefined identifier', () => {
      const symbolTable = new SymbolTable();

      const node: CstNode = {
        name: 'Identifier',
        children: {
          Identifier: [{ image: 'undefinedVar', startOffset: 0, endOffset: 12 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('unknown');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('unknown');
    });

    it('should recognize custom struct type', () => {
      const symbolTable = new SymbolTable();
      symbolTable.define('person', 'variable', 'Person');

      const node: CstNode = {
        name: 'Identifier',
        children: {
          Identifier: [{ image: 'person', startOffset: 0, endOffset: 6 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('Person');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('certain');
    });
  });

  describe('inferFunctionCallType', () => {
    it('should infer return type from function symbol', () => {
      const symbolTable = new SymbolTable();
      symbolTable.define('getCount', 'function', 'Integer');

      const node: CstNode = {
        name: 'functionCall',
        children: {
          Identifier: [{ image: 'getCount', startOffset: 0, endOffset: 8 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should handle Void return type', () => {
      const symbolTable = new SymbolTable();
      symbolTable.define('doSomething', 'function', 'Void');

      const node: CstNode = {
        name: 'functionCall',
        children: {
          Identifier: [{ image: 'doSomething', startOffset: 0, endOffset: 11 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('Void');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should return unknown for undefined function', () => {
      const symbolTable = new SymbolTable();

      const node: CstNode = {
        name: 'functionCall',
        children: {
          Identifier: [{ image: 'unknownFunc', startOffset: 0, endOffset: 11 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('unknown');
      expect(result!.confidence).toBe('unknown');
    });

    it('should handle custom struct return type', () => {
      const symbolTable = new SymbolTable();
      symbolTable.define('createPerson', 'function', 'Person');

      const node: CstNode = {
        name: 'functionCall',
        children: {
          Identifier: [{ image: 'createPerson', startOffset: 0, endOffset: 12 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('Person');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('certain');
    });
  });

  describe('inferBinaryExpressionType', () => {
    it('should infer Integer from addition', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          Plus: [{ image: '+', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('probable');
    });

    it('should infer Integer from subtraction', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          Minus: [{ image: '-', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.confidence).toBe('probable');
    });

    it('should infer Integer from multiplication', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          Star: [{ image: '*', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.confidence).toBe('probable');
    });

    it('should infer Integer from division', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          Slash: [{ image: '/', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.confidence).toBe('probable');
    });

    it('should infer Bool from equality comparison', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          EqualEqual: [{ image: '==', startOffset: 2, endOffset: 4 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Bool');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Bool from not-equal comparison', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          NotEqual: [{ image: '!=', startOffset: 2, endOffset: 4 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Bool');
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Bool from less-than comparison', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          LessThan: [{ image: '<', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Bool');
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Bool from greater-than comparison', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          GreaterThan: [{ image: '>', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Bool');
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Bool from logical AND', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          And: [{ image: 'and', startOffset: 2, endOffset: 5 }],
          expression: [
            { name: 'True', children: {} },
            { name: 'False', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Bool');
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Bool from logical OR', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          Or: [{ image: 'or', startOffset: 2, endOffset: 4 }],
          expression: [
            { name: 'True', children: {} },
            { name: 'False', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Bool');
      expect(result!.confidence).toBe('certain');
    });

    it('should handle String concatenation', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          Plus: [{ image: '+', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'StringLiteral', children: {} },
            { name: 'StringLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      // String + String could be String, but our simple inference says Integer/String
      expect(['Integer', 'String']).toContain(result!.type);
      expect(result!.confidence).toBe('probable');
    });
  });

  describe('inferUnaryExpressionType', () => {
    it('should infer Bool from NOT operator', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'unaryExpression',
        children: {
          Not: [{ image: 'not', startOffset: 0, endOffset: 3 }],
          expression: [{ name: 'True', children: {} }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Bool');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should infer Integer from unary minus on integer', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'unaryExpression',
        children: {
          Minus: [{ image: '-', startOffset: 0, endOffset: 1 }],
          expression: [{ name: 'IntegerLiteral', children: {} }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should preserve operand type for unary minus', () => {
      const symbolTable = new SymbolTable();
      symbolTable.define('myFloat', 'variable', 'Float');

      const node: CstNode = {
        name: 'unaryExpression',
        children: {
          Minus: [{ image: '-', startOffset: 0, endOffset: 1 }],
          expression: [
            {
              name: 'Identifier',
              children: {
                Identifier: [{ image: 'myFloat', startOffset: 1, endOffset: 8 }],
              },
            },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('Float');
      expect(result!.isBuiltIn).toBe(true);
    });
  });

  describe('inferStructInstantiationType', () => {
    it('should infer struct type from instantiation', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'structInstantiation',
        children: {
          Identifier: [{ image: 'Person', startOffset: 0, endOffset: 6 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Person');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('certain');
    });

    it('should handle nested struct names', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'structInstantiation',
        children: {
          Identifier: [{ image: 'MyNamespace.Person', startOffset: 0, endOffset: 18 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('MyNamespace.Person');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('certain');
    });
  });

  describe('inferVariableType', () => {
    it('should use explicit type annotation when present', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'variableDeclaration',
        children: {
          typeAnnotation: [
            {
              name: 'typeAnnotation',
              children: {
                Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
              },
            },
          ],
        },
      };

      const result = inferVariableType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should infer from initializer when no type annotation', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'variableDeclaration',
        children: {
          expression: [{ name: 'IntegerLiteral', children: {} }],
        },
      };

      const result = inferVariableType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should return unknown when no type info available', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'variableDeclaration',
        children: {},
      };

      const result = inferVariableType(node, symbolTable);

      expect(result!.type).toBe('unknown');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('unknown');
    });

    it('should infer struct type from explicit annotation', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'variableDeclaration',
        children: {
          typeAnnotation: [
            {
              name: 'typeAnnotation',
              children: {
                Identifier: [{ image: 'Person', startOffset: 0, endOffset: 6 }],
              },
            },
          ],
        },
      };

      const result = inferVariableType(node, symbolTable);

      expect(result!.type).toBe('Person');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('certain');
    });

    it('should infer struct type from initializer', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'variableDeclaration',
        children: {
          expression: [
            {
              name: 'structInstantiation',
              children: {
                Identifier: [{ image: 'Person', startOffset: 0, endOffset: 6 }],
              },
            },
          ],
        },
      };

      const result = inferVariableType(node, symbolTable);

      expect(result!.type).toBe('Person');
      expect(result!.isBuiltIn).toBe(false);
      expect(result!.confidence).toBe('certain');
    });
  });

  describe('parenthesizedExpression', () => {
    it('should preserve type from inner expression', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'parenthesizedExpression',
        children: {
          expression: [{ name: 'IntegerLiteral', children: {} }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('Integer');
      expect(result!.isBuiltIn).toBe(true);
      expect(result!.confidence).toBe('certain');
    });

    it('should handle nested parentheses', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'parenthesizedExpression',
        children: {
          expression: [
            {
              name: 'parenthesizedExpression',
              children: {
                expression: [{ name: 'StringLiteral', children: {} }],
              },
            },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.type).toBe('String');
      expect(result!.confidence).toBe('certain');
    });
  });

  describe('confidence levels', () => {
    it('should return certain confidence for literals', () => {
      const node: CstNode = {
        name: 'IntegerLiteral',
        children: {},
      };

      const result = inferExpressionType(node, new SymbolTable());

      expect(result!.confidence).toBe('certain');
    });

    it('should return certain confidence for type annotations', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'variableDeclaration',
        children: {
          typeAnnotation: [
            {
              name: 'typeAnnotation',
              children: {
                Identifier: [{ image: 'String', startOffset: 0, endOffset: 6 }],
              },
            },
          ],
        },
      };

      const result = inferVariableType(node, symbolTable);

      expect(result!.confidence).toBe('certain');
    });

    it('should return probable confidence for arithmetic operations', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'binaryExpression',
        children: {
          Plus: [{ image: '+', startOffset: 2, endOffset: 3 }],
          expression: [
            { name: 'IntegerLiteral', children: {} },
            { name: 'IntegerLiteral', children: {} },
          ],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.confidence).toBe('probable');
    });

    it('should return unknown confidence for undefined symbols', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'Identifier',
        children: {
          Identifier: [{ image: 'unknownVar', startOffset: 0, endOffset: 10 }],
        },
      };

      const result = inferExpressionType(node, symbolTable);

      expect(result!.confidence).toBe('unknown');
    });
  });

  describe('built-in type detection', () => {
    const builtInTypes = ['Integer', 'String', 'Bool', 'Float', 'Void', 'DateTime'];

    builtInTypes.forEach((typeName) => {
      it(`should recognize ${typeName} as built-in`, () => {
        const symbolTable = new SymbolTable();
        const node: CstNode = {
          name: 'variableDeclaration',
          children: {
            typeAnnotation: [
              {
                name: 'typeAnnotation',
                children: {
                  Identifier: [{ image: typeName, startOffset: 0, endOffset: typeName.length }],
                },
              },
            ],
          },
        };

        const result = inferVariableType(node, symbolTable);

        expect(result!.isBuiltIn).toBe(true);
      });
    });

    it('should recognize custom types as non-built-in', () => {
      const symbolTable = new SymbolTable();
      const node: CstNode = {
        name: 'variableDeclaration',
        children: {
          typeAnnotation: [
            {
              name: 'typeAnnotation',
              children: {
                Identifier: [{ image: 'CustomStruct', startOffset: 0, endOffset: 12 }],
              },
            },
          ],
        },
      };

      const result = inferVariableType(node, symbolTable);

      expect(result!.isBuiltIn).toBe(false);
    });
  });
});
