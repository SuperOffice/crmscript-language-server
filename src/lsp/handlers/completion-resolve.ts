/**
 * completionItem/resolve handler (T145)
 * 
 * Resolves additional documentation for a completion item lazily.
 * Based on data-model.md section 4.1 and LSP completionItem/resolve specification.
 * 
 * Populates the documentation field with:
 * - Variables: Type info, scope context, declaration location
 * - Functions: Signature, parameters with types, return type
 * - API methods: Full documentation from YAML (signature, description, parameters, example)
 * 
 * Uses opaque CompletionItemData.symbolId or apiMethodId to lookup detailed information.
 */

import { CompletionItem } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { MarkupKind } from 'vscode-languageserver';
import { CRMLexer } from '../../parser/tokens.js';
import { parse } from '../../parser/parser.js';
import { buildSymbolTable } from '../../semantic/scope-builder.js';
import { ApiReferenceCache } from '../entities/api-method.js';
import { AnyCstNode } from '../../semantic/semantic-diagnostics.js';
import type { CompletionItemData } from '../entities/completion-entry.js';

/**
 * Resolves additional documentation for a completion item.
 * 
 * This handler is called lazily when the user selects a completion item,
 * allowing us to defer expensive documentation generation until needed.
 * 
 * @param item - The completion item to resolve
 * @param document - The text document (needed for symbol resolution)
 * @param apiCache - Optional API reference cache for API method documentation
 * @returns The resolved completion item with documentation populated
 */
export function resolveCompletionItem(
  item: CompletionItem,
  document?: TextDocument,
  apiCache?: ApiReferenceCache
): CompletionItem {
  try {
    // Extract data from the completion item
    const data = item.data as CompletionItemData;
    if (!data) {
      // No data - return item unchanged
      return item;
    }
    
    // Check if this is an API method
    if (data.apiMethodId && apiCache) {
      return resolveApiMethod(item, data.apiMethodId, apiCache);
    }
    
    // Check if this is a user-defined symbol
    if (data.symbolId && document) {
      return resolveSymbol(item, data.symbolId, document);
    }
    
    // No resolution needed - return item unchanged
    return item;
  } catch (error) {
    // Silent failure - return item unchanged
    return item;
  }
}

/**
 * Resolves documentation for an API method from the API cache.
 * 
 * @param item - The completion item
 * @param methodId - The API method ID (name or namespace.name)
 * @param apiCache - The API reference cache
 * @returns The resolved completion item
 */
function resolveApiMethod(
  item: CompletionItem,
  methodId: string,
  apiCache: ApiReferenceCache
): CompletionItem {
  // Lookup method in cache
  const method = apiCache.getMethod(methodId);
  if (!method) {
    // Method not found - return item unchanged
    return item;
  }
  
  // Format documentation using API cache static method
  const documentation = ApiReferenceCache.formatDocumentation(method);
  
  // Populate documentation field
  item.documentation = {
    kind: MarkupKind.Markdown,
    value: documentation,
  };
  
  return item;
}

/**
 * Resolves documentation for a user-defined symbol.
 * 
 * @param item - The completion item
 * @param symbolId - The symbol ID (scopeId:name)
 * @param document - The text document
 * @returns The resolved completion item
 */
function resolveSymbol(
  item: CompletionItem,
  symbolId: string,
  document: TextDocument
): CompletionItem {
  try {
    const code = document.getText();
    
    // Parse document to rebuild symbol table
    const lexResult = CRMLexer.tokenize(code);
    if (lexResult.errors.length > 0) {
      return item;
    }
    
    const cst = parse(lexResult.tokens);
    if (!cst) {
      return item;
    }
    
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);
    
    // Parse symbol ID (format: "scopeId:name")
    const [scopeIdStr, symbolName] = symbolId.split(':');
    const targetScopeId = parseInt(scopeIdStr, 10);
    
    // Find symbol in symbol table with scope fallback
    const symbol = findSymbolWithScopeFallback(symbolTable, symbolName, targetScopeId);
    if (!symbol) {
      // Symbol not found - return item unchanged
      return item;
    }
    
    // Format documentation based on symbol kind
    const documentation = formatSymbolDocumentation(symbol);
    
    // Populate documentation field
    item.documentation = {
      kind: MarkupKind.Markdown,
      value: documentation,
    };
    
    return item;
  } catch (error) {
    // Silent failure - return item unchanged
    return item;
  }
}

/**
 * Finds a symbol in the symbol table with scope fallback strategy.
 * 
 * Search order:
 * 1. Try target scope
 * 2. Try global scope (scope 0)
 * 3. Brute force search all scopes
 * 
 * @param symbolTable - The symbol table
 * @param symbolName - The symbol name
 * @param targetScopeId - The target scope ID
 * @returns The symbol info, or undefined if not found
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function findSymbolWithScopeFallback(symbolTable: any, symbolName: string, targetScopeId: number): any {
  // Save original scope
  const originalScopeId = symbolTable.getCurrentScopeId();
  
  try {
    // 1. Try target scope
    symbolTable.setCurrentScopeById(targetScopeId);
    let symbol = symbolTable.resolve(symbolName);
    if (symbol) {
      return symbol;
    }
    
    // 2. Try global scope
    if (targetScopeId !== 0) {
      symbolTable.setCurrentScopeById(0);
      symbol = symbolTable.resolve(symbolName);
      if (symbol) {
        return symbol;
      }
    }
    
    // 3. Brute force search all scopes
    for (let scopeId = 0; scopeId < 100; scopeId++) {
      const scope = symbolTable.getScopeById(scopeId);
      if (!scope) break;
      
      if (scope.symbols.has(symbolName)) {
        return scope.symbols.get(symbolName);
      }
    }
    
    return undefined;
  } finally {
    // Restore original scope
    symbolTable.setCurrentScopeById(originalScopeId);
  }
}

/**
 * Formats documentation for a symbol.
 * 
 * Format depends on symbol kind:
 * - Variables: Type, scope, declaration location
 * - Functions: Signature, parameters, return type
 * - Structs: Type definition
 * - Parameters: Type, scope context
 * 
 * @param symbol - The symbol info
 * @returns Formatted Markdown documentation
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatSymbolDocumentation(symbol: any): string {
  const parts: string[] = [];
  
  // Add symbol header with type and name
  if (symbol.type) {
    parts.push(`**${symbol.type}** \`${symbol.name}\`\n`);
  } else {
    parts.push(`**${symbol.kind}** \`${symbol.name}\`\n`);
  }
  
  // Add declaration location if available
  if (symbol.range) {
    const line = symbol.range.start.line + 1; // 1-indexed for display
    const kindLabel = symbol.kind === 'parameter' ? 'Parameter' :
                      symbol.kind === 'function' ? 'Function' :
                      symbol.kind === 'struct' ? 'Struct' :
                      symbol.kind === 'variable' ? 'Variable' :
                      'Symbol';
    parts.push(`${kindLabel} declared at line ${line}.\n`);
  }
  
  // Add scope information
  if (symbol.scopeId !== undefined) {
    if (symbol.scopeId === 0) {
      parts.push('*Scope*: global\n');
    } else {
      parts.push(`*Scope*: local (scope ${symbol.scopeId})\n`);
    }
  }
  
  // Add detail information (function signature, struct members, etc.)
  if (symbol.detail) {
    parts.push(`\n---\n\n${symbol.detail}\n`);
  }
  
  // Add existing documentation if available
  if (symbol.documentation) {
    parts.push(`\n${symbol.documentation}`);
  }
  
  return parts.join('\n');
}
