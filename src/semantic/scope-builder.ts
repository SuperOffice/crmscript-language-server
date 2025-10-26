import type { AnyCstNode } from '../semantic/semantic-diagnostics';
import { SymbolTable } from './symbols';
import { extractFunctionSignature } from './signature-extractor';
import { IToken } from 'chevrotain';
// Import tokens only when needed in fallback paths to avoid unused import warnings
import { Range, Position } from 'vscode-languageserver/node';

// Performance optimization: disable debug logging in production
const DEBUG_SCOPE_BUILDER = process.env.DEBUG_SCOPE_BUILDER === 'true';

export function buildSymbolTable(cst: AnyCstNode, sourceCode?: string): SymbolTable {
  const table = new SymbolTable();
  const functionStack: string[] = [];
  let insideStructDefinition = false; // Track when we're processing struct members
  let currentStructName: string | undefined; // Track which struct we're currently defining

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
    // Helper to scan tokens inside a CST node and compute start/end offsets
    let startOffset: number | undefined;
    let endOffset: number | undefined;
    function scanTokens(n?: AnyCstNode, collector?: IToken[]): void {
      if (!n || !n.children) return;
      for (const k of Object.keys(n.children)) {
        for (const ch of n.children[k]) {
          const maybe = ch as unknown as { tokenType?: unknown; startOffset?: number; endOffset?: number };
          // Only collect tokens with finite offsets; skip parser recovery artifacts
          // that may have NaN offsets.
          if (maybe && maybe.tokenType !== undefined && typeof maybe.startOffset === 'number' && Number.isFinite(maybe.startOffset) && typeof maybe.endOffset === 'number' && Number.isFinite(maybe.endOffset)) {
            const t = ch as unknown as IToken;
            // Collect token if requested
            if (collector) collector.push(t);
            if (startOffset === undefined || t.startOffset! < startOffset) startOffset = t.startOffset;
            if (endOffset === undefined || t.endOffset! > endOffset) endOffset = t.endOffset;
          } else {
            scanTokens(ch as AnyCstNode, collector);
          }
        }
      }
    }
    // Compute block offsets by scanning tokens and matching braces
    function computeBlockRange(bnode?: AnyCstNode, anchorOffset?: number): { start?: number; end?: number; hasLCurly: boolean; hasRCurly: boolean } {
      const result = { start: undefined as number | undefined, end: undefined as number | undefined, hasLCurly: false, hasRCurly: false };
      if (!bnode || !bnode.children) return result;
      const tokens: IToken[] = [];
      // Collect tokens only from this node's subtree using local offsets to
      // avoid clobbering the outer startOffset/endOffset used elsewhere in
      // the walk() function.
      let localStart: number | undefined;
      let localEnd: number | undefined;
  function collectTokens(n?: AnyCstNode): void {
        if (!n || !n.children) return;
        for (const k of Object.keys(n.children)) {
          for (const ch of n.children[k]) {
            const maybe = ch as unknown as { tokenType?: unknown; startOffset?: number; endOffset?: number };
            // Only collect tokens that have a finite start/end offset. Some
            // parser recovery artifacts may lack offsets (NaN/undefined).
            if (maybe && maybe.tokenType !== undefined && typeof maybe.startOffset === 'number' && Number.isFinite(maybe.startOffset) && typeof maybe.endOffset === 'number' && Number.isFinite(maybe.endOffset)) {
              const t = ch as unknown as IToken;
              tokens.push(t);
              if (localStart === undefined || t.startOffset! < localStart) localStart = t.startOffset;
              if (localEnd === undefined || t.endOffset! > localEnd) localEnd = t.endOffset;
            } else {
              collectTokens(ch as AnyCstNode);
            }
          }
        }
      }
      collectTokens(bnode);
  // Ensure tokens are in source order; some CST traversals can
  // produce tokens in a non-linear order which breaks brace matching.
  tokens.sort((a, b) => (a.startOffset! - b.startOffset!));
  // Debug: print tokens scanned for this node (useful while diagnosing)
  if (DEBUG_SCOPE_BUILDER) {
    // eslint-disable-next-line no-console
    console.debug('[computeBlockRange] tokens', tokens.map(t => `${(t.tokenType as { name?: string }).name}(${t.image}) [${t.startOffset}-${t.endOffset}]`));
  }
      // Find the first LCurly in this node's tokens. If an anchorOffset is
      // provided prefer the first LCurly after that offset (useful for
      // finding a loop's body after the header closing paren).
      const lidx = typeof anchorOffset === 'number'
        ? tokens.findIndex(t => (t.tokenType as { name?: string }).name === 'LCurly' && t.startOffset! >= anchorOffset)
        : tokens.findIndex(t => (t.tokenType as { name?: string }).name === 'LCurly');
      if (lidx >= 0) {
        result.hasLCurly = true;
        result.start = tokens[lidx].startOffset;
        // Find matching RCurlies using depth
        let depth = 0;
        for (let i = lidx; i < tokens.length; i++) {
          const name = (tokens[i].tokenType as { name?: string }).name;
          if (name === 'LCurly') depth++;
          else if (name === 'RCurly') depth--;
          if (depth === 0) {
            result.hasRCurly = true;
            result.end = tokens[i].endOffset;
            break;
          }
        }
      }
      // If no curly braces were found, fall back to using the collected
      // token span for this node (useful for single-statement blocks).
      if (!result.hasLCurly && localStart !== undefined && localEnd !== undefined) {
        result.start = localStart;
        result.end = localEnd;
      }

      return result;
    }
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
          // Set byte offsets for declaration
          if (identifierToken.startOffset !== undefined && identifierToken.endOffset !== undefined) {
            result.info.declarationStart = identifierToken.startOffset;
            result.info.declarationEnd = identifierToken.endOffset;
          }
          // Try to extract function signature for completion/detail display
          try {
            const sig = extractFunctionSignature(node as unknown as import('../parser/cst-node').CstNode);
            if (sig && sig.rawSignature) {
              result.info.detail = sig.rawSignature;
            }
          } catch {
            // ignore
          }
        }
        
        functionStack.push(fname);
      }
  // Debug: show current scope before pushing for-loop scope
  if (DEBUG_SCOPE_BUILDER) {
    // eslint-disable-next-line no-console
    console.debug('[buildSymbolTable] pushScope for', node.name, 'currentScope', table.getCurrentScopeId());
  }
  const sid = table.pushScope();
      // Determine scope byte range from the function's block
      try {
  const blockNode = node.children?.block?.[0] as AnyCstNode | undefined;
  if (blockNode) {
          // mark function block to avoid creating a duplicate scope for it
          (blockNode as AnyCstNode).__isFunctionBlock = true;
          // Compute block curly range using a helper that scans tokens and
          // matches braces. This avoids picking up braces from nested
          // structures and makes the range precise.
          const br = computeBlockRange(blockNode);
          startOffset = br.start;
          endOffset = br.end;
          // Debug: show matched braces if any
          if (DEBUG_SCOPE_BUILDER) {
            // eslint-disable-next-line no-console
            console.debug('[buildSymbolTable] function block range', { startOffset, endOffset, hasLCurly: br.hasLCurly, hasRCurly: br.hasRCurly });
          }
          // If we have a curly block but the closing '}' is missing (parse
          // recovery may leave out the RCurly token), extend the scope to the
          // end of the document so completions at EOF are treated as inside
          // the function body. Only do this when we actually parsed a
          // curly-block with an opening '{'.
          const hasLCurly = br.hasLCurly;
          const hasRCurly = br.hasRCurly;
          if (hasLCurly && !hasRCurly && sourceCode) {
            endOffset = sourceCode.length - 1;
          }
          // If we didn't detect an end offset, fallback to EOF as well.
          if (endOffset === undefined && sourceCode) {
            endOffset = sourceCode.length - 1;
          }
          if (startOffset !== undefined && endOffset !== undefined) {
            table.setScopeRange(sid, startOffset, endOffset);
                // If we set the end offset to EOF because the closing '}' was
                // missing, mark it as inferred so the completion handler can
                // treat it specially.
                if (!hasRCurly && sourceCode) {
                  table.getScopeById(sid)!.endOffsetInferred = true;
                }
                // eslint-disable-next-line no-console
                if (DEBUG_SCOPE_BUILDER) {
                  // eslint-disable-next-line no-console
                  console.debug('[buildSymbolTable] scopeRange', { id: sid, startOffset, endOffset });
                }
          }
        }
      } catch (err) {
        // Ignore range computation errors
      }
      (node as AnyCstNode).__scopeId = sid;
    }

    // Create a scope for generic block nodes (with braces) unless already
    // created as a function's block scope above.
    if (node.name === 'block') {
      const hasLCurly = Array.isArray(node.children?.LCurly) && node.children.LCurly.length > 0;
      // Debug: show block children and whether it's marked as function block
      if (DEBUG_SCOPE_BUILDER) {
        // eslint-disable-next-line no-console
        console.debug('[buildSymbolTable] block found, hasLCurly=', hasLCurly, '__isFunctionBlock=', (node as AnyCstNode).__isFunctionBlock, 'children=', Object.keys(node.children || {}));
      }
      if (hasLCurly && !(node as AnyCstNode).__isFunctionBlock) {
  // Debug: show current scope before pushing block scope
  if (DEBUG_SCOPE_BUILDER) {
    // eslint-disable-next-line no-console
    console.debug('[buildSymbolTable] pushScope for block, currentScope', table.getCurrentScopeId());
  }
  const sid = table.pushScope();
  const br = computeBlockRange(node);
  startOffset = br.start;
  endOffset = br.end;
  // Debug: report block range
  // eslint-disable-next-line no-console
  console.debug('[buildSymbolTable] block range', { id: sid, startOffset, endOffset, hasLCurly: br.hasLCurly, hasRCurly: br.hasRCurly });
        if (startOffset !== undefined) {
          const hasRCurly = Array.isArray(node.children?.RCurly) && node.children.RCurly.length > 0;
          if (hasLCurly && !hasRCurly && sourceCode) {
            endOffset = sourceCode.length - 1;
          }
          if (endOffset === undefined && sourceCode) {
            endOffset = sourceCode.length - 1;
          }
          if (endOffset !== undefined) {
            table.setScopeRange(sid, startOffset, endOffset);
            if (!hasRCurly && sourceCode) {
              table.getScopeById(sid)!.endOffsetInferred = true;
            }
            (node as AnyCstNode).__scopeId = sid;
            // eslint-disable-next-line no-console
            console.debug('[buildSymbolTable] scopeRange', { id: sid, startOffset, endOffset });
          }
        }
      }
    }

    // Create a scope for for/foreach loops so header variables are scoped to the loop body
    // Note: The parser's flowControl rule uses OR to dispatch to forStmt/foreachStmt,
    // but Chevrotain doesn't create intermediate CST nodes for OR alternatives. Instead,
    // the forStmt/foreachStmt children are attached directly to flowControl. So we need
    // to check if this flowControl node contains a for/foreach statement.
    const isForLoop = node.name === 'flowControl' && (Array.isArray(node.children?.forStmt) || Array.isArray(node.children?.foreachStmt));
    if (node.name === 'forStmt' || node.name === 'foreachStmt' || node.name === 'foreach' || isForLoop) {
      const sid = table.pushScope();
      // Collect tokens for header analysis (only needed to find variable token)
  const tokens: IToken[] = [];
  scanTokens(node, tokens);
  // Ensure tokens are in source order for header slicing
  tokens.sort((a, b) => (a.startOffset ?? 0) - (b.startOffset ?? 0));
  if (DEBUG_SCOPE_BUILDER) {
    // eslint-disable-next-line no-console
    console.debug('[buildSymbolTable] for tokens', tokens.map(t => `${(t.tokenType as { name?: string }).name}(${t.image}) [${t.startOffset}-${t.endOffset}]`));
  }
      // Compute the scope range from the loop's block only so we don't
      // accidentally include tokens after the loop (e.g. outer function's
      // closing brace). Prefer to find matching braces from the token stream
      // collected from this node to avoid accidentally using parent scopes.
      const blockNode = node.children?.block?.[0] as AnyCstNode | undefined;
      if (blockNode) {
        startOffset = undefined;
        endOffset = undefined;
        // If the block node explicitly contains curly tokens, prefer their
        // offsets directly. This is more reliable than scanning nested
        // tokens which may pick up unrelated semicolons from the header.
        const blockLCurly = Array.isArray(blockNode.children?.LCurly) ? blockNode.children.LCurly[0] as IToken : undefined;
        const blockRCurly = Array.isArray(blockNode.children?.RCurly) && blockNode.children.RCurly.length > 0 ?
          blockNode.children.RCurly[blockNode.children.RCurly.length - 1] as IToken : undefined;
        if (blockLCurly && typeof blockLCurly.startOffset === 'number') {
          startOffset = blockLCurly.startOffset;
          if (blockRCurly && typeof blockRCurly.endOffset === 'number') {
            endOffset = blockRCurly.endOffset;
          }
        }
        // Use the block node first, but prefer a LCurly after the closing
        // parenthesis of the for/foreach header when computing the range.
        // Find the RParen token offset in this node's subtree.
        let headerEndOffset: number | undefined;
        try {
          // Scan for RParen in node tokens
          const headerTokens: IToken[] = [];
          scanTokens(node, headerTokens);
          headerTokens.sort((a, b) => (a.startOffset ?? 0) - (b.startOffset ?? 0));
          const rParenTok = headerTokens.find(t => (t.tokenType as { name?: string }).name === 'RParen');
          if (rParenTok && typeof rParenTok.endOffset === 'number') headerEndOffset = rParenTok.endOffset;
        } catch {
          // ignore
        }
        // If we couldn't find an RParen, try to anchor at the last token in
        // the for/foreach node to avoid matching braces before the loop
        // header.
        if (headerEndOffset === undefined && tokens.length > 0) {
          const lastTok = tokens[tokens.length - 1];
          if (typeof lastTok.endOffset === 'number' && Number.isFinite(lastTok.endOffset)) headerEndOffset = lastTok.endOffset;
        }
        // tokens collected earlier if needed
  let br = computeBlockRange(blockNode);
        // If the block range doesn't have an opening curly, try the anchored
        // fallback which searches for a LCurly after the header's closing
        // parenthesis. This solves cases where the block node contains only
        // header tokens and internal semicolons (parser recovery artifacts).
        if (!br.hasLCurly) {
          const br2 = computeBlockRange(node, headerEndOffset);
          // Prefer the br2 result if it found a real curly block
          if (br2.hasLCurly) br = br2;
        }
  // Fill any missing offsets from the computed range
  if (startOffset === undefined) startOffset = br.start;
  if (endOffset === undefined) endOffset = br.end;
          if (startOffset === undefined || endOffset === undefined) {
            // If computing range from the immediate block node fails (parser
            // may produce wrapper 'block' nodes), try computing it from the
            // entire for/foreach node's token stream which includes the
            // header and the block body. This is more robust for nested
            // statements.
            const br2 = computeBlockRange(node, headerEndOffset);
            startOffset = br2.start;
            endOffset = br2.end;
            // Debug: report fallback attempts
            // eslint-disable-next-line no-console
            console.debug('[buildSymbolTable] fallback for block range from for node', { startOffset, endOffset });
            // If we still don't have a LCurly, try using the entire CST as a
            // search scope (global fallback) since sometimes parser recovery
            // attaches curlies to parent nodes instead of the for node.
            if (!br2.hasLCurly) {
              const br3 = computeBlockRange(cst, headerEndOffset);
              if (br3.hasLCurly) {
                startOffset = br3.start;
                endOffset = br3.end;
                br = br3;
              }
            }
          }
  const hasRCurly = (br && br.hasRCurly) || Array.isArray(blockNode.children?.RCurly) && blockNode.children.RCurly.length > 0;
  if (sourceCode && br.hasLCurly && !br.hasRCurly) endOffset = sourceCode.length - 1;
        if (endOffset === undefined && sourceCode) endOffset = sourceCode.length - 1;
        if (startOffset !== undefined && endOffset !== undefined) {
          table.setScopeRange(sid, startOffset, endOffset);
          if (!hasRCurly && sourceCode) table.getScopeById(sid)!.endOffsetInferred = true;
          (node as AnyCstNode).__scopeId = sid;
          // eslint-disable-next-line no-console
          console.debug('[buildSymbolTable] scopeRange', { id: sid, startOffset, endOffset });
        }
      }
      // Define loop header variable(s) if present in tokens.
      // For a typical 'for (Integer i = 0; ...)' the token sequence will
      // include Identifier(Integer) followed by Identifier(i) before the
      // first semicolon. For foreach the parser explicitly provides the
      // type and identifier as children.
      try {
        if (Array.isArray(tokens) && tokens.length > 0) {
          // Find the LParen and first semicolon inside the for/foreach tokens
            const lparenIdx = tokens.findIndex(t => t.tokenType && (t.tokenType as { name?: string }).name === 'LParen');
            const semiIdx = tokens.findIndex((t, i) => i > lparenIdx && t.tokenType && (t.tokenType as { name?: string }).name === 'Semi');
          const headerTokens = lparenIdx >= 0 && semiIdx > lparenIdx ? tokens.slice(lparenIdx + 1, semiIdx) : tokens;
            // Debug: show header tokens for this loop
            // eslint-disable-next-line no-console
            console.debug('[buildSymbolTable] for headerTokens', headerTokens.map(t => `${(t.tokenType as { name?: string }).name}(${t.image}) [${t.startOffset}-${t.endOffset}]`));

          if (node.name === 'forStmt') {
            // Look for pattern: Identifier (type) followed by Identifier (name)
            if (headerTokens.length >= 2 && headerTokens[0].tokenType && headerTokens[1].tokenType &&
              (headerTokens[0].tokenType as { name?: string }).name === 'Identifier' && (headerTokens[1].tokenType as { name?: string }).name === 'Identifier') {
              const typeTok = headerTokens[0];
              const varTok = headerTokens[1];
              const typeName = typeTok.image;
              const result = table.define(varTok.image, 'variable', typeName);
              // eslint-disable-next-line no-console
              console.debug('[buildSymbolTable] defined loop var', varTok.image, 'in scope', table.getCurrentScopeId());
              if (result.info) {
                const range = tokenToRange(varTok);
                result.info.range = range;
                result.info.selectionRange = range;
                if (varTok.startOffset !== undefined && varTok.endOffset !== undefined) {
                  result.info.declarationStart = varTok.startOffset;
                  result.info.declarationEnd = varTok.endOffset;
                }
              }
            }
          } else if (node.name === 'foreachStmt' || node.name === 'foreach') {
            // For foreach, extract headerTokens from the full token stream
            // The tokens should be: Contact c in contacts
            
            // Find lparen and rparen to extract header tokens
            const allTokens = tokens;
            const lparenIdx = allTokens.findIndex(t => (t.tokenType as { name?: string }).name === 'LParen');
            const rparenIdx = allTokens.findIndex(t => (t.tokenType as { name?: string }).name === 'RParen');
            
            if (lparenIdx >= 0 && rparenIdx > lparenIdx) {
              const headerTokens = allTokens.slice(lparenIdx + 1, rparenIdx);
              // eslint-disable-next-line no-console
              console.debug('[buildSymbolTable] foreach headerTokens', headerTokens.map(t => `${(t.tokenType as { name?: string }).name}(${t.image})`));
              
              // Look for pattern: Identifier (type) Identifier (variable) 'in' Identifier (collection)
              const identifiers = headerTokens.filter(t => (t.tokenType as { name?: string }).name === 'Identifier');
              if (identifiers.length >= 2) {
                const typeTok = identifiers[0];   // Contact
                const varTok = identifiers[1];    // c
                // identifiers[2] would be 'contacts' (the collection)
                
                const typeName = typeTok.image;
                const result = table.define(varTok.image, 'variable', typeName);
                // eslint-disable-next-line no-console
                console.debug('[buildSymbolTable] defined foreach var', varTok.image, 'type', typeName, 'in scope', table.getCurrentScopeId());
                if (result.info) {
                  const range = tokenToRange(varTok);
                  result.info.range = range;
                  result.info.selectionRange = range;
                  if (varTok.startOffset !== undefined && varTok.endOffset !== undefined) {
                    result.info.declarationStart = varTok.startOffset;
                    result.info.declarationEnd = varTok.endOffset;
                  }
                }
              }
            }
          }
        }
      } catch (err) {
        // ignore header parsing errors
      }
    }

    if (node.name === 'singleParameterDef') {
      const idTokens = node.children?.Identifier;
      if (Array.isArray(idTokens) && idTokens[0]) {
        const tok = idTokens[0] as IToken;
        const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
        const paramType = typeNode && Array.isArray(typeNode.children?.Identifier) ? (typeNode.children.Identifier[0] as IToken).image : undefined;
        const result = table.define(tok.image, 'parameter', paramType);
        
        // Add range information
        if (result.info) {
          const range = tokenToRange(tok);
          result.info.range = range;
          result.info.selectionRange = range;
          if (tok.startOffset !== undefined && tok.endOffset !== undefined) {
            result.info.declarationStart = tok.startOffset;
            result.info.declarationEnd = tok.endOffset;
          }
        }
      }
    }

    if (node.name === 'variableDeclaration' && !insideStructDefinition) {
      const idTokens = node.children?.Identifier;
      if (Array.isArray(idTokens) && idTokens[0]) {
        const tok = idTokens[0] as IToken;
        const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
        
        // Extract type name including array dimensions
        let typeName: string | undefined;
        if (typeNode && Array.isArray(typeNode.children?.Identifier)) {
          const baseType = (typeNode.children.Identifier[0] as IToken).image;
          const arrayDimensions = typeNode.children?.arrayDimension;
          
          if (arrayDimensions && Array.isArray(arrayDimensions) && arrayDimensions.length > 0) {
            // Build type name with array brackets: "String[]", "Integer[][]", etc.
            typeName = baseType + '[]'.repeat(arrayDimensions.length);
          } else {
            typeName = baseType;
          }
        }
  const result = table.define(tok.image, 'variable', typeName);
    // Debug: report variable definition and current scope
    // eslint-disable-next-line no-console
        // Add range information
        if (result.info) {
          const range = tokenToRange(tok);
          result.info.range = range;
          result.info.selectionRange = range;
          if (tok.startOffset !== undefined && tok.endOffset !== undefined) {
            result.info.declarationStart = tok.startOffset;
            result.info.declarationEnd = tok.endOffset;
          }
        }
      }
    }

    if (node.name === 'structDefinition') {
      const structNameToken = node.children?.Identifier?.[0] as IToken | undefined;
      if (structNameToken) {
        currentStructName = structNameToken.image;
        insideStructDefinition = true;
        
        const result = table.define(structNameToken.image, 'struct');
        
        // Add range information
        if (result.info) {
          const range = tokenToRange(structNameToken);
          result.info.range = range;
          result.info.selectionRange = range;
        }
      }
    }

    if (node.name === 'variableDeclaration') {      
      if (insideStructDefinition && currentStructName) {
        // This is a struct member declaration
        const typeTokens = node.children?.type as AnyCstNode[] | undefined;
        const idTokens = node.children?.Identifier as IToken[] | undefined;
        
        if (Array.isArray(idTokens) && idTokens.length > 0 && typeTokens && typeTokens.length > 0) {
          const memberToken = idTokens[0];
          const typeNode = typeTokens[0];
          const typeName = (typeNode.children?.Identifier?.[0] as IToken)?.image || 'Unknown';
          
          const result = table.define(memberToken.image, 'structMember', typeName);
          if (result.info) {
            // Set the parent struct so we can filter members by struct type
            result.info.parentStruct = currentStructName;
            
            const range = tokenToRange(memberToken);
            result.info.range = range;
            result.info.selectionRange = range;
            if (memberToken.startOffset !== undefined && memberToken.endOffset !== undefined) {
              result.info.declarationStart = memberToken.startOffset;
              result.info.declarationEnd = memberToken.endOffset;
            }
          }
        }
      }
    }

    for (const k of Object.keys(node.children)) {
      for (const ch of node.children[k]) walk(ch as AnyCstNode);
    }

    // Reset struct tracking when exiting struct definition
    if (node.name === 'structDefinition') {
      insideStructDefinition = false;
      currentStructName = undefined;
    }

    if (node.name === 'functionDefinition') {
      const sid = (node as AnyCstNode).__scopeId as number | undefined;
      if (typeof sid === 'number') table.popScope();
      if (functionStack.length > 0) functionStack.pop();
    }
    if (node.name === 'block') {
      const sid = (node as AnyCstNode).__scopeId as number | undefined;
      if (typeof sid === 'number') table.popScope();
    }
  if (node.name === 'forStmt' || node.name === 'foreachStmt' || node.name === 'foreach' || (node.name === 'flowControl' && (Array.isArray(node.children?.forStmt) || Array.isArray(node.children?.foreachStmt)))) {
      const sid = (node as AnyCstNode).__scopeId as number | undefined;
      if (typeof sid === 'number') table.popScope();
    }
  }

  walk(cst);
  return table;
}
