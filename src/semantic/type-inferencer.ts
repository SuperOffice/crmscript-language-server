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
 * @returns Inferred type information or null if type cannot be inferred
 */
export function inferExpressionType(
  node: CstNode | undefined,
  symbolTable: SymbolTable
): InferredType | null {
  if (!node) {
    return null;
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
    return inferFunctionCallType(node, symbolTable);
  }

  // Infer from binary expression
  if (node.name === 'binaryExpression' || node.name === 'additiveExpression' || node.name === 'multiplicativeExpression') {
    return inferBinaryExpressionType(node, symbolTable);
  }

  // Infer from unary expression
  if (node.name === 'unaryExpression') {
    return inferUnaryExpressionType(node, symbolTable);
  }

  // Infer from parenthesized expression
  if (node.name === 'parenthesizedExpression') {
    const inner = (node.children?.expression?.[0] as CstNode | undefined);
    return inferExpressionType(inner, symbolTable);
  }

  // Infer from struct instantiation
  if (node.name === 'structInstantiation') {
    return inferStructInstantiationType(node);
  }

  // Cannot infer type for this node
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
 * Infer type from a function call (based on function's return type)
 */
function inferFunctionCallType(node: CstNode, symbolTable: SymbolTable): InferredType | null {
  const funcName = node.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!funcName?.image) {
    return null;
  }

  const funcSymbol = symbolTable.resolve(funcName.image);
  if (!funcSymbol || funcSymbol.kind !== 'function') {
    return { type: 'unknown', isBuiltIn: false, confidence: 'unknown' };
  }

  // Extract return type from function signature
  // Function type format: "returnType" or extracted from detail
  if (funcSymbol.type) {
    return {
      type: funcSymbol.type,
      isBuiltIn: isBuiltInType(funcSymbol.type),
      confidence: 'certain',
    };
  }

  return null;
}

/**
 * Infer type from a binary expression
 * For arithmetic operations, result is typically Integer or Float
 * For comparison operations, result is Bool
 */
function inferBinaryExpressionType(node: CstNode, symbolTable: SymbolTable): InferredType | null {
  // Check for arithmetic operators
  const hasArithmeticOp = node.children?.Plus || node.children?.Minus || 
                          node.children?.Multiply || node.children?.Divide ||
                          node.children?.Star || node.children?.Slash;
  if (hasArithmeticOp) {
    // For arithmetic, infer from operand types
    const leftExpr = node.children?.left?.[0] as CstNode | undefined;
    const leftType = inferExpressionType(leftExpr, symbolTable);
    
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
function inferUnaryExpressionType(node: CstNode, symbolTable: SymbolTable): InferredType | null {
  // Negation operator returns Bool
  const hasNot = node.children?.Not;
  if (hasNot) {
    return { type: 'Bool', isBuiltIn: true, confidence: 'certain' };
  }

  // Unary minus returns same type as operand (typically Integer)
  const hasMinus = node.children?.Minus;
  if (hasMinus) {
    const operand = node.children?.expression?.[0] as CstNode | undefined;
    return inferExpressionType(operand, symbolTable) || { type: 'Integer', isBuiltIn: true, confidence: 'probable' };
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
 * @returns Inferred type information or null
 */
export function inferVariableType(
  declarationNode: CstNode,
  symbolTable: SymbolTable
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
    return inferExpressionType(initializer, symbolTable);
  }

  return { type: 'unknown', isBuiltIn: false, confidence: 'unknown' };
}
