/**
 * textDocument/semanticTokens/full handler (T146)
 * 
 * Provides semantic token highlighting for the entire document.
 * Based on data-model.md section 4.5 and LSP textDocument/semanticTokens specification.
 * 
 * Token types classified:
 * - KEYWORD: Language keywords (if, for, return, Integer, String, etc.)
 * - VARIABLE: Variable identifiers
 * - FUNCTION: Function identifiers
 * - STRUCT: Struct type identifiers
 * - PARAMETER: Function/method parameters
 * - NUMBER: Numeric literals
 * - STRING: String literals
 * - COMMENT: Comments
 * - OPERATOR: Operators (+, -, *, /, ==, etc.)
 * 
 * Token modifiers:
 * - DECLARATION: Applied to symbol declarations (at definition site)
 * - (no modifier): References to symbols
 */

import { TextDocument } from 'vscode-languageserver-textdocument';
import { SemanticTokens } from 'vscode-languageserver/node';
import { CRMLexer } from '../../parser/tokens.js';
import { parse } from '../../parser/parser.js';
import { buildSymbolTable } from '../../semantic/scope-builder.js';
import { SemanticTokenEncoder, SemanticTokenType, SemanticTokenModifier, TokenInfo } from '../entities/semantic-token.js';
import { AnyCstNode } from '../../semantic/semantic-diagnostics.js';
import { ApiCacheAdapter } from '../adapters/api-cache-adapter.js';
import type { IToken } from 'chevrotain';

/**
 * Generates semantic tokens for the entire document.
 * 
 * @param document - The text document to analyze
 * @param apiCache - Optional API cache for class type detection
 * @returns SemanticTokens with delta-encoded token data
 */
export function getSemanticTokens(document: TextDocument, apiCache?: ApiCacheAdapter): SemanticTokens {
  try {
    const code = document.getText();
    
    // 1. Tokenize the document
    const lexResult = CRMLexer.tokenize(code);
    if (lexResult.errors.length > 0) {
      return { data: [] };
    }
    
    // 2. Parse to build CST
    const cst = parse(lexResult.tokens);
    if (!cst) {
      return { data: [] };
    }
    
    // 3. Build symbol table for symbol classification
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);
    
    // Set scope to global for symbol resolution
    symbolTable.setCurrentScopeById(0);
    
    // 4. Classify each token
    const tokens: TokenInfo[] = [];
    const allTokens = lexResult.tokens;
    
    // Include comment tokens from the comments group
    const commentTokens = lexResult.groups?.comments || [];
    const allTokensIncludingComments = [...allTokens, ...commentTokens].sort((a, b) => 
      (a.startOffset ?? 0) - (b.startOffset ?? 0)
    );
    
    for (let i = 0; i < allTokensIncludingComments.length; i++) {
      const token = allTokensIncludingComments[i];
      const classification = classifyToken(token, symbolTable, code, allTokensIncludingComments, i, apiCache);
      if (classification) {
        tokens.push(classification);
      }
    }
    
    // 5. Encode tokens using delta compression
    return SemanticTokenEncoder.encode(tokens);
  } catch (error) {
    // Silent failure - return empty token list
    return { data: [] };
  }
}

/**
 * Classifies a single token into a semantic token type and modifiers.
 * 
 * @param token - The token to classify
 * @param symbolTable - The symbol table for symbol resolution
 * @param sourceCode - The full source code
 * @param allTokens - All tokens in the document (for context)
 * @param currentIndex - Current token index in allTokens array
 * @param apiCache - Optional API cache for class type detection
 * @returns TokenInfo with classification, or null to skip token
 */
function classifyToken(
  token: IToken,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  symbolTable: any,
  _sourceCode: string,
  allTokens: IToken[],
  currentIndex: number,
  apiCache?: ApiCacheAdapter
): TokenInfo | null {
  const tokenTypeName = token.tokenType.name;
  
  // Skip whitespace (already filtered by lexer, but be defensive)
  if (tokenTypeName === 'WhiteSpace') {
    return null;
  }
  
  // Classify by token type
  let semanticType: SemanticTokenType;
  let modifiers = 0;
  
  // Keywords (including type keywords)
  if (isKeyword(tokenTypeName)) {
    semanticType = SemanticTokenType.Keyword;
  }
  // Type identifiers (Integer, String, Bool, etc. are identifiers, not keywords in lexer)
  else if (tokenTypeName === 'Identifier' && isTypeKeyword(token.image)) {
    semanticType = SemanticTokenType.Keyword;
  }
  // Class types from API cache should be highlighted as structs (check before type keywords)
  else if (tokenTypeName === 'Identifier' && apiCache && isClassType(token.image, apiCache)) {
    semanticType = SemanticTokenType.Struct;
  }
  // Numbers
  else if (tokenTypeName === 'NumberLiteral' || tokenTypeName === 'IntegerLiteral' || tokenTypeName === 'FloatLiteral') {
    semanticType = SemanticTokenType.Number;
  }
  // Strings
  else if (tokenTypeName === 'StringLiteral') {
    semanticType = SemanticTokenType.String;
  }
  // Operators
  else if (isOperator(tokenTypeName)) {
    semanticType = SemanticTokenType.Operator;
  }
  // Comments
  else if (tokenTypeName === 'BlockComment' || tokenTypeName === 'LineComment') {
    semanticType = SemanticTokenType.Comment;
  }
  // Identifiers - need symbol resolution or member access detection
  else if (tokenTypeName === 'Identifier') {
    // Check if this is a member access (identifier after a Dot token)
    const prevToken = currentIndex > 0 ? allTokens[currentIndex - 1] : null;
    if (prevToken && prevToken.tokenType.name === 'Dot') {
      // This is a property access (member access)
      semanticType = SemanticTokenType.Property;
    } else {
      // Regular identifier - use symbol resolution
      const result = classifyIdentifier(token, symbolTable);
      if (!result) return null;
      semanticType = result.type;
      modifiers = result.modifiers;
    }
  }
  // Unknown token type - skip
  else {
    return null;
  }
  
  // Calculate position (convert from 1-indexed to 0-indexed)
  const line = (token.startLine ?? 1) - 1;
  const startChar = (token.startColumn ?? 1) - 1;
  const length = token.image.length;
  
  return {
    line,
    startChar,
    length,
    tokenType: semanticType,
    tokenModifiers: modifiers,
  };
}

/**
 * Classifies an identifier token by resolving it in the symbol table.
 * 
 * @param token - The identifier token
 * @param symbolTable - The symbol table
 * @returns Classification with type and modifiers, or null if not found
 */
function classifyIdentifier(
  token: IToken,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  symbolTable: any
): { type: SemanticTokenType; modifiers: number } | null {
  const symbolName = token.image;
  
  // Try to resolve symbol in all scopes (brute force since we don't track scope per token)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let symbol: any = undefined;
  const originalScopeId = symbolTable.getCurrentScopeId();
  
  try {
    // First try global scope
    symbolTable.setCurrentScopeById(0);
    symbol = symbolTable.resolve(symbolName);
    
    // If not found, try all scopes
    if (!symbol) {
      for (let scopeId = 0; scopeId < 100; scopeId++) {
        const scope = symbolTable.getScopeById(scopeId);
        if (!scope) break;
        
        if (scope.symbols.has(symbolName)) {
          symbol = scope.symbols.get(symbolName);
          break;
        }
      }
    }
  } finally {
    // Restore original scope
    symbolTable.setCurrentScopeById(originalScopeId);
  }
  
  if (!symbol) {
    // Symbol not found - could be API method or unresolved, return null to skip
    return null;
  }
  
  // Determine semantic type based on symbol kind
  let semanticType: SemanticTokenType;
  switch (symbol.kind) {
    case 'function':
      semanticType = SemanticTokenType.Function;
      break;
    case 'struct':
      semanticType = SemanticTokenType.Struct;
      break;
    case 'parameter':
      semanticType = SemanticTokenType.Parameter;
      break;
    case 'variable':
    case 'structMember':
    default:
      semanticType = SemanticTokenType.Variable;
      break;
  }
  
  // Determine if this is a declaration (definition site)
  let modifiers = 0;
  if (isTokenAtDeclarationSite(token, symbol)) {
    modifiers = SemanticTokenModifier.Declaration;
  }
  
  return { type: semanticType, modifiers };
}

/**
 * Checks if a token is at the declaration site of a symbol.
 * 
 * A token is at the declaration site if its position matches the symbol's range start.
 * 
 * @param token - The token
 * @param symbol - The symbol info
 * @returns True if token is at declaration site
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isTokenAtDeclarationSite(token: IToken, symbol: any): boolean {
  if (!symbol.range) return false;
  
  const tokenLine = (token.startLine ?? 1) - 1; // Convert to 0-indexed
  const tokenChar = (token.startColumn ?? 1) - 1;
  
  const symbolLine = symbol.range.start.line;
  const symbolChar = symbol.range.start.character;
  
  return tokenLine === symbolLine && tokenChar === symbolChar;
}

/**
 * Checks if a token type name is a keyword.
 * 
 * Keywords include:
 * - Type keywords: Integer, String, Bool, Float, Void, DateTime
 * - Control flow: If, Else, While, For, Foreach, In, Return, Break, Continue
 * - Declaration: Struct, Include
 * - Literals: True, False, Null
 * 
 * @param tokenTypeName - The token type name
 * @returns True if token is a keyword
 */
function isKeyword(tokenTypeName: string): boolean {
  const keywords = new Set([
    // Type keywords
    'Integer',
    'String',
    'Bool',
    'Float',
    'Void',
    'DateTime',
    // Control flow
    'If',
    'Else',
    'While',
    'For',
    'Foreach',
    'In',
    'Return',
    'Break',
    'Continue',
    // Declaration
    'Struct',
    'Include',
    // Literals
    'True',
    'False',
    'Null',
    // Other keywords
    'New',
    'Delete',
    'Print',
    'PrintLine',
  ]);
  
  return keywords.has(tokenTypeName);
}

/**
 * Checks if an identifier image is a type keyword.
 * 
 * Type keywords in CRMScript are lexed as identifiers but should be 
 * highlighted as keywords. Includes: Integer, String, Bool, Float, etc.
 * 
 * @param image - The identifier text
 * @returns True if identifier is a type keyword
 */
function isTypeKeyword(image: string): boolean {
  const typeKeywords = new Set([
    'Integer',
    'String',
    'Bool',
    'Float',
    'Void',
    'DateTime',
    'Date',
    'Time',
    'Byte',
    'SearchEngine',
    'Map',
    'Vector',
    'EventData',
    'Null',
  ]);
  
  return typeKeywords.has(image);
}

/**
 * Checks if a token type name is an operator.
 * 
 * Operators include:
 * - Arithmetic: Plus, Minus, Mult, Div, Mod, Increment, Decrement
 * - Assignment: Assign, PlusAssign, MinusAssign, MultAssign, DivAssign
 * - Comparison: EqEq, NotEq, Gt, Gte, Lt, Lte
 * - Logical: And, Or, Not
 * - Other: Dot, Hash
 * 
 * @param tokenTypeName - The token type name
 * @returns True if token is an operator
 */
function isOperator(tokenTypeName: string): boolean {
  const operators = new Set([
    // Arithmetic
    'Plus',
    'Minus',
    'Mult',
    'Div',
    'Mod',
    'Increment',
    'Decrement',
    // Assignment
    'Assign',
    'PlusAssign',
    'MinusAssign',
    'MultAssign',
    'DivAssign',
    'ModAssign',
    // Comparison
    'EqEq',
    'NotEq',
    'Gt',
    'Gte',
    'Lt',
    'Lte',
    // Logical
    'LogicalAnd',
    'LogicalOr',
    'And',
    'Or',
    'Not',
    // Other
    'Dot',
    'Hash',
    'Question',
    'Colon',
  ]);
  
  return operators.has(tokenTypeName);
}

/**
 * Checks if an identifier is a class type from the API cache.
 * 
 * Classes should be highlighted the same as structs.
 * 
 * @param image - The identifier text
 * @param apiCache - The API cache adapter
 * @returns True if identifier is a class type
 */
function isClassType(image: string, apiCache: ApiCacheAdapter): boolean {
  const apiType = apiCache.getType(image);
  return apiType?.type === 'Class';
}
