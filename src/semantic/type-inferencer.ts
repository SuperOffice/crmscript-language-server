/**
 * Type Inferencer (T111)
 * 
 * Infers types for variables from their initializer expressions.
 * This enables hover info and type checking for variables without explicit type annotations.
 * 
 * Supports type inference from:
 * - Literals (integer, string, boolean)
 * - Function call return types
 * - Variable references
 * - Binary expressions
 * - Struct instantiation
 */

import { CstNode } from '../parser/cst-node.js';
import { SymbolTable } from './symbols.js';
import { ApiCacheAdapter } from '../lsp/adapters/api-cache-adapter.js';

/**
 * Type information for an expression
 */
export interface InferredType {
  type: string; // Type name (e.g., "Integer", "String", "MyStruct")
  isBuiltIn: boolean; // True for built-in types
  confidence: 'certain' | 'probable' | 'unknown'; // Confidence level
}

/**
 * Infer the type of an expression from its CST node
 * 
 * @param node - CST node representing an expression
 * @param symbolTable - Symbol table for resolving identifiers
 * @param apiCache - Optional API cache for resolving API function types
 * @returns Inferred type information or null if type cannot be inferred
 */
export function inferExpressionType(
  node: CstNode | undefined,
  symbolTable: SymbolTable,
  apiCache?: ApiCacheAdapter
): InferredType | null {
  if (!node) {
    return null;
  }

  // Check if this node contains literal tokens directly
  const literalType = inferFromTokens(node);
  if (literalType) {
    return literalType;
  }

  // Infer from literal node names directly
  if (node.name === 'IntegerLiteral') {
    return { type: 'Integer', isBuiltIn: true, confidence: 'certain' };
  }
  if (node.name === 'StringLiteral') {
    return { type: 'String', isBuiltIn: true, confidence: 'certain' };
  }
  if (node.name === 'True' || node.name === 'False') {
    return { type: 'Bool', isBuiltIn: true, confidence: 'certain' };
  }

  // Infer from primary expression (handles literals at any nesting level)
  if (node.name === 'primaryExpression') {
    return inferFromPrimaryExpression(node, symbolTable, apiCache);
  }

  // Infer from literal
  if (node.name === 'literal' || node.name === 'literalExpression') {
    return inferLiteralType(node);
  }

  // Infer from identifier (variable/function reference)
  if (node.name === 'identifier' || node.name === 'Identifier') {
    return inferIdentifierType(node, symbolTable);
  }

  // Infer from function call
  if (node.name === 'functionCall') {
    return inferFunctionCallType(node, symbolTable, apiCache);
  }

  // Infer from variable or function call (handles getCgiVariables() pattern)
  if (node.name === 'variableOrFunctionCall') {
    return inferVariableOrFunctionCallType(node, symbolTable, apiCache);
  }

  // Infer from member access (method call like obj.method())
  if (node.name === 'memberAccess' || node.name === 'dotAccess') {
    return inferMemberAccessType(node, symbolTable, apiCache);
  }

  // Infer from binary expression
  if (node.name === 'binaryExpression' || node.name === 'additiveExpression' || node.name === 'multiplicativeExpression') {
    return inferBinaryExpressionType(node, symbolTable, apiCache);
  }

  // Infer from unary expression
  if (node.name === 'unaryExpression') {
    return inferUnaryExpressionType(node, symbolTable, apiCache);
  }

  // Infer from parenthesized expression
  if (node.name === 'parenthesizedExpression') {
    const inner = (node.children?.expression?.[0] as CstNode | undefined);
    return inferExpressionType(inner, symbolTable, apiCache);
  }

  // Infer from struct instantiation
  if (node.name === 'structInstantiation') {
    return inferStructInstantiationType(node);
  }

  // For expression nodes, try to infer from first child
  if (node.name && node.name.includes('Expression')) {
    const children = node.children;
    if (children) {
      for (const key in children) {
        if (Array.isArray(children[key]) && children[key].length > 0) {
          const childResult = inferExpressionType(children[key][0] as CstNode, symbolTable);
          if (childResult) {
            return childResult;
          }
        }
      }
    }
  }

  // Cannot infer type for this node
  return null;
}

/**
 * Infer type from tokens within a node
 */
function inferFromTokens(node: CstNode): InferredType | null {
  if (!node.children) {
    return null;
  }

  // Check for boolean literals
  if (node.children.True) {
    return { type: 'Bool', isBuiltIn: true, confidence: 'certain' };
  }
  if (node.children.False) {
    return { type: 'Bool', isBuiltIn: true, confidence: 'certain' };
  }

  // Check for number literals
  if (node.children.NumberLiteral) {
    const numberToken = node.children.NumberLiteral[0] as { image?: string } | undefined;
    if (numberToken?.image?.includes('.')) {
      return { type: 'Float', isBuiltIn: true, confidence: 'certain' };
    } else {
      return { type: 'Integer', isBuiltIn: true, confidence: 'certain' };
    }
  }

  // Check for integer literals
  if (node.children.IntegerLiteral) {
    return { type: 'Integer', isBuiltIn: true, confidence: 'certain' };
  }

  // Check for string literals
  if (node.children.StringLiteral) {
    return { type: 'String', isBuiltIn: true, confidence: 'certain' };
  }

  return null;
}

/**
 * Infer type from primary expression
 */
function inferFromPrimaryExpression(node: CstNode, symbolTable: SymbolTable, apiCache?: ApiCacheAdapter): InferredType | null {
  // First check for direct tokens
  const tokenType = inferFromTokens(node);
  if (tokenType) {
    return tokenType;
  }

  // Check for identifier
  if (node.children?.Identifier) {
    return inferIdentifierType(node, symbolTable);
  }

  // Check for parenthesized expression
  if (node.children?.LParen) {
    const inner = node.children.expression?.[0] as CstNode | undefined;
    return inferExpressionType(inner, symbolTable, apiCache);
  }

  return null;
}

/**
 * Infer type from a literal value
 */
function inferLiteralType(node: CstNode): InferredType | null {
  // Check for integer literal
  const intLiteral = node.children?.IntegerLiteral?.[0] as { image?: string } | undefined;
  if (intLiteral) {
    return {
      type: 'Integer',
      isBuiltIn: true,
      confidence: 'certain',
    };
  }

  // Check for string literal
  const stringLiteral = node.children?.StringLiteral?.[0] as { image?: string } | undefined;
  if (stringLiteral) {
    return {
      type: 'String',
      isBuiltIn: true,
      confidence: 'certain',
    };
  }

  // Check for boolean literal
  const trueLiteral = node.children?.True?.[0];
  const falseLiteral = node.children?.False?.[0];
  if (trueLiteral || falseLiteral) {
    return {
      type: 'Bool',
      isBuiltIn: true,
      confidence: 'certain',
    };
  }

  return null;
}

/**
 * Infer type from an identifier (variable or function name)
 */
function inferIdentifierType(node: CstNode, symbolTable: SymbolTable): InferredType | null {
  const identifier = node.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!identifier?.image) {
    return null;
  }

  const symbol = symbolTable.resolve(identifier.image);
  if (!symbol || !symbol.type) {
    return { type: 'unknown', isBuiltIn: false, confidence: 'unknown' };
  }

  return {
    type: symbol.type,
    isBuiltIn: isBuiltInType(symbol.type),
    confidence: 'certain',
  };
}

/**
 * Infer type from a member access / method call (like obj.method())
 */
function inferMemberAccessType(node: CstNode, symbolTable: SymbolTable, apiCache?: ApiCacheAdapter): InferredType | null {
  // Extract object and method name from member access
  // This is typically structured as: object.method() or object.property
  
  // For now, try to extract the method name and look it up
  // This is a simplified implementation - in the future we might need to
  // resolve the object type first and then look up the method
  
  const methodIdentifier = node.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!methodIdentifier?.image) {
    return null;
  }

  const methodName = methodIdentifier.image;
  
  // Try API cache for method lookup
  if (apiCache) {
    const apiMethod = apiCache.getMethod(methodName);
    if (apiMethod && apiMethod.returnType) {
      return {
        type: apiMethod.returnType,
        isBuiltIn: isBuiltInType(apiMethod.returnType),
        confidence: 'certain',
      };
    }
  }

  return { type: 'unknown', isBuiltIn: false, confidence: 'unknown' };
}

/**
 * Infer type from a function call (based on function's return type)
 */
function inferFunctionCallType(node: CstNode, symbolTable: SymbolTable, apiCache?: ApiCacheAdapter): InferredType | null {
  // Extract the function name
  const funcIdentifier = node.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!funcIdentifier?.image) {
    return null;
  }

  const funcName = funcIdentifier.image;
  
  // First try to resolve from symbol table (user-defined functions)
  const funcSymbol = symbolTable.resolve(funcName);
  if (funcSymbol && funcSymbol.kind === 'function' && funcSymbol.type) {
    return {
      type: funcSymbol.type,
      isBuiltIn: isBuiltInType(funcSymbol.type),
      confidence: 'certain',
    };
  }

  // If not found in symbol table, try API cache for global functions
  if (apiCache) {
    // Try to find the function in the API cache
    // First try direct lookup
    const apiMethod = apiCache.getMethod(funcName);
    if (apiMethod && apiMethod.returnType) {
      return {
        type: apiMethod.returnType,
        isBuiltIn: isBuiltInType(apiMethod.returnType),
        confidence: 'certain',
      };
    }

    // Try to find in global methods namespace (Void namespace)
    const globalMethod = apiCache.getMethod(`Void.${funcName}`);
    if (globalMethod && globalMethod.returnType) {
      return {
        type: globalMethod.returnType,
        isBuiltIn: isBuiltInType(globalMethod.returnType),
        confidence: 'certain',
      };
    }
  }

  return { type: 'unknown', isBuiltIn: false, confidence: 'unknown' };
}

/**
 * Infer type from a variableOrFunctionCall node
 * This handles both variable references and function calls with parentheses
 */
function inferVariableOrFunctionCallType(node: CstNode, symbolTable: SymbolTable, apiCache?: ApiCacheAdapter): InferredType | null {
  const identifier = node.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!identifier?.image) {
    return null;
  }

  // Check if this is a function call (has parentheses)
  const hasParens = node.children?.LParen && node.children?.RParen;
  
  if (hasParens) {
    // This is a function call, use the same logic as inferFunctionCallType
    return inferFunctionCallType(node, symbolTable, apiCache);
  } else {
    // This is a variable reference
    return inferIdentifierType(node, symbolTable);
  }
}

/**
 * Infer type from a binary expression
 * For arithmetic operations, result is typically Integer or Float
 * For comparison operations, result is Bool
 */
function inferBinaryExpressionType(node: CstNode, symbolTable: SymbolTable, apiCache?: ApiCacheAdapter): InferredType | null {
  // Check for arithmetic operators
  const hasArithmeticOp = node.children?.Plus || node.children?.Minus || 
                          node.children?.Multiply || node.children?.Divide ||
                          node.children?.Star || node.children?.Slash;
  if (hasArithmeticOp) {
    // For arithmetic, infer from operand types
    const leftExpr = node.children?.left?.[0] as CstNode | undefined;
    const leftType = inferExpressionType(leftExpr, symbolTable, apiCache);
    
    if (leftType?.type === 'String') {
      return { type: 'String', isBuiltIn: true, confidence: 'certain' }; // String concatenation
    }
    
    return { type: 'Integer', isBuiltIn: true, confidence: 'probable' };
  }

  // Check for comparison operators
  const hasComparisonOp = node.children?.Equals || node.children?.NotEquals ||
                           node.children?.EqualEqual || node.children?.NotEqual ||
                           node.children?.LessThan || node.children?.GreaterThan ||
                           node.children?.LessThanOrEqual || node.children?.GreaterThanOrEqual;
  if (hasComparisonOp) {
    return { type: 'Bool', isBuiltIn: true, confidence: 'certain' };
  }

  // Check for logical operators
  const hasLogicalOp = node.children?.And || node.children?.Or;
  if (hasLogicalOp) {
    return { type: 'Bool', isBuiltIn: true, confidence: 'certain' };
  }

  return null;
}

/**
 * Infer type from a unary expression
 */
function inferUnaryExpressionType(node: CstNode, symbolTable: SymbolTable, apiCache?: ApiCacheAdapter): InferredType | null {
  // Negation operator returns Bool
  const hasNot = node.children?.Not;
  if (hasNot) {
    return { type: 'Bool', isBuiltIn: true, confidence: 'certain' };
  }

  // Unary minus returns same type as operand (typically Integer)
  const hasMinus = node.children?.Minus;
  if (hasMinus) {
    const operand = node.children?.expression?.[0] as CstNode | undefined;
    return inferExpressionType(operand, symbolTable, apiCache) || { type: 'Integer', isBuiltIn: true, confidence: 'probable' };
  }

  return null;
}

/**
 * Infer type from struct instantiation
 */
function inferStructInstantiationType(node: CstNode): InferredType | null {
  const typeName = node.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!typeName?.image) {
    return null;
  }

  return {
    type: typeName.image,
    isBuiltIn: false,
    confidence: 'certain',
  };
}

/**
 * Check if a type name is a built-in type
 */
function isBuiltInType(typeName: string): boolean {
  const builtInTypes = ['Integer', 'String', 'Bool', 'Float', 'Void', 'DateTime'];
  return builtInTypes.includes(typeName);
}

/**
 * Infer type from variable declaration
 * Returns the explicit type if present, otherwise infers from initializer
 * 
 * @param declarationNode - CST node representing a variable declaration
 * @param symbolTable - Symbol table for resolving identifiers
 * @param apiCache - Optional API cache for resolving API function types
 * @returns Inferred type information or null
 */
export function inferVariableType(
  declarationNode: CstNode,
  symbolTable: SymbolTable,
  apiCache?: ApiCacheAdapter
): InferredType | null {
  // First, check if there's an explicit type
  const typeNode = declarationNode.children?.type?.[0] as CstNode | undefined ||
                   declarationNode.children?.typeAnnotation?.[0] as CstNode | undefined;
  if (typeNode) {
    const typeName = typeNode.children?.Identifier?.[0] as { image?: string } | undefined;
    if (typeName?.image) {
      return {
        type: typeName.image,
        isBuiltIn: isBuiltInType(typeName.image),
        confidence: 'certain',
      };
    }
  }

  // If no explicit type, infer from initializer
  const initializer = declarationNode.children?.initializer?.[0] as CstNode | undefined ||
                      declarationNode.children?.expression?.[0] as CstNode | undefined;
  
  if (initializer) {
    return inferExpressionType(initializer, symbolTable, apiCache);
  }

  return { type: 'unknown', isBuiltIn: false, confidence: 'unknown' };
}
