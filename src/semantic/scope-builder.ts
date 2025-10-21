import type { AnyCstNode } from '../semantic/semantic-diagnostics';
import { SymbolTable } from './symbols';
import { IToken } from 'chevrotain';
import { Range, Position } from 'vscode-languageserver/node';

export function buildSymbolTable(cst: AnyCstNode, sourceCode?: string): SymbolTable {
  const table = new SymbolTable();
  const functionStack: string[] = [];

  /**
   * Convert token offset to Position
   */
  function offsetToPosition(offset: number): Position {
    if (!sourceCode) {
      return Position.create(0, 0);
    }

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
   * Convert token to Range
   */
  function tokenToRange(token: IToken): Range | undefined {
    if (!sourceCode || token.startOffset === undefined || token.endOffset === undefined) {
      return undefined;
    }

    const startPos = offsetToPosition(token.startOffset);
    const endPos = offsetToPosition(token.endOffset + 1);

    return Range.create(startPos, endPos);
  }

  /**
   * Get range for entire declaration (from start of type to semicolon)
   */
  function getDeclarationRange(node: AnyCstNode, identifierToken: IToken): Range | undefined {
    if (!sourceCode) {
      return tokenToRange(identifierToken);
    }

    // For now, use identifier range as declaration range
    // In the future, could expand to include full declaration
    return tokenToRange(identifierToken);
  }

  function walk(node?: AnyCstNode): void {
    if (!node || !node.children) return;
    if (node.name === 'functionDefinition') {
      const idTokens = node.children?.Identifier;
      if (Array.isArray(idTokens) && idTokens[0]) {
        const fname = (idTokens[0] as IToken).image;
        const identifierToken = idTokens[0] as IToken;
        const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
        const retType = typeNode && Array.isArray(typeNode.children?.Identifier) ? (typeNode.children.Identifier[0] as IToken).image : undefined;
        const result = table.define(fname, 'function', retType);
        
        // Add range information
        if (result.info) {
          const range = getDeclarationRange(node, identifierToken);
          const selectionRange = tokenToRange(identifierToken);
          result.info.range = range;
          result.info.selectionRange = selectionRange;
        }
        
        functionStack.push(fname);
      }
      const sid = table.pushScope();
      (node as AnyCstNode).__scopeId = sid;
    }

    if (node.name === 'singleParameterDef') {
      const idTokens = node.children?.Identifier;
      if (Array.isArray(idTokens) && idTokens[0]) {
        const tok = idTokens[0] as IToken;
        const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
        const paramType = typeNode && Array.isArray(typeNode.children?.Identifier) ? (typeNode.children.Identifier[0] as IToken).image : undefined;
        const result = table.define(tok.image, 'variable', paramType);
        
        // Add range information
        if (result.info) {
          const range = tokenToRange(tok);
          result.info.range = range;
          result.info.selectionRange = range;
        }
      }
    }

    if (node.name === 'variableDeclaration') {
      const idTokens = node.children?.Identifier;
      if (Array.isArray(idTokens) && idTokens[0]) {
        const tok = idTokens[0] as IToken;
        const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
        const typeName = typeNode && Array.isArray(typeNode.children?.Identifier) ? (typeNode.children.Identifier[0] as IToken).image : undefined;
        const result = table.define(tok.image, 'variable', typeName);
        
        // Add range information
        if (result.info) {
          const range = tokenToRange(tok);
          result.info.range = range;
          result.info.selectionRange = range;
        }
      }
    }

    if (node.name === 'structDefinition') {
      const structNameToken = node.children?.Identifier?.[0] as IToken | undefined;
      if (structNameToken) {
        const result = table.define(structNameToken.image, 'struct');
        
        // Add range information
        if (result.info) {
          const range = tokenToRange(structNameToken);
          result.info.range = range;
          result.info.selectionRange = range;
        }
      }
    }

    for (const k of Object.keys(node.children)) {
      for (const ch of node.children[k]) walk(ch as AnyCstNode);
    }

    if (node.name === 'functionDefinition') {
      const sid = (node as AnyCstNode).__scopeId as number | undefined;
      if (typeof sid === 'number') table.popScope();
      if (functionStack.length > 0) functionStack.pop();
    }
  }

  walk(cst);
  return table;
}
