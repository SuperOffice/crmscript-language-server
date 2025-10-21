/**
 * Signature Extractor (T112)
 * 
 * Extracts function signatures from CST nodes for hover info display.
 * Provides formatted function signatures including:
 * - Return type
 * - Function name
 * - Parameter list with types
 * 
 * Example output: "Integer add(Integer a, Integer b)"
 */

import { CstNode } from '../parser/cst-node.js';

/**
 * Function signature information
 */
export interface FunctionSignature {
  name: string;
  returnType: string;
  parameters: Parameter[];
  rawSignature: string; // Formatted signature string
}

/**
 * Parameter information
 */
export interface Parameter {
  name: string;
  type: string;
}

/**
 * Extract function signature from a function declaration CST node
 * 
 * @param node - CST node representing a function declaration
 * @returns Function signature information or null if extraction fails
 */
export function extractFunctionSignature(node: CstNode): FunctionSignature | null {
  if (!node || (node.name !== 'functionDeclaration' && node.name !== 'functionDefinition')) {
    return null;
  }

  // Extract return type
  const returnTypeNode = node.children?.returnType?.[0] as CstNode | undefined ||
                         node.children?.type?.[0] as CstNode | undefined;
  const returnType = extractTypeName(returnTypeNode) || 'void';

  // Extract function name
  const nameToken = node.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!nameToken?.image) {
    return null;
  }
  const name = nameToken.image;

  // Extract parameters
  const parameters = extractParameters(node);

  // Format signature
  const rawSignature = formatSignature(returnType, name, parameters);

  return {
    name,
    returnType,
    parameters,
    rawSignature,
  };
}

/**
 * Extract type name from a type CST node
 */
function extractTypeName(typeNode: CstNode | undefined): string | null {
  if (!typeNode) {
    return null;
  }

  // Check for identifier (type name)
  const typeIdentifier = typeNode.children?.Identifier?.[0] as { image?: string } | undefined;
  if (typeIdentifier?.image) {
    return typeIdentifier.image;
  }

  // Check for void keyword
  const voidKeyword = typeNode.children?.Void?.[0];
  if (voidKeyword) {
    return 'void';
  }

  return null;
}

/**
 * Extract parameters from a function declaration node
 */
function extractParameters(funcNode: CstNode): Parameter[] {
  const parameters: Parameter[] = [];

  // Look for parameter list - supports both test mock structure and real parser output
  // Real parser uses 'parametersDefinition', test mocks use 'parameterList' or 'parameters'
  const paramListNode = funcNode.children?.parametersDefinition?.[0] as CstNode | undefined ||
                        funcNode.children?.parameterList?.[0] as CstNode | undefined ||
                        funcNode.children?.parameters?.[0] as CstNode | undefined;
  
  if (!paramListNode) {
    return parameters;
  }

  // Extract individual parameters
  // Real parser uses 'singleParameterDef', test mocks use 'parameter'
  const paramNodes = (paramListNode.children?.singleParameterDef as CstNode[] | undefined) ||
                     (paramListNode.children?.parameter as CstNode[] | undefined);
  
  if (!paramNodes) {
    return parameters;
  }

  for (const paramNode of paramNodes) {
    const param = extractParameter(paramNode);
    if (param) {
      parameters.push(param);
    }
  }

  return parameters;
}

/**
 * Extract a single parameter from a parameter CST node
 */
function extractParameter(paramNode: CstNode): Parameter | null {
  if (!paramNode) {
    return null;
  }

  // Extract parameter type
  const typeNode = paramNode.children?.type?.[0] as CstNode | undefined;
  const type = extractTypeName(typeNode);
  if (!type) {
    return null;
  }

  // Extract parameter name
  const nameToken = paramNode.children?.Identifier?.[0] as { image?: string } | undefined;
  if (!nameToken?.image) {
    return null;
  }
  const name = nameToken.image;

  return { name, type };
}

/**
 * Format a function signature as a string
 * Example: "Integer add(Integer a, Integer b)"
 */
function formatSignature(returnType: string, name: string, parameters: Parameter[]): string {
  const paramStr = parameters
    .map(p => `${p.type} ${p.name}`)
    .join(', ');
  
  return `${returnType} ${name}(${paramStr})`;
}

/**
 * Extract method signature from a struct method
 * Similar to extractFunctionSignature but for methods within structs
 */
export function extractMethodSignature(node: CstNode): FunctionSignature | null {
  // Methods use same structure as functions
  if (node && node.name === 'methodDeclaration') {
    // Temporarily change node name to functionDeclaration for processing
    const functionNode = { ...node, name: 'functionDeclaration' };
    return extractFunctionSignature(functionNode);
  }
  return extractFunctionSignature(node);
}

/**
 * Extract signature for a constructor
 * Constructors have no return type (implicitly return the struct type)
 */
export function extractConstructorSignature(node: CstNode, structName: string): FunctionSignature | null {
  const parameters = extractParameters(node);
  
  return {
    name: structName,
    returnType: structName,
    parameters,
    rawSignature: formatSignature(structName, structName, parameters),
  };
}

/**
 * Format signature for hover display (may include Markdown formatting)
 */
export function formatSignatureForHover(signature: FunctionSignature): string {
  // Use code block formatting for better display
  return `\`\`\`crmscript\n${signature.rawSignature}\n\`\`\``;
}

/**
 * Extract parameter names only (for completion items, etc.)
 */
export function extractParameterNames(funcNode: CstNode): string[] {
  const paramNames: string[] = [];

  // Look for parameter list
  const paramListNode = funcNode.children?.parameterList?.[0] as CstNode | undefined ||
                        funcNode.children?.parameters?.[0] as CstNode | undefined;
  
  if (!paramListNode) {
    return paramNames;
  }

  // Extract individual parameter names
  const paramNodes = paramListNode.children?.parameter as CstNode[] | undefined;
  if (!paramNodes) {
    return paramNames;
  }

  for (const paramNode of paramNodes) {
    const nameToken = paramNode.children?.Identifier?.[0] as { image?: string } | undefined;
    if (nameToken?.image) {
      paramNames.push(nameToken.image);
    }
  }

  return paramNames;
}

/**
 * Extract parameter types only
 */
export function extractParameterTypes(funcNode: CstNode): string[] {
  const paramTypes: string[] = [];

  // Look for parameter list
  const paramListNode = funcNode.children?.parameterList?.[0] as CstNode | undefined ||
                        funcNode.children?.parameters?.[0] as CstNode | undefined;
  
  if (!paramListNode) {
    return paramTypes;
  }

  // Extract individual parameter types
  const paramNodes = paramListNode.children?.parameter as CstNode[] | undefined;
  if (!paramNodes) {
    return paramTypes;
  }

  for (const paramNode of paramNodes) {
    const typeNode = paramNode.children?.type?.[0] as CstNode | undefined;
    const type = extractTypeName(typeNode);
    paramTypes.push(type || 'unknown');
  }

  return paramTypes;
}

/**
 * Check if a function has parameters
 */
export function hasParameters(funcNode: CstNode): boolean {
  const paramListNode = funcNode.children?.parameterList?.[0] as CstNode | undefined ||
                        funcNode.children?.parameters?.[0] as CstNode | undefined;
  
  if (!paramListNode) {
    return false;
  }

  const paramNodes = paramListNode.children?.parameter as CstNode[] | undefined;
  return Boolean(paramNodes && paramNodes.length > 0);
}

/**
 * Get parameter count
 */
export function getParameterCount(funcNode: CstNode): number {
  const paramListNode = funcNode.children?.parameterList?.[0] as CstNode | undefined ||
                        funcNode.children?.parameters?.[0] as CstNode | undefined;
  
  if (!paramListNode) {
    return 0;
  }

  const paramNodes = paramListNode.children?.parameter as CstNode[] | undefined;
  return paramNodes ? paramNodes.length : 0;
}
