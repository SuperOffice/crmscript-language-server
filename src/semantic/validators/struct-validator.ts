import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver';
import type { AnyCstNode } from '../semantic-diagnostics';
import { IToken } from 'chevrotain';
import { SymbolTable } from '../symbols';

export function validateStructMembers(cst: AnyCstNode, structMembers: Map<string, Map<string, string | undefined>>, table: SymbolTable): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  function collectPrimaryOps(n: AnyCstNode | undefined): Array<{ type: 'base' | 'prop' | 'index'; id?: string; tok?: IToken }> {
    const ops: Array<{ type: 'base' | 'prop' | 'index'; id?: string; tok?: IToken }> = [];
  function recurse(node?: AnyCstNode): void {
      if (!node || !node.children) return;
      for (const key of Object.keys(node.children)) {
        if (key === 'LBracket' && Array.isArray(node.children[key]) && node.children[key][0]) {
          ops.push({ type: 'index', tok: node.children[key][0] as IToken });
        }
        for (const ch of node.children[key] as AnyCstNode[]) {
          if (!ch) continue;
          if (ch.name === 'variableOrFunctionCall') {
            const idTok = ch.children?.Identifier?.[0] as IToken | undefined;
            if (idTok && idTok.image) {
              ops.push({ type: ops.length === 0 ? 'base' : 'prop', id: idTok.image, tok: idTok });
            }
            
            // Don't recurse into assignment values (right-hand side of assignments)
            if (ch.children?.Assign) {
              // This variableOrFunctionCall has an assignment, skip its returnable children
              continue;
            }
          }
          recurse(ch as AnyCstNode);
        }
      }
    }
    recurse(n);
    return ops;
  }

  function walk(node?: AnyCstNode): void {
    if (!node || !node.children) return;
    if (node.name === 'dotStatement') {
      if (process.env.DEBUG_SEM === 'true') {
        // eslint-disable-next-line no-console
        console.log(`[struct-validator] Found dotStatement node`);
      }
      // dotStatement -> Dot, variableOrFunctionCall (the property name lives in the variableOrFunctionCall)
      const varCall = node.children?.variableOrFunctionCall?.[0] as AnyCstNode | undefined;
      if (varCall && Array.isArray(varCall.children?.Identifier) && varCall.children?.Identifier[0]) {
        const prop = varCall.children.Identifier[0] as unknown as { image?: string; startLine?: number; startColumn?: number; endLine?: number; endColumn?: number };
        if (process.env.DEBUG_SEM === 'true') {
          // eslint-disable-next-line no-console
          console.log(`[struct-validator] Found property: ${prop.image}`);
        }
        // Find object name by walking up to parent primaryExpression and inspecting its children
        let objectName: string | undefined;
        // parent reference may not be present; try to derive by looking at sibling nodes at grandparent
  const gp = ((node as unknown) as AnyCstNode & { __parent?: AnyCstNode }).__parent as AnyCstNode | undefined;
        if (gp && Array.isArray(gp.children?.variableOrFunctionCall) && gp.children.variableOrFunctionCall[0]) {
          const left = gp.children.variableOrFunctionCall[0] as AnyCstNode;
          const idTok = left.children?.Identifier?.[0] as unknown as { image?: string } | undefined;
          if (idTok && typeof idTok.image === 'string') objectName = idTok.image;
        }
        if (process.env.DEBUG_SEM === 'true') {
          // eslint-disable-next-line no-console
          console.log(`[struct-validator] Found objectName: ${objectName}`);
        }
        if (prop && typeof prop.image === 'string' && objectName) {
          // Build the full chain operations for the primaryExpression to correctly
          // handle nested dot/index access like `o.i.v` or `arr[0].x`.
          const gp = ((node as unknown) as AnyCstNode & { __parent?: AnyCstNode }).__parent as AnyCstNode | undefined;
          if (!gp || !gp.children) return;

          const ops = collectPrimaryOps(gp);

          if (process.env.DEBUG_SEM === 'true') {
            // eslint-disable-next-line no-console
            console.log(`[struct-validator] Operations chain:`, ops.map(o => `${o.type}:${o.id || 'index'}`));
          }

          // Resolve chain step-by-step and report invalid member access for the
          // current property only.
          if (ops.length === 0) return;
          // Start with base variable symbol
          const base = ops[0].id;
          const baseToken = ops[0].tok;
          
          // Resolve the symbol in the correct scope context using token offset
          let currentType: string | undefined;
          if (base && baseToken && typeof baseToken.startOffset === 'number') {
            const scopeId = table.findScopeByOffset(baseToken.startOffset);
            if (scopeId !== undefined) {
              const originalScope = table.getCurrentScopeId();
              table.setCurrentScopeById(scopeId);
              currentType = table.resolve(base)?.type;
              table.setCurrentScopeById(originalScope);
            } else {
              currentType = base ? table.resolve(base)?.type : undefined;
            }
          } else {
            currentType = base ? table.resolve(base)?.type : undefined;
          }
          
          if (process.env.DEBUG_SEM === 'true') {
            // eslint-disable-next-line no-console
            console.log(`[struct-validator] Base type for '${base}': ${currentType}`);
            // eslint-disable-next-line no-console
            console.log(`[struct-validator] Token offset: ${baseToken?.startOffset}, Resolved scope: ${baseToken ? table.findScopeByOffset(baseToken.startOffset!) : 'N/A'}`);
          }
          for (const o of ops.slice(1)) {
            if (!currentType) break;
            if (o.type === 'index') {
              if (currentType.endsWith('[]')) currentType = currentType.slice(0, -2);
              else { currentType = undefined; break; }
            } else if (o.type === 'prop') {
              // Map array types to Array for API lookup, same logic as completion handler
              let baseTypeName = currentType;
              if (currentType.endsWith('[]')) {
                baseTypeName = 'Array';
              }
              
              if (process.env.DEBUG_SEM === 'true') {
                // eslint-disable-next-line no-console
                console.log(`[struct-validator] Checking property '${o.id}' on type '${currentType}' (mapped to '${baseTypeName}')`);
              }
              
              const members = structMembers.get(baseTypeName);
              
              if (process.env.DEBUG_SEM === 'true') {
                // eslint-disable-next-line no-console
                console.log(`[struct-validator] Members for '${baseTypeName}':`, members ? Array.from(members.keys()) : 'undefined');
              }
              
              // Check if any member matches - either exact match or starts with method name
              let foundMember: string | undefined;
              if (members) {
                // First try exact match
                if (members.has(o.id!)) {
                  foundMember = members.get(o.id!);
                } else {
                  // Then try to find a method that starts with the name (for API cache methods with signatures)
                  for (const [memberName, memberType] of members) {
                    if (memberName.startsWith(o.id! + '(')) {
                      foundMember = memberType;
                      break;
                    }
                  }
                }
              }
              
              // For arrays, check built-in methods when API cache is not available
              if (!foundMember && baseTypeName === 'Array') {
                const builtInArrayMethods = [
                  'pushBack', 'pushFront', 'popBack', 'popFront', 'isEmpty', 'length', 'clear',
                  'first', 'last', 'buildString', 'toJsonString', 'fromJsonString'
                ];
                foundMember = builtInArrayMethods.includes(o.id!) ? 'void' : undefined;
              }
              
              // Determine if we should validate this type
              // We validate if:
              // 1. We have explicit member information (from API cache or struct definitions)
              // 2. OR it's an Array type (we have built-in knowledge of arrays)
              // We do NOT validate built-in API types when the API cache is empty
              const shouldValidate = members !== undefined || 
                                   baseTypeName === 'Array';
              
              // Only report diagnostics if we should validate this type
              if (!foundMember && shouldValidate) {
                // Only emit diagnostic when the missing member is the current dot's property
                if (o.id === prop.image) {
                  // Debug logging removed for cleaner output
                  diagnostics.push({
                    range: {
                      start: { line: (o.tok?.startLine ?? 1) - 1, character: (o.tok?.startColumn ?? 1) - 1 },
                      end: { line: (o.tok?.endLine ?? 1) - 1, character: (o.tok?.endColumn ?? 1) - 1 },
                    },
                    message: `Invalid struct member access '${o.id}' on '${objectName}'`,
                    severity: DiagnosticSeverity.Error,
                    source: 'crmscript',
                    code: 'CRMSCRIPT_E102',
                  });
                }
                break;
              }
              currentType = foundMember;
            }
          }
        }
      }
    }
    for (const k of Object.keys(node.children)) {
      for (const ch of node.children[k]) walk(ch as AnyCstNode);
    }
  }

  walk(cst);
  return diagnostics;
}

export default validateStructMembers;
