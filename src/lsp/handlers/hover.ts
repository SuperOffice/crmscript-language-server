/**
 * textDocument/hover handler (T116)
 * 
 * Provides hover information for CRMScript symbols.
 * Shows:
 * - Variable types
 * - Function signatures
 * - Struct definitions
 * - Parameter types
 * 
 * Uses:
 * - symbol-resolver for finding symbol definitions
 * - type-inferencer for variable type information
 * - signature-extractor for function signatures
 * - HoverInfo entity for response format
 */

import { Position, Range } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { HoverInfo, createMarkdownHoverInfo } from '../entities/hover-info.js';
import { CRMLexer } from '../../parser/tokens.js';
import { parse } from '../../parser/parser.js';
import { buildSymbolTable } from '../../semantic/scope-builder.js';
import { resolveSymbol } from '../../semantic/symbol-resolver.js';
import { SymbolInfo } from '../../semantic/symbols.js';
import { extractFunctionSignature, formatSignatureForHover } from '../../semantic/signature-extractor.js';
import { AnyCstNode } from '../../semantic/semantic-diagnostics.js';
import { IToken } from 'chevrotain';
import { ApiCacheAdapter } from '../adapters/api-cache-adapter.js';

/**
 * Get hover information at a specific position in a document
 * 
 * @param document - Text document to analyze
 * @param position - Cursor position
 * @param apiCache - Optional API cache for API method information
 * @returns HoverInfo if symbol found, null otherwise
 */
export function getHoverInfo(
  document: TextDocument,
  position: Position,
  apiCache?: ApiCacheAdapter
): HoverInfo | null {
  try {
    const code = document.getText();
    
    // 1. Tokenize the code
    const lexResult = CRMLexer.tokenize(code);
    if (lexResult.errors.length > 0) {
      return null;
    }

    // 2. Parse and build CST
    const cst = parse(lexResult.tokens);
    if (!cst) {
      return null;
    }

    // 3. Build symbol table
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);
    
    // 4. Find token at cursor position
    const tokenAtPosition = findTokenAtPosition(lexResult.tokens, position, code);
    if (!tokenAtPosition) {
      return null;
    }

    // Skip keywords - they don't have user-defined hover info
    if (isKeyword(tokenAtPosition.tokenType.name)) {
      return null;
    }

    // 5. Resolve symbol
    // For proper resolution, we should determine which scope contains the cursor position
    // For now, we try the current scope first, then global, then ALL scopes as a fallback
    // TODO: Implement proper scope resolution based on cursor position in CST
    const symbolName = tokenAtPosition.image;
    const originalScopeId = symbolTable.getCurrentScopeId();
    
    let symbol = resolveSymbol(symbolTable, symbolName);
    
    // If not found in current scope, try from global scope (for functions/globals)
    if (!symbol && originalScopeId !== 0) {
      symbolTable.setCurrentScopeById(0);
      symbol = resolveSymbol(symbolTable, symbolName);
    }
    
    // If still not found, try ALL scopes (brute force for parameters/locals)
    // This is inefficient but works until we implement proper scope tracking
    if (!symbol) {
      for (let scopeId = 0; scopeId < 100; scopeId++) { // Assume max 100 scopes
        const scope = symbolTable.getScopeById(scopeId);
        if (!scope) break;
        
        symbolTable.setCurrentScopeById(scopeId);
        symbol = resolveSymbol(symbolTable, symbolName);
        if (symbol) break;
      }
    }
    
    // Restore original scope
    symbolTable.setCurrentScopeById(originalScopeId);
    
    if (!symbol) {
      // If no user-defined symbol found, check API cache
      if (apiCache) {
        const apiMethod = apiCache.getMethod(symbolName);
        if (apiMethod) {
          const hoverContent = generateApiMethodHover(apiMethod);
          const hoverRange = tokenToRange(tokenAtPosition, code);
          return createMarkdownHoverInfo(hoverContent, hoverRange);
        }
      }
      
      return null;
    }

    // 6. Generate hover content based on symbol kind
    const hoverContent = generateHoverContent(symbol, cst as unknown as AnyCstNode);
    if (!hoverContent) {
      return null;
    }

    // 7. Calculate hover range (the identifier)
    const hoverRange = symbol.selectionRange || tokenToRange(tokenAtPosition, code);

    return createMarkdownHoverInfo(hoverContent, hoverRange);
  } catch (error) {
    // Silently fail - return null for any errors
    return null;
  }
}

/**
 * Generate hover content based on symbol kind
 */
function generateHoverContent(symbol: SymbolInfo, cst: AnyCstNode): string | null {
  switch (symbol.kind) {
    case 'variable':
    case 'parameter':
      return generateVariableHover(symbol);
    
    case 'function':
      return generateFunctionHover(symbol, cst);
    
    case 'struct':
      return generateStructHover(symbol);
    
    default:
      return null;
  }
}

/**
 * Generate hover content for variables and parameters
 */
function generateVariableHover(symbol: SymbolInfo): string {
  const typeName = symbol.type || 'unknown';
  const symbolName = symbol.name;
  
  // Format: ```crmscript\nType variableName\n```
  return `\`\`\`crmscript\n${typeName} ${symbolName}\n\`\`\``;
}

/**
 * Generate hover content for functions
 */
function generateFunctionHover(symbol: SymbolInfo, cst: AnyCstNode): string | null {
  // Find the function declaration node in the CST
  const funcNode = findFunctionNode(cst, symbol.name);
  
  if (!funcNode) {
    // Fallback: show basic signature from symbol info
    const returnType = symbol.type || 'void';
    return `\`\`\`crmscript\n${returnType} ${symbol.name}()\n\`\`\``;
  }

  // The parser uses 'functionDefinition' but extractFunctionSignature expects 'functionDeclaration'
  // Temporarily rename node for signature extraction
  const funcDeclarationNode = { ...funcNode, name: 'functionDeclaration' };
  
  // Extract full signature
  const signature = extractFunctionSignature(funcDeclarationNode);
  
  if (!signature) {
    return null;
  }

  // Format with markdown code block
  return formatSignatureForHover(signature);
}

/**
 * Generate hover content for structs
 */
function generateStructHover(symbol: SymbolInfo): string {
  const structName = symbol.name;
  
  // Format: ```crmscript\nstruct StructName\n```
  // In the future, could include member information
  return `\`\`\`crmscript\nstruct ${structName}\n\`\`\``;
}

/**
 * Generate hover content for API methods from YAML
 */
function generateApiMethodHover(method: { name: string; namespace: string | null; description: string | null; returnType: string | null; parameters: Array<{ name: string; type: string; description: string | null; optional?: boolean }> }): string {
  // Build parameter list
  const params = method.parameters
    .map(p => {
      const optionalMarker = p.optional ? '?' : '';
      return `${p.type} ${p.name}${optionalMarker}`;
    })
    .join(', ');
  
  // Build signature
  const returnType = method.returnType || 'void';
  const signature = `${returnType} ${method.name}(${params})`;
  
  // Build full hover content
  let content = `\`\`\`crmscript\n${signature}\n\`\`\``;
  
  // Add namespace if not Void (global)
  if (method.namespace && method.namespace !== 'Void') {
    content += `\n\n**Namespace:** \`${method.namespace}\``;
  }
  
  // Add description
  if (method.description) {
    content += `\n\n${method.description}`;
  }
  
  // Add parameter descriptions if available
  if (method.parameters.length > 0) {
    const paramsWithDesc = method.parameters.filter(p => p.description);
    if (paramsWithDesc.length > 0) {
      content += '\n\n**Parameters:**\n';
      for (const param of paramsWithDesc) {
        const optionalMarker = param.optional ? ' _(optional)_' : '';
        content += `\n- \`${param.name}\`${optionalMarker}: ${param.description}`;
      }
    }
  }
  
  return content;
}

/**
 * Find function declaration node in CST by name
 */
function findFunctionNode(cst: AnyCstNode, functionName: string): AnyCstNode | null {
  let result: AnyCstNode | null = null;

  function walk(node?: AnyCstNode): void {
    if (!node || !node.children || result) return;

    if (node.name === 'functionDefinition') {
      const idTokens = node.children?.Identifier;
      if (Array.isArray(idTokens) && idTokens[0]) {
        const fname = (idTokens[0] as IToken).image;
        if (fname === functionName) {
          result = node;
          return;
        }
      }
    }

    // Recurse through children
    for (const key of Object.keys(node.children)) {
      const children = node.children[key];
      if (Array.isArray(children)) {
        for (const child of children) {
          walk(child as AnyCstNode);
        }
      }
    }
  }

  walk(cst);
  return result;
}

/**
 * Find the token at a specific position in the source code
 */
function findTokenAtPosition(
  tokens: IToken[],
  position: Position,
  sourceCode: string
): IToken | null {
  const offset = positionToOffset(position, sourceCode);

  for (const token of tokens) {
    if (token.startOffset === undefined || token.endOffset === undefined) {
      continue;
    }

    // Check if position is within token range
    if (offset >= token.startOffset && offset <= token.endOffset) {
      return token;
    }
  }

  return null;
}

/**
 * Convert Position (line, character) to byte offset in source code
 */
function positionToOffset(position: Position, sourceCode: string): number {
  const lines = sourceCode.split('\n');
  let offset = 0;

  for (let i = 0; i < position.line && i < lines.length; i++) {
    offset += lines[i].length + 1; // +1 for newline
  }

  offset += position.character;
  return offset;
}

/**
 * Convert token to Range
 */
function tokenToRange(token: IToken, sourceCode: string): Range {
  if (token.startOffset === undefined || token.endOffset === undefined) {
    return Range.create(0, 0, 0, 0);
  }

  const startPos = offsetToPosition(token.startOffset, sourceCode);
  const endPos = offsetToPosition(token.endOffset + 1, sourceCode);

  return Range.create(startPos, endPos);
}

/**
 * Convert byte offset to Position (line, character)
 */
function offsetToPosition(offset: number, sourceCode: string): Position {
  const lines = sourceCode.split('\n');
  let currentOffset = 0;

  for (let line = 0; line < lines.length; line++) {
    const lineLength = lines[line].length + 1; // +1 for newline
    
    if (currentOffset + lineLength > offset || line === lines.length - 1) {
      const character = offset - currentOffset;
      return Position.create(line, character);
    }
    
    currentOffset += lineLength;
  }

  return Position.create(0, 0);
}

/**
 * Check if a token type name represents a keyword
 */
function isKeyword(tokenTypeName: string): boolean {
  const keywords = new Set([
    'Integer', 'String', 'Bool', 'Float', 'Void', 'DateTime',
    'If', 'Else', 'While', 'For', 'Foreach', 'In',
    'Return', 'Struct', 'Include',
    'True', 'False',
    'LParen', 'RParen', 'LCurly', 'RCurly', 'Semi', 'Comma',
    'Plus', 'Minus', 'Mult', 'Div', 'Mod',
    'Assign', 'PlusAssign', 'MinusAssign', 'MultAssign', 'DivAssign',
    'EqEq', 'NotEq', 'Gt', 'Gte', 'Lt', 'Lte',
    'Not', 'Dot', 'Hash',
    'Increment', 'Decrement',
    'LBracket', 'RBracket',
    'NumberLiteral', 'StringLiteral',
    'WhiteSpace',
  ]);

  return keywords.has(tokenTypeName);
}
