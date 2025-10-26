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
import { Position, CompletionList, CompletionItem, CompletionItemKind } from 'vscode-languageserver/node';
import { CRMLexer } from '../../parser/tokens.js';
import { parse } from '../../parser/parser.js';
import { buildSymbolTable } from '../../semantic/scope-builder.js';
import { SymbolTable } from '../../semantic/symbols.js';
import { CompletionEntry } from '../entities/completion-entry.js';
import { ApiReferenceCache } from '../entities/api-method.js';
import { ApiCacheAdapter } from '../adapters/api-cache-adapter.js';
import { AnyCstNode } from '../../semantic/semantic-diagnostics.js';
import { resolveSymbol } from '../../semantic/symbol-resolver.js';
import type { IToken } from 'chevrotain';

/**
 * Provides completion suggestions at a given position in the document.
 * 
 * @param document - The text document
 * @param position - The cursor position
 * @param apiCache - Optional API reference cache for API method completions (legacy)
 * @param apiCacheAdapter - Optional API cache adapter for enhanced completions
 * @returns CompletionList with all applicable completions, or empty list on error
 */
export function findCompletions(
  document: TextDocument,
  position: Position,
  apiCache?: ApiReferenceCache,
  apiCacheAdapter?: ApiCacheAdapter
): CompletionList {
  try {
    const code = document.getText();
    // Debug: log tokenization for failing tests
    // eslint-disable-next-line no-console
    console.debug('[findCompletions] start', { uri: document.uri, position });
    
    // 1. Tokenize the document
    const lexResult = CRMLexer.tokenize(code);
    // eslint-disable-next-line no-console
    console.debug('[findCompletions] tokens', lexResult.tokens.length, 'errors', lexResult.errors.length);
    if (lexResult.errors.length > 0) {
      return { isIncomplete: false, items: [] };
    }
    
  // 2. Parse to build CST
  const cst = parse(lexResult.tokens);
    // Debug: top-level CST nodes
    // eslint-disable-next-line no-console
    console.debug('[findCompletions] cstChildren', cst ? Object.keys((cst as AnyCstNode).children || {}) : undefined);
    if (cst && (cst as AnyCstNode).children?.functionDefinition) {
      // eslint-disable-next-line no-console
      console.debug('[findCompletions] functionDefChildren', Object.keys(((cst as AnyCstNode).children.functionDefinition[0] as AnyCstNode).children || {}));
      const block = ((cst as AnyCstNode).children.functionDefinition[0] as AnyCstNode).children.block?.[0] as AnyCstNode | undefined;
      if (block) {
        // eslint-disable-next-line no-console
        console.debug('[findCompletions] functionBlockChildren', Object.keys(block.children || {}));
      }
    }
    // 3. Build symbol table for symbol resolution (fallback to empty table if parse failed)
    const symbolTable: SymbolTable = cst
      ? buildSymbolTable(cst as unknown as AnyCstNode, code)
      : new SymbolTable();
    
  // 4. Detect completion context
  const context = detectCompletionContext(lexResult.tokens, position, code);
  const cursorOffset = positionToOffset(position, code);
        // Determine the initial scope based on cursor offset if available
        let initialScopeId = undefined as number | undefined;
        if (typeof (symbolTable.findScopeByOffset) === 'function') {
          initialScopeId = (symbolTable.findScopeByOffset as (offset: number) => number | undefined)(cursorOffset);
          // If we're at EOF (offset may equal source length), try offset-1 fallback
          if (initialScopeId === undefined && cursorOffset > 0) {
            initialScopeId = (symbolTable.findScopeByOffset as (offset: number) => number | undefined)(cursorOffset - 1);
          }
        } else {
          initialScopeId = symbolTable.getCurrentScopeId();
        }
    
  // Debug: token at cursor
    // eslint-disable-next-line no-console
    const tokenBeforeCursor = findTokenBeforePosition(lexResult.tokens, cursorOffset);
    // eslint-disable-next-line no-console
    console.debug('[findCompletions] tokenBeforeCursor', tokenBeforeCursor?.tokenType?.name, tokenBeforeCursor?.image, tokenBeforeCursor?.startOffset, tokenBeforeCursor?.endOffset);

  // Debug: symbol table scopes (for scope detection)
  // eslint-disable-next-line no-console,@typescript-eslint/no-explicit-any
  console.debug('[findCompletions] scopes', Array.from((symbolTable as any).scopes?.values?.() || []).map((s: any) => ({ id: s.id, start: s.startOffset, end: s.endOffset, parentId: s.parent?.id, symbols: Array.from(s.symbols.keys()) })));

  // Debug: lookup for var1
  // eslint-disable-next-line no-console,@typescript-eslint/no-explicit-any
  console.debug('[findCompletions] var1Symbol', (symbolTable as any).resolve ? (symbolTable as any).resolve('var1') : undefined);

    // If we couldn't find a scope by offset, try to recover using the token
    // immediately before the cursor. This helps with EOF and incomplete
    // block scenarios where the end offset may be missing.
    if (initialScopeId === undefined && tokenBeforeCursor && tokenBeforeCursor.startOffset !== undefined) {
      // Try finding scope by token offsets (start or end)
      try {
        if (typeof (symbolTable.findScopeByOffset) === 'function') {
          initialScopeId = (symbolTable.findScopeByOffset as (offset: number) => number | undefined)(tokenBeforeCursor.startOffset!);
          if (initialScopeId === undefined && tokenBeforeCursor.endOffset !== undefined) {
            initialScopeId = (symbolTable.findScopeByOffset as (offset: number) => number | undefined)(tokenBeforeCursor.endOffset);
          }
        }
      } catch {
        // ignore
      }

      // If still not found, try to locate the symbol by name and use its scope
      if (initialScopeId === undefined) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const scopes = (symbolTable as any).scopes as Map<number, any> | undefined;
        if (scopes) {
          for (const s of scopes.values()) {
            for (const sym of s.symbols.values()) {
              if (sym.name === tokenBeforeCursor.image) {
                initialScopeId = s.id;
                break;
              }
            }
            if (initialScopeId !== undefined) break;
          }
        }
      }

    // If still no scope found, pick the scope which has a symbol with the
    // nearest declaration before the cursor. This helps when scopes lack
    // explicit start/end offsets (e.g., incomplete blocks or parse recovery).
    if (initialScopeId === undefined && typeof cursorOffset === 'number') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const scopes = (symbolTable as any).scopes as Map<number, any> | undefined;
      if (scopes) {
        let bestScope: number | undefined;
        let bestDeclarationOffset = -1;
        for (const [sid, s] of scopes.entries()) {
          for (const sym of s.symbols.values()) {
            if (typeof sym.declarationStart === 'number' && sym.declarationStart <= cursorOffset) {
              if (sym.declarationStart > bestDeclarationOffset) {
                bestDeclarationOffset = sym.declarationStart;
                bestScope = sid;
              }
            }
          }
        }
        if (bestScope !== undefined) initialScopeId = bestScope;
      }
    }
    }

  // Debug: initial scope id after offset and fallback
  // eslint-disable-next-line no-console
  console.debug('[findCompletions] initialScopeId', initialScopeId);

  // 5. Collect completions based on context
    const items: CompletionItem[] = [];

    // Add symbol-based completions (variables, functions, structs)
    if (context.includeSymbols) {
      // If the initial scope ends at EOF, treat the declaration filter
      // offset as the end of the scope so that symbols declared earlier in
      // an unfinished function are visible. Otherwise use the cursor offset.
      let declarationFilterOffset = cursorOffset;
      if (typeof initialScopeId === 'number') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const startScope = (symbolTable as any).getScopeById(initialScopeId);
          if (startScope && typeof startScope.endOffset === 'number' && code && startScope.endOffset === code.length - 1) {
            // Only treat the scope end offset as a replacement for the cursor
            // filtering offset when the end offset was inferred (missing
            // closing brace). This avoids wrongly exposing later declarations
            // when the user is at an arbitrary cursor within a scope.
            const st = symbolTable as unknown as import('../../semantic/symbols.js').SymbolTable;
            const endInferred = typeof st.getScopeEndInferred === 'function' && st.getScopeEndInferred(startScope.id);
            if (endInferred) declarationFilterOffset = startScope.endOffset;
        }
      }
      addSymbolCompletions(items, symbolTable, context, initialScopeId, declarationFilterOffset);
    }
    
    // Add keyword completions
    if (context.includeKeywords) {
      addKeywordCompletions(items);
    }
    
    // Add API method completions
    if (context.includeApi && apiCache) {
      addApiCompletions(items, apiCache, context.prefix);
    }
    
    // Add global API methods (Void methods) and type member methods
    if (apiCacheAdapter) {
      if (context.filterToMembers && context.memberAccessPrefix) {
        // Add API methods for specific type (member access)
        addTypeMemberCompletions(items, apiCacheAdapter, context.memberAccessPrefix, symbolTable, cursorOffset);
      } else if (context.includeApi) {
        // Add global API methods (Void methods)
        addGlobalApiMethodCompletions(items, apiCacheAdapter, context.prefix);
      }
    }

    // Add struct member completions from symbol table (independent of API cache)
    if (context.filterToMembers && context.memberAccessPrefix) {
      addStructMemberCompletions(items, symbolTable, context.memberAccessPrefix);
    }
    
    // Mark as incomplete if we have a very large number of items
    const isIncomplete = items.length > 1000;
    
  // Debug: log item count and labels for failing tests
  // eslint-disable-next-line no-console
  console.debug('[findCompletions] items', items.length, items.map(i => i.label));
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
  prefix?: string;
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

  // Detect prefix when inside an identifier token (e.g., "myVar")
  if (tokenBeforeCursor.tokenType.name === 'Identifier' && tokenBeforeCursor.startOffset !== undefined && tokenBeforeCursor.endOffset !== undefined) {
    const prefixLen = offset - tokenBeforeCursor.startOffset;
    // Only treat as an identifier prefix when the cursor is inside the token
    // (or immediately after it). This avoids misclassifying an earlier
    // identifier as a prefix when the cursor is in trailing whitespace or at
    // EOF.
    if (prefixLen > 0 && offset <= tokenBeforeCursor.endOffset + 1) {
      const safeLen = Math.min(prefixLen, tokenBeforeCursor.image.length);
      context.prefix = tokenBeforeCursor.image.substring(0, safeLen);
      // When the user is typing an identifier prefix, reduce keywords but keep API methods 
      // for global function completion (like decode, print, etc.)
      context.includeKeywords = false;
      context.includeApi = true; // Keep API methods for global function completion
    }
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
    // Find the identifier or literal before the dot
    const tokenBeforeDot = findTokenBeforeToken(tokens, tokenBeforeCursor);
    if (tokenBeforeDot) {
      if (tokenBeforeDot.tokenType.name === 'Identifier') {
        context.includeSymbols = false; // Only members, not general symbols
        context.includeKeywords = false;
        context.includeApi = false;
        context.filterToMembers = true;
        context.memberAccessPrefix = tokenBeforeDot.image;
        return context;
      } else if (tokenBeforeDot.tokenType.name === 'StringLiteral') {
        // String literal member access (e.g., "hello".getLength())
        context.includeSymbols = false; // Only members, not general symbols
        context.includeKeywords = false;
        context.includeApi = false;
        context.filterToMembers = true;
        context.memberAccessPrefix = 'String'; // Treat as String type
        return context;
      } else if (tokenBeforeDot.tokenType.name === 'RBracket') {
        // Array index access (e.g., "strings[0]." or "matrix[0][1].")
        // Need to find the base variable before the LBracket
        const arrayInfo = findArrayBaseVariable(tokens, tokenBeforeDot);
        if (arrayInfo) {
          context.includeSymbols = false;
          context.includeKeywords = false;
          context.includeApi = false;
          context.filterToMembers = true;
          // Use special marker to indicate array indexing with depth info
          context.memberAccessPrefix = `__ARRAY_INDEX__:${arrayInfo.variableName}:${arrayInfo.arrayDepth}`;
          return context;
        }
      }
    }
  }
  
  // Fallback: Check if we're in a member access context by examining the text directly
  // This helps when tokenization is confused by malformed syntax
  const cursorOffset = positionToOffset(position, sourceCode);
  if (sourceCode && cursorOffset > 0) {
    // Look for pattern: identifier.{cursor} or identifier.{partial_text}{cursor}
    const beforeCursor = sourceCode.substring(Math.max(0, cursorOffset - 50), cursorOffset);
    
    // More flexible pattern that handles malformed syntax like aa.. or aa.; or aa.unknown
    // Look for identifier followed by dot, then anything (including more dots, semicolons, etc.)
    const memberAccessMatch = beforeCursor.match(/(\w+)\..*$/);
    
    if (memberAccessMatch) {
      const variableName = memberAccessMatch[1];
      context.includeSymbols = false;
      context.includeKeywords = false; 
      context.includeApi = false;
      context.filterToMembers = true;
      context.memberAccessPrefix = variableName;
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
  context: CompletionContext,
  initialScopeId?: number,
  cursorOffset?: number
): void {
  const currentScopeId = symbolTable.getCurrentScopeId();
  const startScopeId = typeof initialScopeId === 'number' ? initialScopeId : currentScopeId;
  
  // Collect all visible symbols by walking scope chain
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const visibleSymbols: Map<string, any> = new Map();
  
  // Start from current or provided scope and walk up to global scope
  let scopeId: number | undefined = startScopeId;
  // Debug: log scope selection info
  // eslint-disable-next-line no-console
  console.debug('[addSymbolCompletions] startScopeId', startScopeId, 'currentScopeId', currentScopeId, 'cursorOffset', cursorOffset);
  while (scopeId !== undefined) {
    const scope = symbolTable.getScopeById(scopeId);
    if (!scope) break;
    // Debug: record visited scope and its symbols
    // eslint-disable-next-line no-console
    console.debug('[addSymbolCompletions] visiting scope', scope.id, Array.from(scope.symbols.keys()));
    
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    visibleSymbols.forEach((symbol: any) => {
      // Debug: bail out early when investigating laterVar inclusion bug
      if (symbol.name === 'laterVar') {
        // eslint-disable-next-line no-console
        console.debug('[addSymbolCompletions] laterVar check', { declarationStart: symbol.declarationStart, cursorOffset });
      }
      // Debug: log symbol declaration and visibility
      // eslint-disable-next-line no-console
      console.debug('[findCompletions] symbol', { name: symbol.name, declarationStart: symbol.declarationStart, scopeId: symbol.scopeId });
    // Filter by typed prefix (if present)
    if (context.prefix && !symbol.name.startsWith(context.prefix)) {
      return;
    }
    // Filter out symbols declared after the cursor
    if (typeof cursorOffset === 'number' && symbol.declarationStart !== undefined) {
      if (symbol.declarationStart > cursorOffset) return; // declared later in source
    }
    // Filter by typed prefix (if any)
    if (context.memberAccessPrefix) {
      // we are in member access; skip general symbols
    }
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
    
  // Debug: log the completion being added
  // eslint-disable-next-line no-console
  console.debug('[findCompletions] addingCompletion', completion.label);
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
  { keyword: 'void', doc: 'Void type (no return value, lowercase)' },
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
function addApiCompletions(items: CompletionItem[], apiCache: ApiReferenceCache, prefix?: string): void {
  const methods = apiCache.getAllMethods();
  
  methods.forEach((method) => {
    if (prefix && !method.name.startsWith(prefix)) return;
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

  // First pass: look for exact start position matches (highest priority)
  for (const token of tokens) {
    if (token.startOffset === offset) {
      return token;
    }
  }

  // Second pass: look for tokens the cursor is inside
  for (const token of tokens) {
    if (token.startOffset === undefined || token.endOffset === undefined) continue;

    // If cursor is inside this token (including right after last char), return it
    if (token.startOffset < offset && offset <= token.endOffset + 1) {
      return token;
    }

    // Otherwise, token ends before cursor - remember as previous
    if (token.endOffset < offset) {
      beforeToken = token;
      continue;
    }

    // We've passed the cursor position and not inside any token
    break;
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
/**
 * Finds the base variable name and array access depth for expressions like "strings[0]" or "matrix[0][1]"
 * Given the RBracket token, walks backwards to find the variable name and counts array dimensions
 */
function findArrayBaseVariable(tokens: IToken[], rBracketToken: IToken): { variableName: string; arrayDepth: number } | null {
  const tokenIndex = tokens.indexOf(rBracketToken);
  if (tokenIndex === -1) return null;
  
  // Walk backwards to find all array access levels
  let bracketDepth = 1; // Start with 1 since we're at RBracket
  let arrayAccessCount = 0;
  let variableName: string | null = null;
  
  for (let i = tokenIndex - 1; i >= 0; i--) {
    const token = tokens[i];
    
    if (token.tokenType.name === 'RBracket') {
      bracketDepth++;
    } else if (token.tokenType.name === 'LBracket') {
      bracketDepth--;
      if (bracketDepth === 0) {
        arrayAccessCount++;
        
        // Look at what's before this LBracket
        if (i > 0) {
          const beforeToken = tokens[i - 1];
          if (beforeToken.tokenType.name === 'Identifier') {
            // This is the base variable (e.g., "matrix" in "matrix[0][1]")
            variableName = beforeToken.image;
            break;
          } else if (beforeToken.tokenType.name === 'RBracket') {
            // This is nested array access, continue backwards
            continue;
          }
        }
        break;
      }
    }
  }
  
  if (variableName) {
    return { variableName, arrayDepth: arrayAccessCount };
  }
  
  return null;
}

/**
 * Finds the previous token in the token array.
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

/**
 * Adds global API method completions (methods from the global/Void namespace).
 * These are methods that can be called without a receiver object.
 * 
 * @param items - Array to append completions to
 * @param apiCacheAdapter - The API cache adapter
 * @param prefix - Optional prefix to filter methods
 */
function addGlobalApiMethodCompletions(
  items: CompletionItem[], 
  apiCacheAdapter: ApiCacheAdapter, 
  prefix?: string
): void {
  // Get global methods (from null namespace or 'methods' container)
  const globalMethods = apiCacheAdapter.getMethodsInNamespace(null);
  
  // Also get methods from 'Void' namespace (these are global functions in CRMScript)
  const voidMethods = apiCacheAdapter.getMethodsInNamespace('Void');
  globalMethods.push(...voidMethods);
  
  // Also try to get methods from 'methods' container type
  try {
    const methodsContainerMembers = apiCacheAdapter.getTypeMembers('methods');
    for (const member of methodsContainerMembers) {
      if (member.type === 'Method' || member.type === 'Property') {
        // Convert to EntityApiMethod format
        const globalMethod = {
          name: member.name,
          namespace: null,
          parameters: apiCacheAdapter.getMember(member.uid)?.syntax?.content ? 
            [] : [], // TODO: Parse parameters from syntax
          returnType: member.syntax?.return || null,
          description: member.summary || null,
          example: member.example?.join('\n') || null,
          deprecated: false,
          source: 'api-reference.yaml',
        };
        globalMethods.push(globalMethod);
      }
    }
  } catch (error) {
    // Ignore if 'methods' container doesn't exist
  }
  
  globalMethods.forEach((method) => {
    if (prefix && !method.name.toLowerCase().startsWith(prefix.toLowerCase())) {
      return;
    }
    
    // Format signature for global method
    const params = method.parameters || [];
    const paramStr = params
      .map((p) => `${p.name}: ${p.type}`)
      .join(', ');
    
    const returnType = method.returnType || 'Void';
    const signature = `${returnType} ${method.name}(${paramStr})`;
    
    const completion = CompletionEntry.createApiMethod(
      method.name,
      signature,
      method.description || undefined,
      'Global' // Show as global namespace
    );
    
    // Store method ID in data for lazy resolution
    completion.data = {
      apiMethodId: method.name,
      isGlobal: true,
    };
    
    items.push(completion);
  });
}

/**
 * Adds API method completions for a specific type (member access completions).
 * These are methods that can be called on instances of the type.
 * 
 * @param items - Array to append completions to
 * @param apiCacheAdapter - The API cache adapter
 * @param variableName - The name of the variable to get type for (or special marker for array indexing)
 * @param symbolTable - Symbol table for type resolution
 * @param _cursorOffset - Current cursor offset for scope resolution (unused for now)
 */
function addTypeMemberCompletions(
  items: CompletionItem[], 
  apiCacheAdapter: ApiCacheAdapter, 
  variableName: string,
  symbolTable: SymbolTable,
  _cursorOffset: number
): void {
  // eslint-disable-next-line no-console
  console.debug('[addTypeMemberCompletions] called with variableName:', variableName);
  
  // Check if this is array indexing context (from findArrayBaseVariable)
  const isArrayIndexing = variableName.startsWith('__ARRAY_INDEX__:');
  let actualVariableName = variableName;
  let arrayDepth = 1; // Default to 1 for backwards compatibility
  
  if (isArrayIndexing) {
    const parts = variableName.split(':');
    actualVariableName = parts[1] || variableName;
    arrayDepth = parseInt(parts[2]) || 1;
    // eslint-disable-next-line no-console
    console.debug('[addTypeMemberCompletions] array indexing detected, variable:', actualVariableName, 'depth:', arrayDepth);
  }
  
  // First, try to resolve the variable to get its type
  let typeName: string | undefined;
  
  try {
    const symbol = resolveSymbol(symbolTable, actualVariableName);
    // eslint-disable-next-line no-console
    console.debug('[addTypeMemberCompletions] resolved symbol:', symbol);
    if (symbol && symbol.type) {
      typeName = symbol.type;
      
      // If this is array indexing, strip the appropriate number of array dimensions
      if (isArrayIndexing) {
        let tempType = typeName;
        for (let i = 0; i < arrayDepth && tempType.endsWith('[]'); i++) {
          tempType = tempType.slice(0, -2);
        }
        typeName = tempType;
        // eslint-disable-next-line no-console
        console.debug(`[addTypeMemberCompletions] array indexing, stripped ${arrayDepth} dimensions, element type:`, typeName);
      }
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.debug('[addTypeMemberCompletions] symbol resolution failed:', error);
    // If resolution fails, assume the variable name itself is the type name
    typeName = actualVariableName;
  }
  
  // If we couldn't determine the type, try the variable name as type name
  if (!typeName) {
    typeName = actualVariableName;
  }
  
  // Also try to manually check the symbol table's scopes for debugging
  // eslint-disable-next-line no-console
  console.debug('[addTypeMemberCompletions] manually checking symbol table for', actualVariableName);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scopes = (symbolTable as any).scopes as Map<number, any> | undefined;
  if (scopes) {
    for (const [scopeId, scope] of scopes.entries()) {
      if (scope.symbols.has(actualVariableName)) {
        const manualSymbol = scope.symbols.get(actualVariableName);
        // eslint-disable-next-line no-console
        console.debug('[addTypeMemberCompletions] found symbol manually in scope', scopeId, ':', manualSymbol);
        if (manualSymbol && manualSymbol.type) {
          typeName = manualSymbol.type;
          // eslint-disable-next-line no-console
          console.debug('[addTypeMemberCompletions] overriding typeName from manual search:', typeName);
          
          // If this is array indexing, strip the appropriate number of array dimensions
          if (isArrayIndexing && typeName) {
            let tempType = typeName;
            for (let i = 0; i < arrayDepth && tempType.endsWith('[]'); i++) {
              tempType = tempType.slice(0, -2);
            }
            typeName = tempType;
            // eslint-disable-next-line no-console
            console.debug(`[addTypeMemberCompletions] array indexing, stripped ${arrayDepth} dimensions, element type:`, typeName);
          }
        }
        break;
      }
    }
  }
  
  // eslint-disable-next-line no-console
  console.debug('[addTypeMemberCompletions] using typeName:', typeName);
  
  // Ensure typeName is defined before calling getTypeMembers
  if (!typeName) {
    // eslint-disable-next-line no-console
    console.debug('[addTypeMemberCompletions] no typeName determined, cannot get members');
    return;
  }
  
  // Map array types to Array for API method lookup
  // String[], Integer[], etc. should all map to Array type
  let apiTypeName = typeName;
  if (typeName.endsWith('[]')) {
    apiTypeName = 'Array';
    // eslint-disable-next-line no-console
    console.debug('[addTypeMemberCompletions] mapped array type', typeName, 'to', apiTypeName);
  }
  
  // Get the type's members
  const typeMembers = apiCacheAdapter.getTypeMembers(apiTypeName);
  // eslint-disable-next-line no-console
  console.debug('[addTypeMemberCompletions] typeMembers count:', typeMembers.length);
  
  typeMembers.forEach((member) => {
    if (member.type === 'Method' || member.type === 'Property') {
      // Parse parameters from syntax if available
      const parameters: { name: string; type: string }[] = [];
      if (member.syntax?.content) {
        // Basic parameter parsing - could be enhanced
        try {
          const paramMatch = member.syntax.content.match(/\(([^)]*)\)/);
          if (paramMatch && paramMatch[1]) {
            const paramStr = paramMatch[1].trim();
            if (paramStr) {
              const params = paramStr.split(',');
              for (const param of params) {
                const cleanParam = param.trim();
                if (cleanParam) {
                  const parts = cleanParam.split(/\s+/);
                  if (parts.length >= 2) {
                    parameters.push({
                      name: parts[parts.length - 1],
                      type: parts.slice(0, -1).join(' ')
                    });
                  }
                }
              }
            }
          }
        } catch (error) {
          // Ignore parsing errors
        }
      }
      
      // Format signature for type method
      const paramStr = parameters
        .map((p) => `${p.name}: ${p.type}`)
        .join(', ');
      
      const returnType = member.syntax?.return || 'Void';
      const signature = `${returnType} ${member.name}(${paramStr})`;
      
      const completion = CompletionEntry.createApiMethod(
        member.name,
        signature,
        member.summary || undefined
        // Don't pass typeName as namespace for member access - user expects just method names
      );
      
      // Store member ID in data for lazy resolution
      completion.data = {
        apiMemberId: member.uid,
        typeName: typeName,
      };
      
      items.push(completion);
    }
  });
}

/**
 * Adds struct member completions from the symbol table for member access.
 * 
 * @param items - Array to append completions to
 * @param symbolTable - Symbol table containing struct member symbols
 * @param variableName - Name of the variable for member access (e.g., "c" in "c.")
 */
function addStructMemberCompletions(
  items: CompletionItem[],
  symbolTable: SymbolTable,
  variableName: string
): void {
  // Find the variable in the symbol table manually
  let typeName: string | undefined;
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allScopes = (symbolTable as any).scopes as Map<number, any> | undefined;
  if (allScopes) {
    // Search all scopes for the variable
    for (const [, scope] of allScopes.entries()) {
      if (scope.symbols.has(variableName)) {
        const symbol = scope.symbols.get(variableName);
        if (symbol && symbol.type) {
          typeName = symbol.type;
          break;
        }
      }
    }
  }

  if (!typeName) {
    return;
  }
  
  // Find all struct members in the symbol table that belong to this struct type
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const structScopes = (symbolTable as any).scopes as Map<number, any> | undefined;
  if (structScopes) {
    for (const [, scope] of structScopes.entries()) {
      for (const [symbolName, symbol] of scope.symbols.entries()) {
        if (symbol.kind === 'structMember' && symbol.parentStruct === typeName) {
          // Create completion item for struct member that belongs to this specific struct
          const completion: CompletionItem = {
            label: symbolName,
            kind: CompletionItemKind.Property,
            detail: `${symbol.type} ${symbolName}`,
            documentation: `Struct member: ${symbol.type} ${symbolName}`,
            sortText: `0-${symbolName}`, // High priority for struct members
            insertText: symbolName
          };
          
          items.push(completion);
        }
      }
    }
  }
}
