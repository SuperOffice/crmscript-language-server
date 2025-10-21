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
import type { IToken } from 'chevrotain';

/**
 * Generates semantic tokens for the entire document.
 * 
 * @param document - The text document to analyze
 * @returns SemanticTokens with delta-encoded token data
 */
export function getSemanticTokens(document: TextDocument): SemanticTokens {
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
    
    // 4. Classify each token
    const tokens: TokenInfo[] = [];
    for (const token of lexResult.tokens) {
      const classification = classifyToken(token, symbolTable, code);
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
 * @returns TokenInfo with classification, or null to skip token
 */
function classifyToken(
  token: IToken,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  symbolTable: any,
  _sourceCode: string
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
  else if (tokenTypeName === 'Comment' || tokenTypeName === 'LineComment' || tokenTypeName === 'BlockComment') {
    semanticType = SemanticTokenType.Comment;
  }
  // Identifiers - need symbol resolution
  else if (tokenTypeName === 'Identifier') {
    const result = classifyIdentifier(token, symbolTable);
    if (!result) return null;
    semanticType = result.type;
    modifiers = result.modifiers;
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
  
  // Try to resolve symbol in symbol table
  const symbol = symbolTable.resolve(symbolName);
  if (!symbol) {
    // Symbol not found - default to variable
    return { type: SemanticTokenType.Variable, modifiers: 0 };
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
