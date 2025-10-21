/**
 * textDocument/documentSymbol handler (T117)
 * 
 * Provides document outline/symbol hierarchy for CRMScript files.
 * Returns hierarchical DocumentSymbol[] with:
 * - Functions (with signatures)
 * - Global variables (with types)
 * - Structs (with members as children)
 * 
 * Uses:
 * - CST traversal to find declarations
 * - symbol-resolver for symbol information
 * - signature-extractor for function details
 * - DocumentSymbol entity for response format
 */

import { Range, SymbolKind } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { DocumentSymbol, createDocumentSymbol } from '../entities/document-symbol.js';
import { CRMLexer } from '../../parser/tokens.js';
import { parse } from '../../parser/parser.js';
import { buildSymbolTable } from '../../semantic/scope-builder.js';
import { AnyCstNode } from '../../semantic/semantic-diagnostics.js';
import { extractFunctionSignature, formatSignatureForHover } from '../../semantic/signature-extractor.js';
import { IToken } from 'chevrotain';

/**
 * Get document symbols (outline) for a document
 * 
 * @param document - Text document to analyze
 * @returns Array of DocumentSymbol representing the document outline
 */
export function getDocumentSymbols(document: TextDocument): DocumentSymbol[] {
  try {
    const code = document.getText();
    
    // 1. Tokenize the code
    const lexResult = CRMLexer.tokenize(code);
    if (lexResult.errors.length > 0) {
      return [];
    }

    // 2. Parse and build CST
    const cst = parse(lexResult.tokens);
    if (!cst) {
      return [];
    }

    // 3. Build symbol table (for type information)
    buildSymbolTable(cst as unknown as AnyCstNode, code);

    // 4. Extract symbols from CST
    const symbols: DocumentSymbol[] = [];
    extractSymbols(cst as unknown as AnyCstNode, code, symbols);

    return symbols;
  } catch (error) {
    // Silently fail - return empty array for any errors
    return [];
  }
}

/**
 * Extract document symbols from CST nodes
 */
function extractSymbols(node: AnyCstNode, sourceCode: string, symbols: DocumentSymbol[]): void {
  if (!node) return;

  // Extract based on node type
  if (node.name === 'functionDefinition') {
    const funcSymbol = extractFunctionSymbol(node, sourceCode);
    if (funcSymbol) {
      symbols.push(funcSymbol);
    }
  } else if (node.name === 'variableDeclaration') {
    const varSymbol = extractVariableSymbol(node, sourceCode);
    if (varSymbol) {
      symbols.push(varSymbol);
    }
  } else if (node.name === 'structDefinition') {
    const structSymbol = extractStructSymbol(node, sourceCode);
    if (structSymbol) {
      symbols.push(structSymbol);
    }
  }

  // Recursively process children (but not inside function/struct bodies)
  // We only want top-level symbols, not symbols inside functions
  if (node.name !== 'functionDefinition' && node.name !== 'structDefinition') {
    if (node.children) {
      for (const key of Object.keys(node.children)) {
        const children = node.children[key];
        if (Array.isArray(children)) {
          for (const child of children) {
            if (child && typeof child === 'object' && 'name' in child) {
              extractSymbols(child as AnyCstNode, sourceCode, symbols);
            }
          }
        }
      }
    }
  }
}

/**
 * Extract function symbol from functionDefinition node
 */
function extractFunctionSymbol(node: AnyCstNode, sourceCode: string): DocumentSymbol | null {
  try {
    // Extract function name
    const nameToken = node.children?.Identifier?.[0] as IToken | undefined;
    if (!nameToken?.image) {
      return null;
    }
    const name = nameToken.image;

    // Calculate ranges
    const range = getNodeRange(node, sourceCode);
    const selectionRange = tokenToRange(nameToken, sourceCode);

    if (!range || !selectionRange) {
      return null;
    }

    // Extract signature for detail
    // The parser uses 'functionDefinition' but extractFunctionSignature expects 'functionDeclaration'
    const funcDeclarationNode = { ...node, name: 'functionDeclaration' };
    const signature = extractFunctionSignature(funcDeclarationNode);
    const detail = signature ? formatSignatureForHover(signature).replace(/```crmscript\n|\n```/g, '').trim() : null;

    return createDocumentSymbol(
      name,
      SymbolKind.Function,
      range,
      selectionRange,
      detail,
      [] // Functions don't have children in our simple case
    );
  } catch (error) {
    return null;
  }
}

/**
 * Extract variable symbol from variableDeclaration node
 */
function extractVariableSymbol(node: AnyCstNode, sourceCode: string): DocumentSymbol | null {
  try {
    // Extract variable name
    const nameToken = node.children?.Identifier?.[0] as IToken | undefined;
    if (!nameToken?.image) {
      return null;
    }
    const name = nameToken.image;

    // Extract type
    const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
    const typeName = extractTypeName(typeNode);

    // Calculate ranges
    const range = getNodeRange(node, sourceCode);
    const selectionRange = tokenToRange(nameToken, sourceCode);

    if (!range || !selectionRange) {
      return null;
    }

    const detail = typeName || null;

    return createDocumentSymbol(
      name,
      SymbolKind.Variable,
      range,
      selectionRange,
      detail,
      []
    );
  } catch (error) {
    return null;
  }
}

/**
 * Extract struct symbol with member children from structDefinition node
 */
function extractStructSymbol(node: AnyCstNode, sourceCode: string): DocumentSymbol | null {
  try {
    // Extract struct name
    const nameToken = node.children?.Identifier?.[0] as IToken | undefined;
    if (!nameToken?.image) {
      return null;
    }
    const name = nameToken.image;

    // Calculate ranges
    const range = getNodeRange(node, sourceCode);
    const selectionRange = tokenToRange(nameToken, sourceCode);

    if (!range || !selectionRange) {
      return null;
    }

    // Extract struct members as children
    const children: DocumentSymbol[] = [];
    
    // Try different possible CST structures for struct members
    // Check for structMembers node
    if (node.children?.structMembers) {
      const membersArray = Array.isArray(node.children.structMembers) 
        ? node.children.structMembers 
        : [node.children.structMembers];
      
      for (const membersNode of membersArray) {
        if (membersNode && typeof membersNode === 'object' && 'children' in membersNode) {
          const membersCst = membersNode as AnyCstNode;
          if (membersCst.children?.variableDeclaration) {
            const memberNodes = Array.isArray(membersCst.children.variableDeclaration)
              ? membersCst.children.variableDeclaration
              : [membersCst.children.variableDeclaration];
            
            for (const memberNode of memberNodes) {
              if (memberNode && typeof memberNode === 'object') {
                const memberSymbol = extractStructMember(memberNode as AnyCstNode, sourceCode);
                if (memberSymbol) {
                  children.push(memberSymbol);
                }
              }
            }
          }
        }
      }
    }
    
    // Also check for direct variableDeclaration children (alternate structure)
    if (children.length === 0 && node.children?.variableDeclaration) {
      const memberNodes = Array.isArray(node.children.variableDeclaration)
        ? node.children.variableDeclaration
        : [node.children.variableDeclaration];
      
      for (const memberNode of memberNodes) {
        if (memberNode && typeof memberNode === 'object') {
          const memberSymbol = extractStructMember(memberNode as AnyCstNode, sourceCode);
          if (memberSymbol) {
            children.push(memberSymbol);
          }
        }
      }
    }

    return createDocumentSymbol(
      name,
      SymbolKind.Struct,
      range,
      selectionRange,
      null, // Structs don't have detail
      children
    );
  } catch (error) {
    return null;
  }
}

/**
 * Extract struct member symbol
 */
function extractStructMember(node: AnyCstNode, sourceCode: string): DocumentSymbol | null {
  try {
    // Extract member name
    const nameToken = node.children?.Identifier?.[0] as IToken | undefined;
    if (!nameToken?.image) {
      return null;
    }
    const name = nameToken.image;

    // Extract type
    const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
    const typeName = extractTypeName(typeNode);

    // Calculate ranges
    const range = getNodeRange(node, sourceCode);
    const selectionRange = tokenToRange(nameToken, sourceCode);

    if (!range || !selectionRange) {
      return null;
    }

    const detail = typeName || null;

    return createDocumentSymbol(
      name,
      SymbolKind.Field, // Members are fields
      range,
      selectionRange,
      detail,
      []
    );
  } catch (error) {
    return null;
  }
}

/**
 * Extract type name from type node
 */
function extractTypeName(typeNode: AnyCstNode | undefined): string | null {
  if (!typeNode) {
    return null;
  }

  // Check for identifier (type name)
  const typeIdentifier = typeNode.children?.Identifier?.[0] as IToken | undefined;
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
 * Helper to recursively find tokens in a node
 */
function findTokensInNode(n: AnyCstNode | IToken, firstToken: IToken | null, lastToken: IToken | null): { first: IToken | null; last: IToken | null } {
  if (!n) return { first: firstToken, last: lastToken };

  // If this is a token
  if ('image' in n && 'startOffset' in n && n.startOffset !== undefined) {
    const token = n as IToken;
    if (!firstToken || token.startOffset < firstToken.startOffset) {
      firstToken = token;
    }
    if (!lastToken || token.startOffset > lastToken.startOffset) {
      lastToken = token;
    }
  }

  // Recurse into children
  if ('children' in n && n.children) {
    for (const key of Object.keys(n.children)) {
      const children = n.children[key];
      if (Array.isArray(children)) {
        for (const child of children) {
          const result = findTokensInNode(child as AnyCstNode | IToken, firstToken, lastToken);
          firstToken = result.first;
          lastToken = result.last;
        }
      }
    }
  }

  return { first: firstToken, last: lastToken };
}

/**
 * Get the full range of a CST node
 */
function getNodeRange(node: AnyCstNode, sourceCode: string): Range | null {
  try {
    // Find first and last tokens in this node
    const result = findTokensInNode(node, null, null);
    const firstToken = result.first;
    const lastToken = result.last;

    if (!firstToken || !lastToken) {
      return null;
    }

    const start = offsetToPosition(firstToken.startOffset, sourceCode);
    const end = offsetToPosition(lastToken.endOffset! + 1, sourceCode);

    return { start, end };
  } catch (error) {
    return null;
  }
}

/**
 * Convert token to Range
 */
function tokenToRange(token: IToken, sourceCode: string): Range | null {
  if (token.startOffset === undefined || token.endOffset === undefined) {
    return null;
  }

  const start = offsetToPosition(token.startOffset, sourceCode);
  const end = offsetToPosition(token.endOffset + 1, sourceCode);

  return { start, end };
}

/**
 * Convert byte offset to Position
 */
function offsetToPosition(offset: number, sourceCode: string): { line: number; character: number } {
  const lines = sourceCode.split('\n');
  let currentOffset = 0;

  for (let line = 0; line < lines.length; line++) {
    const lineLength = lines[line].length + 1; // +1 for newline

    if (currentOffset + lineLength > offset || line === lines.length - 1) {
      const character = offset - currentOffset;
      return { line, character };
    }

    currentOffset += lineLength;
  }

  return { line: 0, character: 0 };
}
