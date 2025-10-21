/**
 * Unit tests for signature-extractor.ts
 * Tests extraction of function signatures for hover display
 */

import {
  extractFunctionSignature,
  extractMethodSignature,
  extractConstructorSignature,
  formatSignatureForHover,
  extractParameterNames,
  extractParameterTypes,
  hasParameters,
  getParameterCount,
  FunctionSignature,
} from '../../src/semantic/signature-extractor';
import { CstNode } from '../../src/parser/cst-node';

describe('Signature Extraction', () => {
  describe('extractFunctionSignature', () => {
    it('should extract signature from simple function with no parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          Identifier: [{ image: 'doSomething', startOffset: 5, endOffset: 16 }],
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'Void', startOffset: 0, endOffset: 4 }],
              },
            },
          ],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).not.toBeNull();
      expect(result!.name).toBe('doSomething');
      expect(result!.returnType).toBe('Void');
      expect(result!.parameters).toEqual([]);
      expect(result!.rawSignature).toBe('Void doSomething()');
    });

    it('should extract signature from function with single parameter', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          Identifier: [{ image: 'square', startOffset: 8, endOffset: 14 }],
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
              },
            },
          ],
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'x', startOffset: 8, endOffset: 9 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).not.toBeNull();
      expect(result!.name).toBe('square');
      expect(result!.returnType).toBe('Integer');
      expect(result!.parameters).toHaveLength(1);
      expect(result!.parameters[0]).toEqual({ name: 'x', type: 'Integer' });
      expect(result!.rawSignature).toBe('Integer square(Integer x)');
    });

    it('should extract signature from function with multiple parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          Identifier: [{ image: 'add', startOffset: 8, endOffset: 11 }],
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
              },
            },
          ],
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'a', startOffset: 8, endOffset: 9 }],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'b', startOffset: 8, endOffset: 9 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).not.toBeNull();
      expect(result!.name).toBe('add');
      expect(result!.returnType).toBe('Integer');
      expect(result!.parameters).toHaveLength(2);
      expect(result!.parameters[0]).toEqual({ name: 'a', type: 'Integer' });
      expect(result!.parameters[1]).toEqual({ name: 'b', type: 'Integer' });
      expect(result!.rawSignature).toBe('Integer add(Integer a, Integer b)');
    });

    it('should extract signature with custom struct type', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          Identifier: [{ image: 'createPerson', startOffset: 7, endOffset: 19 }],
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'Person', startOffset: 0, endOffset: 6 }],
              },
            },
          ],
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'String', startOffset: 0, endOffset: 6 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'name', startOffset: 7, endOffset: 11 }],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'age', startOffset: 8, endOffset: 11 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).not.toBeNull();
      expect(result!.name).toBe('createPerson');
      expect(result!.returnType).toBe('Person');
      expect(result!.parameters).toHaveLength(2);
      expect(result!.parameters[0]).toEqual({ name: 'name', type: 'String' });
      expect(result!.parameters[1]).toEqual({ name: 'age', type: 'Integer' });
      expect(result!.rawSignature).toBe('Person createPerson(String name, Integer age)');
    });

    it('should handle missing function name', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'Void', startOffset: 0, endOffset: 4 }],
              },
            },
          ],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).toBeNull();
    });

    it('should handle missing return type', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          Identifier: [{ image: 'myFunc', startOffset: 0, endOffset: 6 }],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe('void');
    });
  });

  describe('extractMethodSignature', () => {
    it('should extract method signature same as function', () => {
      const node: CstNode = {
        name: 'methodDeclaration',
        children: {
          Identifier: [{ image: 'getName', startOffset: 7, endOffset: 14 }],
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'String', startOffset: 0, endOffset: 6 }],
              },
            },
          ],
        },
      };

      const result = extractMethodSignature(node);

      expect(result).not.toBeNull();
      expect(result!.name).toBe('getName');
      expect(result!.returnType).toBe('String');
      expect(result!.rawSignature).toBe('String getName()');
    });
  });

  describe('extractConstructorSignature', () => {
    it('should extract constructor signature with struct name as return type', () => {
      const node: CstNode = {
        name: 'constructorDeclaration',
        children: {
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'String', startOffset: 0, endOffset: 6 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'name', startOffset: 7, endOffset: 11 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractConstructorSignature(node, 'Person');

      expect(result).not.toBeNull();
      expect(result!.name).toBe('Person');
      expect(result!.returnType).toBe('Person');
      expect(result!.parameters).toHaveLength(1);
      expect(result!.parameters[0]).toEqual({ name: 'name', type: 'String' });
      expect(result!.rawSignature).toBe('Person Person(String name)');
    });

    it('should handle constructor with no parameters', () => {
      const node: CstNode = {
        name: 'constructorDeclaration',
        children: {},
      };

      const result = extractConstructorSignature(node, 'MyClass');

      expect(result).not.toBeNull();
      expect(result!.name).toBe('MyClass');
      expect(result!.returnType).toBe('MyClass');
      expect(result!.parameters).toEqual([]);
      expect(result!.rawSignature).toBe('MyClass MyClass()');
    });
  });

  describe('formatSignatureForHover', () => {
    it('should format signature with markdown code block', () => {
      const signature: FunctionSignature = {
        name: 'add',
        returnType: 'Integer',
        parameters: [
          { name: 'a', type: 'Integer' },
          { name: 'b', type: 'Integer' },
        ],
        rawSignature: 'Integer add(Integer a, Integer b)',
      };

      const result = formatSignatureForHover(signature);

      expect(result).toBe('```crmscript\nInteger add(Integer a, Integer b)\n```');
    });

    it('should format signature with no parameters', () => {
      const signature: FunctionSignature = {
        name: 'doSomething',
        returnType: 'Void',
        parameters: [],
        rawSignature: 'Void doSomething()',
      };

      const result = formatSignatureForHover(signature);

      expect(result).toBe('```crmscript\nVoid doSomething()\n```');
    });

    it('should format signature with custom struct types', () => {
      const signature: FunctionSignature = {
        name: 'processPerson',
        returnType: 'Bool',
        parameters: [{ name: 'person', type: 'Person' }],
        rawSignature: 'Bool processPerson(Person person)',
      };

      const result = formatSignatureForHover(signature);

      expect(result).toBe('```crmscript\nBool processPerson(Person person)\n```');
    });
  });

  describe('extractParameterNames', () => {
    it('should extract names from multiple parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      Identifier: [{ image: 'firstName', startOffset: 8, endOffset: 17 }],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      Identifier: [{ image: 'lastName', startOffset: 8, endOffset: 16 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractParameterNames(node);

      expect(result).toEqual(['firstName', 'lastName']);
    });

    it('should return empty array for no parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {},
      };

      const result = extractParameterNames(node);

      expect(result).toEqual([]);
    });
  });

  describe('extractParameterTypes', () => {
    it('should extract types from multiple parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'String', startOffset: 0, endOffset: 6 }],
                          },
                        },
                      ],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractParameterTypes(node);

      expect(result).toEqual(['String', 'Integer']);
    });

    it('should return empty array for no parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {},
      };

      const result = extractParameterTypes(node);

      expect(result).toEqual([]);
    });

    it('should handle missing type annotations', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      Identifier: [{ image: 'x', startOffset: 0, endOffset: 1 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractParameterTypes(node);

      expect(result).toEqual(['unknown']);
    });
  });

  describe('hasParameters', () => {
    it('should return true for function with parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      Identifier: [{ image: 'x', startOffset: 0, endOffset: 1 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = hasParameters(node);

      expect(result).toBe(true);
    });

    it('should return false for function with no parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {},
      };

      const result = hasParameters(node);

      expect(result).toBe(false);
    });

    it('should return false for empty parameter list', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          parameterList: [
            {
              name: 'parameterList',
              children: {},
            },
          ],
        },
      };

      const result = hasParameters(node);

      expect(result).toBe(false);
    });
  });

  describe('getParameterCount', () => {
    it('should return count of parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      Identifier: [{ image: 'a', startOffset: 0, endOffset: 1 }],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      Identifier: [{ image: 'b', startOffset: 0, endOffset: 1 }],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      Identifier: [{ image: 'c', startOffset: 0, endOffset: 1 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = getParameterCount(node);

      expect(result).toBe(3);
    });

    it('should return 0 for no parameters', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {},
      };

      const result = getParameterCount(node);

      expect(result).toBe(0);
    });
  });

  describe('edge cases', () => {
    it('should handle function with many parameters', () => {
      const parameters = [];
      for (let i = 0; i < 10; i++) {
        parameters.push({
          name: 'parameter',
          children: {
            type: [
              {
                name: 'typeReference',
                children: {
                  Identifier: [{ image: 'Integer', startOffset: 0, endOffset: 7 }],
                },
              },
            ],
            Identifier: [{ image: `param${i}`, startOffset: 8, endOffset: 14 }],
          },
        });
      }

      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          Identifier: [{ image: 'manyParams', startOffset: 8, endOffset: 18 }],
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'Void', startOffset: 0, endOffset: 4 }],
              },
            },
          ],
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: parameters,
              },
            },
          ],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).not.toBeNull();
      expect(result!.parameters).toHaveLength(10);
      expect(getParameterCount(node)).toBe(10);
    });

    it('should handle function with mixed built-in and custom types', () => {
      const node: CstNode = {
        name: 'functionDeclaration',
        children: {
          Identifier: [{ image: 'process', startOffset: 0, endOffset: 7 }],
          returnType: [
            {
              name: 'typeReference',
              children: {
                Identifier: [{ image: 'Result', startOffset: 0, endOffset: 6 }],
              },
            },
          ],
          parameterList: [
            {
              name: 'parameterList',
              children: {
                parameter: [
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'String', startOffset: 0, endOffset: 6 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'id', startOffset: 7, endOffset: 9 }],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'CustomType', startOffset: 0, endOffset: 10 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'data', startOffset: 11, endOffset: 15 }],
                    },
                  },
                  {
                    name: 'parameter',
                    children: {
                      type: [
                        {
                          name: 'typeReference',
                          children: {
                            Identifier: [{ image: 'Bool', startOffset: 0, endOffset: 4 }],
                          },
                        },
                      ],
                      Identifier: [{ image: 'flag', startOffset: 5, endOffset: 9 }],
                    },
                  },
                ],
              },
            },
          ],
        },
      };

      const result = extractFunctionSignature(node);

      expect(result).not.toBeNull();
      expect(result!.name).toBe('process');
      expect(result!.returnType).toBe('Result');
      expect(result!.parameters).toHaveLength(3);
      expect(result!.parameters[0]).toEqual({ name: 'id', type: 'String' });
      expect(result!.parameters[1]).toEqual({ name: 'data', type: 'CustomType' });
      expect(result!.parameters[2]).toEqual({ name: 'flag', type: 'Bool' });
      expect(result!.rawSignature).toBe(
        'Result process(String id, CustomType data, Bool flag)'
      );
    });
  });
});
