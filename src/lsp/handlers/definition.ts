/**
 * textDocument/definition handler (T115)
 * 
 * Provides go-to-definition functionality for CRMScript symbols.
 * Handles navigation for:
 * - Variables (local and global)
 * - Functions
 * - Structs
 * 
 * Uses:
 * - symbol-resolver for finding symbol definitions
 * - Parser/lexer for code analysis
 * - DefinitionLink entity for response format
 */

import { Position, Range } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DefinitionLink, createDefinitionLink } from '../entities/definition-link.js';
import { CRMLexer } from '../../parser/tokens.js';
import { parse } from '../../parser/parser.js';
import { buildSymbolTable } from '../../semantic/scope-builder.js';
import { resolveSymbol } from '../../semantic/symbol-resolver.js';
import { AnyCstNode } from '../../semantic/semantic-diagnostics.js';
import { IToken } from 'chevrotain';

/**
 * Find definition at a specific position in a document
 * 
 * @param document - Text document to analyze
 * @param position - Cursor position
 * @returns DefinitionLink if symbol found, null otherwise
 */
export function findDefinition(
  document: TextDocument,
  position: Position
): DefinitionLink | null {
  try {
    const code = document.getText();
    
    // 1. Tokenize the code
    const lexResult = CRMLexer.tokenize(code);
    if (lexResult.errors.length > 0) {
      // Can't navigate if code has lexer errors
      return null;
    }

    // 2. Parse and build CST
    const cst = parse(lexResult.tokens);
    if (!cst) {
      return null;
    }

    // 3. Build symbol table (cast to AnyCstNode for symbol table builder)
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);

    // 4. Find token at cursor position
    const tokenAtPosition = findTokenAtPosition(lexResult.tokens, position, code);
    if (!tokenAtPosition) {
      return null;
    }

    // Skip keywords - they don't have user-defined definitions
    if (isKeyword(tokenAtPosition.tokenType.name)) {
      return null;
    }

    // Skip literals - they don't have definitions
    if (isLiteral(tokenAtPosition.tokenType.name)) {
      return null;
    }

    // 5. Find the scope at cursor position and set it as current
    const cursorOffset = positionToOffset(position, code);
    const scopeId = symbolTable.findScopeByOffset(cursorOffset);
    if (scopeId !== undefined) {
      symbolTable.setCurrentScopeById(scopeId);
    }

    // 6. Resolve symbol from the current scope
    const symbolName = tokenAtPosition.image;
    const symbol = resolveSymbol(symbolTable, symbolName);
    
    if (!symbol || !symbol.range) {
      return null;
    }

    // 7. Create DefinitionLink
    const targetUri = document.uri;
    const targetRange = symbol.range;
    const targetSelectionRange = symbol.selectionRange || symbol.range;
    
    // Calculate origin selection range (the identifier user clicked on)
    const originRange = tokenToRange(tokenAtPosition, code);

    return createDefinitionLink(
      targetUri,
      targetRange,
      targetSelectionRange,
      originRange
    );
  } catch (error) {
    // Silently fail - return null for any errors
    return null;
  }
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

/**
 * Check if a token type name represents a literal value
 */
function isLiteral(tokenTypeName: string): boolean {
  const literals = new Set([
    'NumberLiteral',
    'FloatLiteral', 
    'StringLiteral',
    'True',
    'False',
  ]);
  
  return literals.has(tokenTypeName);
}
