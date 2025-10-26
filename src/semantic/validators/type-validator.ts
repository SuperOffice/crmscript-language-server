import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver';
import type { AnyCstNode } from '../semantic-diagnostics';
import { SymbolTable } from '../symbols';
import { inferExpressionType } from '../type-inferencer';
import { CstNode } from '../../parser/cst-node';
import type { ApiCacheAdapter } from '../../lsp/adapters/api-cache-adapter';


function exprType(node: AnyCstNode | undefined, table: SymbolTable, structMembers?: Map<string, Map<string, string | undefined>>, apiCache?: ApiCacheAdapter): string | undefined {
  if (!node) return undefined;

  // Use the type inferencer first, as it handles literals correctly
  const inferredType = inferExpressionType(node as CstNode, table, apiCache);
  if (inferredType) {
    return inferredType.type;
  }

  // Helper: find any token-type child anywhere in subtree
  function findToken(n: AnyCstNode | undefined, tokenName: string): unknown | undefined {
    if (!n || !n.children) return undefined;
    if (Array.isArray((n.children as Record<string, unknown[]>)[tokenName]) && (n.children as Record<string, unknown[]>)[tokenName][0]) return (n.children as Record<string, unknown[]>)[tokenName][0];
    for (const k of Object.keys(n.children)) {
      for (const ch of n.children[k]) {
        const res = findToken(ch as AnyCstNode, tokenName);
        if (res) return res;
      }
    }
    return undefined;
  }

  // Use proper type inference for literals
  if (findToken(node, 'NumberLiteral')) {
    const numberToken = findToken(node, 'NumberLiteral') as { image?: string } | undefined;
    if (numberToken?.image?.includes('.')) {
      return 'Float';
    } else {
      return 'Integer';
    }
  }
  if (findToken(node, 'StringLiteral')) return 'String';
  if (findToken(node, 'True') || findToken(node, 'False')) return 'Bool';

  // Avoid returning a symbol type for any identifier found deep in the subtree
  // (this prevented resolving dot/index chains like `o.i.v`). We'll resolve
  // variable and dotted/indexed chains via tryPrimaryChain below.

  // For primary expressions with postfixes (dot/indexing), resolve type through chain
  function findNodesByName(n: AnyCstNode | undefined, name: string, out: AnyCstNode[] = []): AnyCstNode[] {
    if (!n || !n.children) return out;
    if (n.name === name) out.push(n);
    for (const k of Object.keys(n.children)) for (const ch of n.children[k]) findNodesByName(ch as AnyCstNode, name, out);
    return out;
  }

  function tryPrimaryChain(n: AnyCstNode | undefined): string | undefined {
    if (!n || !n.children) return undefined;
    const primaries = findNodesByName(n, 'primaryExpression');
    if (!primaries || primaries.length === 0) return undefined;
    function collectOps(prim: AnyCstNode): Array<{ type: 'base' | 'prop' | 'index'; id?: string }> {
      const ops: Array<{ type: 'base' | 'prop' | 'index'; id?: string }> = [];
      function recurseCollect(n2: AnyCstNode | undefined): void {
        if (!n2 || !n2.children) return;
        for (const key of Object.keys(n2.children)) {
          if (key === 'LBracket' && Array.isArray(n2.children[key]) && n2.children[key][0]) {
            ops.push({ type: 'index' });
          }
          for (const ch of n2.children[key]) {
            const child = ch as AnyCstNode;
            if (!child) continue;
            if (child.name === 'variableOrFunctionCall') {
              const idTok = child.children?.Identifier?.[0] as { image?: string } | undefined;
              if (idTok && idTok.image) {
                ops.push({ type: ops.length === 0 ? 'base' : 'prop', id: idTok.image });
              }
            }
            recurseCollect(child as AnyCstNode);
          }
        }
      }
      recurseCollect(prim);
      return ops;
    }

    for (const primary of primaries) {
      const p = primary as AnyCstNode;
      // Collect ordered operations (base identifier, property accesses, and indexing)
      const ops = collectOps(p);
      if (ops.length === 0) continue;
      let currentType = table.resolve(ops[0].id!)?.type;
      for (const o of ops.slice(1)) {
        if (!currentType) break;
        if (o.type === 'index') {
          if (currentType.endsWith('[]')) currentType = currentType.slice(0, -2);
          else { currentType = undefined; break; }
        } else if (o.type === 'prop') {
          const baseTypeName = currentType.endsWith('[]') ? currentType.slice(0, -2) : currentType;
          const members = structMembers?.get(baseTypeName);
          const memberType = members?.get(o.id!);
          currentType = memberType;
        }
      }
      if (currentType) return currentType;
    }
    return undefined;
  }

  const primaryChainType = tryPrimaryChain(node);
  if (primaryChainType) return primaryChainType;

  // For composite expressions (e.g., binary), gather child types and ensure consistency
  const types = new Set<string>();
  if (node.children) {
    for (const k of Object.keys(node.children)) {
      for (const ch of node.children[k]) {
        const t = exprType(ch as AnyCstNode, table, structMembers, apiCache);
        if (t) types.add(t);
      }
    }
  }
  if (types.size === 1) return Array.from(types)[0];

  // Helper: find object identifier in subtree
  function findObjectIdentifier(n: AnyCstNode | undefined, exclude?: string): string | undefined {
    if (!n || !n.children) return undefined;
    if (Array.isArray(n.children.Identifier) && n.children.Identifier[0]) {
      const id = n.children.Identifier[0] as unknown as { image?: string };
      if (id.image && id.image !== exclude) return id.image;
    }
    for (const k of Object.keys(n.children)) for (const ch of n.children[k]) {
      const res = findObjectIdentifier(ch as AnyCstNode, exclude);
      if (res) return res;
    }
    return undefined;
  }

  // Dot member access resolution: if expression contains a Dot followed by an Identifier
  const dotTok = findToken(node, 'Dot');
  if (dotTok) {
    const propTok = findToken(node, 'Identifier') as { image?: string } | undefined;
    if (propTok && propTok.image) {
      // Find object variable name (heuristic: resolve first Identifier outside the property)
      // Traverse to find a variable identifier not equal to propTok
        const objName = findObjectIdentifier(node, propTok.image);
      if (objName && structMembers) {
        const sym = table.resolve(objName);
        const typeName = sym?.type;
        if (typeName) {
          // Support array types like Integer[]
          const baseType = typeName.endsWith('[]') ? typeName.slice(0, -2) : typeName;
          const members = structMembers.get(baseType);
          const memberType = members?.get(propTok.image);
          if (memberType) return memberType;
        }
      }
    }
  }

  return undefined;
}

function typesCompatible(expected: string | undefined, actual: string | undefined): boolean {
  if (!expected || !actual) return false;
  // Simple exact match for now
  return expected === actual;
}

export function validateTypes(cst: AnyCstNode, table: SymbolTable, structMembers?: Map<string, Map<string, string | undefined>>, apiCache?: ApiCacheAdapter): Diagnostic[] {
  const diags: Diagnostic[] = [];

  function walk(node?: AnyCstNode): void {
    if (!node || !node.children) return;
    // If we encounter a functionDefinition, set the symbol table current scope to its scope id
    let prevScopeId: number | undefined;
    if (node.name === 'functionDefinition') {
      prevScopeId = table.getCurrentScopeId();
      const sid = (node as AnyCstNode & { __scopeId?: number }).__scopeId;
      if (typeof sid === 'number') table.setCurrentScopeById(sid);
    }

    // variableDeclaration initializer: ensure initializer type matches declared type
    if (node.name === 'variableDeclaration') {
  const idTok = node.children?.Identifier?.[0] as unknown as { image?: string; startLine?: number; startColumn?: number; endLine?: number; endColumn?: number } | undefined;
      const typeNode = node.children?.type?.[0] as AnyCstNode | undefined;
      const init = node.children?.returnable?.[0] as AnyCstNode | undefined;
      if (idTok && typeNode && init) {
        const declared = Array.isArray(typeNode.children?.Identifier) && typeNode.children.Identifier[0] ? (typeNode.children.Identifier[0] as { image?: string }).image : undefined;
  const actual = exprType(init, table, structMembers, apiCache);
        if (!typesCompatible(declared, actual)) {
          diags.push({
            range: {
              start: { line: (idTok.startLine ?? 1) - 1, character: (idTok.startColumn ?? 1) - 1 },
              end: { line: (idTok.endLine ?? 1) - 1, character: (idTok.endColumn ?? 1) - 1 },
            },
            message: `Type mismatch: cannot assign ${actual ?? 'unknown'} to ${declared ?? 'unknown'}`,
            severity: DiagnosticSeverity.Error,
            source: 'crmscript',
            code: 'CRMSCRIPT_E103',
          });
        }
      }
    }

    // returnStmt: check return expression type against function return type (if available)
    if (node.name === 'returnStmt') {
  const ret = node.children?.returnable?.[0] as AnyCstNode | undefined;
      // Find enclosing functionDefinition by walking parents
      let p = (node as AnyCstNode & { __parent?: AnyCstNode }).__parent as AnyCstNode | undefined;
      while (p && p.name !== 'functionDefinition') p = (p as AnyCstNode & { __parent?: AnyCstNode }).__parent as AnyCstNode | undefined;
      if (p) {
        const typeNode = p.children?.type?.[0] as AnyCstNode | undefined;
        const expected = typeNode && Array.isArray(typeNode.children?.Identifier) && typeNode.children.Identifier[0] ? (typeNode.children.Identifier[0] as { image?: string }).image : undefined;
  const actual = exprType(ret, table, structMembers, apiCache);
        if (!typesCompatible(expected, actual)) {
          const tok = (ret?.children?.Identifier?.[0] || ret?.children?.NumberLiteral?.[0] || ret?.children?.StringLiteral?.[0]) as { startLine?: number; startColumn?: number; endLine?: number; endColumn?: number } | undefined;
          diags.push({
            range: {
              start: { line: (tok?.startLine ?? 1) - 1, character: (tok?.startColumn ?? 1) - 1 },
              end: { line: (tok?.endLine ?? 1) - 1, character: (tok?.endColumn ?? 1) - 1 },
            },
            message: `Return type mismatch: expected ${expected ?? 'unknown'}, got ${actual ?? 'unknown'}`,
            severity: DiagnosticSeverity.Error,
            source: 'crmscript',
            code: 'CRMSCRIPT_E103',
          });
        }
      }
    }

    // Assignment (variableOrFunctionCall -> Assign ...): ensure RHS matches LHS declared type
    if (node.name === 'variableOrFunctionCall' && node.children?.Assign) {
      const idTok = node.children?.Identifier?.[0] as unknown as { image?: string; startLine?: number; startColumn?: number; endLine?: number; endColumn?: number } | undefined;
      const rhs = node.children?.returnable?.[0] as AnyCstNode | undefined;
      if (idTok && rhs) {
        const name = idTok.image;
        if (typeof name !== 'string') return;
        
        // Check if this is a dot assignment (inside dotStatement)
        const parent = (node as AnyCstNode & { __parent?: AnyCstNode }).__parent;
        const isDotAssignment = parent && parent.name === 'dotStatement';
        
        let expected: string | undefined;
        
        if (isDotAssignment) {
          // Handle dot assignment like emp.age = 25
          // Find the object variable from the sibling variableOrFunctionCall in the primaryExpression
          const primaryExpr = (parent as AnyCstNode & { __parent?: AnyCstNode }).__parent;
          const objVarCall = primaryExpr?.children?.variableOrFunctionCall?.[0] as AnyCstNode | undefined;
          const objIdTok = objVarCall?.children?.Identifier?.[0] as unknown as { image?: string } | undefined;
          
          if (objIdTok && typeof objIdTok.image === 'string') {
            const objName = objIdTok.image;
            const objSym = table.resolve(objName);
            const objType = objSym?.type;
            
            if (objType && structMembers && structMembers.has(objType)) {
              const members = structMembers.get(objType);
              expected = members?.get(name);
            }
          }
        } else {
          // Handle regular assignment like age = 25
          const sym = table.resolve(name);
          expected = sym?.type;
        }
        
        const actual = exprType(rhs, table, structMembers, apiCache);
        if (!typesCompatible(expected, actual)) {
          diags.push({
            range: {
              start: { line: (idTok.startLine ?? 1) - 1, character: (idTok.startColumn ?? 1) - 1 },
              end: { line: (idTok.endLine ?? 1) - 1, character: (idTok.endColumn ?? 1) - 1 },
            },
            message: `Type mismatch: cannot assign ${actual ?? 'unknown'} to ${expected ?? 'unknown'}`,
            severity: DiagnosticSeverity.Error,
            source: 'crmscript',
            code: 'CRMSCRIPT_E103',
          });
        }
      }
    }

    for (const k of Object.keys(node.children)) {
      for (const ch of node.children[k]) walk(ch as AnyCstNode);
    }

    // Restore previous scope after leaving functionDefinition
    if (typeof prevScopeId === 'number') table.setCurrentScopeById(prevScopeId);
  }

  walk(cst);
  return diags;
}

export default validateTypes;
