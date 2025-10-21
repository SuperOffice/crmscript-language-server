/**
 * textDocument/completion handler (T144)
 * 
 * Provides completion suggestions at a given position in the document.
 * Based on data-model.md section 4.1 and LSP textDocument/completion specification.
 * 
 * Returns context-aware completions:
 * - Local variables, parameters (highest priority "0_")
 * - Global variables, functions, structs, keywords (medium priority "1_")
 * - API methods from YAML (lowest priority "2_")
 * 
 * Context detection:
 * - After "struct" keyword → only struct types
 * - After dot operator → only struct members
 * - General context → all visible symbols + keywords + API methods
 */

import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position, CompletionList, CompletionItem } from 'vscode-languageserver/node';
import { CRMLexer } from '../../parser/tokens.js';
import { parse } from '../../parser/parser.js';
import { buildSymbolTable } from '../../semantic/scope-builder.js';
import { CompletionEntry } from '../entities/completion-entry.js';
import { ApiReferenceCache } from '../entities/api-method.js';
import { AnyCstNode } from '../../semantic/semantic-diagnostics.js';
import type { IToken } from 'chevrotain';

/**
 * Provides completion suggestions at a given position in the document.
 * 
 * @param document - The text document
 * @param position - The cursor position
 * @param apiCache - Optional API reference cache for API method completions
 * @returns CompletionList with all applicable completions, or empty list on error
 */
export function findCompletions(
  document: TextDocument,
  position: Position,
  apiCache?: ApiReferenceCache
): CompletionList {
  try {
    const code = document.getText();
    
    // 1. Tokenize the document
    const lexResult = CRMLexer.tokenize(code);
    if (lexResult.errors.length > 0) {
      return { isIncomplete: false, items: [] };
    }
    
    // 2. Parse to build CST
    const cst = parse(lexResult.tokens);
    if (!cst) {
      return { isIncomplete: false, items: [] };
    }
    
    // 3. Build symbol table for symbol resolution
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);
    
    // 4. Detect completion context
    const context = detectCompletionContext(lexResult.tokens, position, code);
    
    // 5. Collect completions based on context
    const items: CompletionItem[] = [];
    
    // Add symbol-based completions (variables, functions, structs)
    if (context.includeSymbols) {
      addSymbolCompletions(items, symbolTable, context);
    }
    
    // Add keyword completions
    if (context.includeKeywords) {
      addKeywordCompletions(items);
    }
    
    // Add API method completions
    if (context.includeApi && apiCache) {
      addApiCompletions(items, apiCache);
    }
    
    // Mark as incomplete if we have a very large number of items
    const isIncomplete = items.length > 1000;
    
    return { isIncomplete, items };
  } catch (error) {
    // Silent failure - return empty list
    return { isIncomplete: false, items: [] };
  }
}

/**
 * Completion context detected from surrounding tokens.
 */
interface CompletionContext {
  includeSymbols: boolean;
  includeKeywords: boolean;
  includeApi: boolean;
  filterToStructs: boolean;
  filterToMembers: boolean;
  memberAccessPrefix?: string; // For dot notation like "myStruct."
}

/**
 * Detects the completion context by examining tokens before the cursor.
 * 
 * Context detection rules:
 * - After "struct" keyword → only struct types
 * - After dot operator → only members of preceding symbol (future enhancement)
 * - Default → all symbols + keywords + API
 * 
 * @param tokens - All tokens in the document
 * @param position - The cursor position
 * @param sourceCode - The full source code
 * @returns CompletionContext describing what to include
 */
function detectCompletionContext(
  tokens: IToken[],
  position: Position,
  sourceCode: string
): CompletionContext {
  // Default context: include everything
  const context: CompletionContext = {
    includeSymbols: true,
    includeKeywords: true,
    includeApi: true,
    filterToStructs: false,
    filterToMembers: false,
  };
  
  // Find token immediately before cursor
  const offset = positionToOffset(position, sourceCode);
  const tokenBeforeCursor = findTokenBeforePosition(tokens, offset);
  
  if (!tokenBeforeCursor) {
    return context;
  }
  
  // Check if we're after "struct" keyword
  if (tokenBeforeCursor.tokenType.name === 'Struct') {
    context.includeSymbols = true;
    context.includeKeywords = false;
    context.includeApi = false;
    context.filterToStructs = true;
    return context;
  }
  
  // Check if we're after dot operator (member access)
  if (tokenBeforeCursor.tokenType.name === 'Dot') {
    // Find the identifier before the dot
    const identifierBeforeDot = findTokenBeforeToken(tokens, tokenBeforeCursor);
    if (identifierBeforeDot && identifierBeforeDot.tokenType.name === 'Identifier') {
      context.includeSymbols = false; // Only members, not general symbols
      context.includeKeywords = false;
      context.includeApi = false;
      context.filterToMembers = true;
      context.memberAccessPrefix = identifierBeforeDot.image;
      return context;
    }
  }
  
  return context;
}

/**
 * Adds completions from the symbol table (variables, functions, structs).
 * 
 * Filters symbols by:
 * - Scope visibility (only symbols visible at cursor position)
 * - Context filtering (only structs if after "struct" keyword)
 * 
 * @param items - Array to append completions to
 * @param symbolTable - The symbol table from semantic analysis
 * @param context - The completion context
 */
function addSymbolCompletions(
  items: CompletionItem[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  symbolTable: any,
  context: CompletionContext
): void {
  const currentScopeId = symbolTable.getCurrentScopeId();
  
  // Collect all visible symbols by walking scope chain
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const visibleSymbols: Map<string, any> = new Map();
  
  // Start from current scope and walk up to global scope
  let scopeId: number | undefined = currentScopeId;
  while (scopeId !== undefined) {
    const scope = symbolTable.getScopeById(scopeId);
    if (!scope) break;
    
    // Add symbols from this scope (don't overwrite - inner scopes shadow outer)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    scope.symbols.forEach((symbol: any, name: string) => {
      if (!visibleSymbols.has(name)) {
        visibleSymbols.set(name, symbol);
      }
    });
    
    // Move to parent scope
    scopeId = scope.parent?.id;
  }
  
  // Convert symbols to completions
  visibleSymbols.forEach((symbol) => {
    // Apply context filtering
    if (context.filterToStructs && symbol.kind !== 'struct') {
      return; // Skip non-struct symbols when filtering to structs
    }
    
    if (context.filterToMembers && symbol.kind !== 'structMember') {
      return; // Skip non-member symbols when filtering to members
    }
    
    // Create appropriate completion based on symbol kind
    let completion: CompletionItem;
    
    switch (symbol.kind) {
      case 'variable': {
        // Determine if local or global based on scope
        const isGlobal = symbol.scopeId === 0;
        if (isGlobal) {
          completion = CompletionEntry.createGlobalVariable(
            symbol.name,
            symbol.type || 'Unknown',
            symbol.documentation
          );
        } else {
          completion = CompletionEntry.createLocalVariable(
            symbol.name,
            symbol.type || 'Unknown',
            symbol.documentation
          );
        }
        break;
      }
      
      case 'parameter': {
        completion = CompletionEntry.createParameter(
          symbol.name,
          symbol.type || 'Unknown',
          symbol.documentation
        );
        break;
      }
      
      case 'function': {
        // Use function signature from detail field
        const signature = symbol.detail || null;
        const isLocal = symbol.scopeId !== 0;
        
        completion = CompletionEntry.createFunction(
          symbol.name,
          signature,
          symbol.documentation,
          isLocal
        );
        break;
      }
      
      case 'struct': {
        const isLocal = symbol.scopeId !== 0;
        completion = CompletionEntry.createStruct(
          symbol.name,
          symbol.documentation,
          isLocal
        );
        break;
      }
      
      case 'structMember': {
        completion = CompletionEntry.createStructMember(
          symbol.name,
          symbol.type || 'Unknown',
          symbol.documentation
        );
        break;
      }
      
      default:
        // Unknown symbol kind - skip
        return;
    }
    
    // Store symbol ID in data for lazy resolution
    completion.data = {
      symbolId: `${symbol.scopeId}:${symbol.name}`,
    };
    
    items.push(completion);
  });
}

/**
 * Adds keyword completions to the list.
 * 
 * Keywords include:
 * - Type keywords: Integer, String, Bool, Float, Void, DateTime
 * - Control flow: If, Else, While, For, Foreach, In, Return
 * - Declaration keywords: Struct, Include
 * - Literals: True, False
 * 
 * @param items - Array to append completions to
 */
function addKeywordCompletions(items: CompletionItem[]): void {
  const keywords = [
    // Type keywords
    { keyword: 'Integer', doc: 'Integer type' },
    { keyword: 'String', doc: 'String type' },
    { keyword: 'Bool', doc: 'Boolean type' },
    { keyword: 'Float', doc: 'Floating-point type' },
    { keyword: 'Void', doc: 'Void type (no return value)' },
    { keyword: 'DateTime', doc: 'DateTime type' },
    
    // Control flow keywords
    { keyword: 'if', doc: 'Conditional statement' },
    { keyword: 'else', doc: 'Alternative branch of conditional' },
    { keyword: 'while', doc: 'While loop' },
    { keyword: 'for', doc: 'For loop' },
    { keyword: 'foreach', doc: 'Foreach loop over collection' },
    { keyword: 'in', doc: 'In operator for foreach' },
    { keyword: 'return', doc: 'Return statement' },
    
    // Declaration keywords
    { keyword: 'struct', doc: 'Struct type definition' },
    { keyword: 'include', doc: 'Include external file' },
    
    // Literals
    { keyword: 'true', doc: 'Boolean true literal' },
    { keyword: 'false', doc: 'Boolean false literal' },
  ];
  
  keywords.forEach(({ keyword, doc }) => {
    const completion = CompletionEntry.createKeyword(keyword, doc);
    items.push(completion);
  });
}

/**
 * Adds API method completions from the API reference cache.
 * 
 * @param items - Array to append completions to
 * @param apiCache - The API reference cache
 */
function addApiCompletions(items: CompletionItem[], apiCache: ApiReferenceCache): void {
  const methods = apiCache.getAllMethods();
  
  methods.forEach((method) => {
    // Format signature for API method
    const signature = formatApiMethodSignature(method);
    
    const completion = CompletionEntry.createApiMethod(
      method.name,
      signature,
      method.description || undefined,
      method.namespace || undefined
    );
    
    // Store method ID in data for lazy resolution
    completion.data = {
      apiMethodId: method.namespace ? `${method.namespace}.${method.name}` : method.name,
    };
    
    items.push(completion);
  });
}

/**
 * Formats an API method signature for display.
 * 
 * Format: "returnType methodName(param1: Type1, param2: Type2)"
 * 
 * @param method - The API method
 * @returns Formatted signature string
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatApiMethodSignature(method: any): string {
  const params = method.parameters || [];
  const paramStr = params
    .map((p: { name: string; type: string }) => `${p.name}: ${p.type}`)
    .join(', ');
  
  const returnType = method.returnType || 'Void';
  return `${returnType} ${method.name}(${paramStr})`;
}

/**
 * Finds the token immediately before the given position.
 * Returns null if no token found before position.
 * 
 * @param tokens - All tokens in the document
 * @param offset - The byte offset of the cursor
 * @returns The token before position, or null
 */
function findTokenBeforePosition(tokens: IToken[], offset: number): IToken | null {
  let beforeToken: IToken | null = null;
  
  for (const token of tokens) {
    if (token.startOffset === undefined || token.endOffset === undefined) continue;
    
    // Token is before cursor if it ends before the cursor position
    if (token.endOffset < offset) {
      beforeToken = token;
    } else {
      // We've passed the cursor position
      break;
    }
  }
  
  return beforeToken;
}

/**
 * Finds the token immediately before the given token.
 * Returns null if no token found.
 * 
 * @param tokens - All tokens in the document
 * @param targetToken - The target token
 * @returns The token before target, or null
 */
function findTokenBeforeToken(tokens: IToken[], targetToken: IToken): IToken | null {
  let beforeToken: IToken | null = null;
  
  for (const token of tokens) {
    if (token === targetToken) {
      return beforeToken;
    }
    beforeToken = token;
  }
  
  return null;
}

/**
 * Converts a Position (line/character) to a byte offset in the source code.
 * 
 * @param position - The line/character position
 * @param sourceCode - The full source code
 * @returns The byte offset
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
