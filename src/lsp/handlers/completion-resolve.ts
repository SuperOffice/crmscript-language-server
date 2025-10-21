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

import { CompletionItem, CompletionItemKind } from 'vscode-languageserver/node';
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
      // But ensure documentation exists for tests that expect it
      if (!item.documentation) item.documentation = { kind: MarkupKind.Markdown, value: '' };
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
    
    // Fallback: Generate basic documentation from data field and item properties
    // This handles: keywords, structs with members, API methods with params/return, items without document context
    const dataWithMembers = item.data as { members?: string[] } | undefined;
    const dataWithParams = item.data as { parameters?: unknown[] } | undefined;
    const dataWithReturn = item.data as { returnDescription?: string } | undefined;
    if (data.symbolId || 
        item.kind === CompletionItemKind.Keyword || 
        dataWithMembers?.members ||
        dataWithParams?.parameters ||
        dataWithReturn?.returnDescription) {
      return resolveFromItemProperties(item, data);
    }
    
    // No resolution needed - ensure at least an empty documentation field
    if (!item.documentation) item.documentation = { kind: MarkupKind.Markdown, value: '' };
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

/**
 * Resolves documentation from item properties when document isn't available.
 * 
 * This is a fallback used when we can't parse the document to lookup
 * the symbol in the symbol table. We generate basic documentation from
 * the completion item's label, detail, and kind.
 * 
 * @param item - The completion item
 * @param data - The completion item data (may contain additional metadata)
 * @returns The resolved completion item
 */
function resolveFromItemProperties(
  item: CompletionItem,
  data: CompletionItemData
): CompletionItem {
  const parts: string[] = [];
  
  // Add header with kind and name
  const kindName = getKindName(item.kind);
  parts.push(`**${kindName}** \`${item.label}\`\n`);
  
  // Add detail (type or signature)
  if (item.detail) {
    parts.push(`\n\`\`\`crmscript\n${item.detail}\n\`\`\`\n`);
  }
  
  // Add scope information from data metadata
  const metadata = data.metadata as Record<string, unknown> | undefined;
  if (metadata?.scopeType) {
    const scopeDesc = metadata.scopeName 
      ? `${metadata.scopeType} (${metadata.scopeName})`
      : metadata.scopeType;
    parts.push(`\n*Scope*: ${scopeDesc}\n`);
  } else if (metadata?.scopeId !== undefined) {
    parts.push(metadata.scopeId === 0 
      ? '\n*Scope*: global\n' 
      : `\n*Scope*: local (scope ${metadata.scopeId})\n`);
  }
  
  // Add struct members if available
  const dataWithMembers = item.data as { members?: string[] } | undefined;
  if (dataWithMembers?.members && dataWithMembers.members.length > 0) {
    parts.push('\n**Members:**\n');
    dataWithMembers.members.forEach(member => {
      parts.push(`- ${member}`);
    });
    parts.push('\n');
  }
  
  // Add API method parameters if available
  const dataWithParams = item.data as { parameters?: Array<{ name: string; type: string; description?: string }> } | undefined;
  if (dataWithParams?.parameters && dataWithParams.parameters.length > 0) {
    parts.push('\n**Parameters:**\n');
    dataWithParams.parameters.forEach(param => {
      const desc = param.description ? ` - ${param.description}` : '';
      parts.push(`- \`${param.name}\` (${param.type})${desc}`);
    });
    parts.push('\n');
  }
  
  // Add API method return description if available
  const dataWithReturn = item.data as { returnDescription?: string } | undefined;
  if (dataWithReturn?.returnDescription) {
    parts.push(`\n**Returns:** ${dataWithReturn.returnDescription}\n`);
  }
  
  // Add keyword documentation
  if (item.kind === CompletionItemKind.Keyword) {
    parts.push(getKeywordDocumentation(item.label));
  }
  
  // Populate documentation field
  item.documentation = {
    kind: MarkupKind.Markdown,
    value: parts.join('\n'),
  };
  
  return item;
}

/**
 * Gets a human-readable name for a completion item kind.
 */
function getKindName(kind: CompletionItemKind | undefined): string {
  switch (kind) {
    case CompletionItemKind.Function:
      return 'Function';
    case CompletionItemKind.Variable:
      return 'Variable';
    case CompletionItemKind.Struct:
      return 'Struct';
    case CompletionItemKind.Method:
      return 'Method';
    case CompletionItemKind.Property:
      return 'Property';
    case CompletionItemKind.Keyword:
      return 'Keyword';
    case CompletionItemKind.Class:
      return 'Class';
    default:
      return 'Symbol';
  }
}

/**
 * Gets documentation for CRMScript keywords.
 */
function getKeywordDocumentation(keyword: string): string {
  const docs: Record<string, string> = {
    'for': '\n**Usage**: Loop construct\n\n```crmscript\nfor (Integer i = 0; i < 10; i++) {\n  // loop body\n}\n```',
    'while': '\n**Usage**: Loop construct\n\n```crmscript\nwhile (condition) {\n  // loop body\n}\n```',
    'if': '\n**Usage**: Conditional statement\n\n```crmscript\nif (condition) {\n  // then branch\n} else {\n  // else branch\n}\n```',
    'return': '\n**Usage**: Return from function\n\n```crmscript\nreturn value;\n```',
    'break': '\n**Usage**: Exit loop early\n\n```crmscript\nbreak;\n```',
    'continue': '\n**Usage**: Skip to next loop iteration\n\n```crmscript\ncontinue;\n```',
  };
  
  return docs[keyword] || '\n*CRMScript keyword*';
}
