import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver';
import { CstNode, IToken } from 'chevrotain';

export type AnyCstNode = CstNode & { name?: string; children?: Record<string, unknown[]> } & Record<string, unknown>;
import { SymbolTable } from './symbols';
import { validateTypes } from './validators/type-validator';
import { validateNesting } from './validators/nesting-validator';
import { ApiCacheAdapter } from '../lsp/adapters/api-cache-adapter';

// Walk CST nodes to gather declarations and references
function walkCst(node: AnyCstNode | undefined, enter?: (n: AnyCstNode) => void, exit?: (n: AnyCstNode) => void): void {
  if (!node) return;
  const n = node as AnyCstNode;
  if (n.name && enter) enter(n);
  if (n.children) {
    for (const key of Object.keys(n.children)) {
      for (const child of n.children[key]) {
        const ch = child as AnyCstNode;
        if (ch && ch.name) {
          // attach parent reference for later validators
          (ch as AnyCstNode).__parent = n;
          walkCst(ch, enter, exit);
        }
      }
    }
  }
  if (n.name && exit) exit(n);
}

function isIToken(x: unknown): x is IToken {
  return !!x && typeof x === 'object' && 'image' in (x as Record<string, unknown>);
}

export function computeSemanticDiagnostics(cst: AnyCstNode, apiCache?: ApiCacheAdapter): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const table = new SymbolTable();
  // Map struct name -> map of member name -> type
  const structMembers: Map<string, Map<string, string | undefined>> = new Map();
  // Track declared variable symbols to detect unused variables
  const declaredVars: Map<string, { tok: IToken; used: boolean }> = new Map();
  // Track function parameter counts to validate call arity
  const functionParams: Map<string, number> = new Map();
  const functionDeclToken: Map<string, IToken> = new Map();
  const functionStack: string[] = [];

  // First pass: collect variable declarations (top-level and function scope)
  function getTypeName(typeNode: AnyCstNode | undefined): string | undefined {
    if (!typeNode) return undefined;
    if (!Array.isArray(typeNode.children?.Identifier) || !isIToken(typeNode.children.Identifier[0])) return undefined;
    const base = (typeNode.children.Identifier[0] as IToken).image;
    const dims = Array.isArray(typeNode.children?.arrayDimension) ? typeNode.children.arrayDimension!.length : 0;
    return base + '[]'.repeat(dims);
  }

  walkCst(cst, (n) => {
    if (process.env.DEBUG_SEM === 'true') {
      // eslint-disable-next-line no-console
      console.log('enter node', n.name, 'currentScope', table.getCurrentScopeId());
    }
      if (n.name === 'functionDefinition') {
        // Define function name in outer scope and create a new inner scope
        const idTokens = n.children?.Identifier;
        if (Array.isArray(idTokens) && idTokens[0] && isIToken(idTokens[0])) {
          const fnameTok = idTokens[0] as IToken;
          const fname = fnameTok.image;
          // Determine return type from type child
          const typeNode = n.children?.type?.[0] as AnyCstNode | undefined;
          const typeName = getTypeName(typeNode);
          table.define(fname, 'function', typeName);
          functionParams.set(fname, 0);
          functionDeclToken.set(fname, fnameTok);
          functionStack.push(fname);
        }
        // Create a new scope and attach its id to the node for later resolution
        const scopeId = table.pushScope();
        // store scope id on node for the exit callback to pop
        (n as AnyCstNode).__scopeId = scopeId;
      }
      if (n.name === 'singleParameterDef') {
        const idTokens = n.children?.Identifier;
        if (Array.isArray(idTokens) && idTokens[0] && isIToken(idTokens[0])) {
          const tok = idTokens[0] as IToken;
          // get parameter type
          const typeNode = n.children?.type?.[0] as AnyCstNode | undefined;
          const paramType = getTypeName(typeNode);
          const res = table.define(tok.image, 'variable', paramType);
          if (process.env.DEBUG_SEM === 'true') {
            // eslint-disable-next-line no-console
            console.log('define param', tok.image, 'ok', res.ok, 'scope', table.getCurrentScopeId());
          }
          // Record declared parameter for unused detection only when the define succeeded
          if (res.ok) {
            declaredVars.set(`${res.info.name}@${res.info.scopeId}`, { tok, used: false });
          }
          // If we're within a function, increment its parameter count
          if (functionStack.length > 0) {
            const fn = functionStack[functionStack.length - 1];
            functionParams.set(fn, (functionParams.get(fn) ?? 0) + 1);
          }
        }
      }
      if (n.name === 'variableDeclaration') {
        // Check if this variable declaration is inside a struct definition
        // by walking up the parent chain to see if we encounter a structDefinition
        let isInStruct = false;
        let parent = (n as AnyCstNode & { __parent?: AnyCstNode }).__parent;
        while (parent) {
          if (parent.name === 'structDefinition') {
            isInStruct = true;
            break;
          }
          parent = (parent as AnyCstNode & { __parent?: AnyCstNode }).__parent;
        }
        
        // Skip variable declarations inside struct definitions - they're handled separately
        if (!isInStruct) {
          // Find identifier token in children
          const idTokens = n.children?.Identifier;
          if (Array.isArray(idTokens) && idTokens[0] && isIToken(idTokens[0])) {
            const tok = idTokens[0] as IToken;
            const name = tok.image;
            // Determine type if present
            const typeNode = n.children?.type?.[0] as AnyCstNode | undefined;
            const typeName = getTypeName(typeNode);
            const res = table.define(name, 'variable', typeName);
            if (process.env.DEBUG_SEM === 'true') {
              // eslint-disable-next-line no-console
              console.log('define variable', name, 'type', typeName, 'ok', res.ok, 'scope', table.getCurrentScopeId());
            }
            if (!res.ok) {
              diagnostics.push({
                range: {
                  start: { line: (tok.startLine ?? 1) - 1, character: (tok.startColumn ?? 1) - 1 },
                  end: { line: (tok.endLine ?? 1) - 1, character: (tok.endColumn ?? 1) },
                },
                message: `Duplicate declaration of '${name}'`,
                severity: DiagnosticSeverity.Error,
                source: 'crmscript',
                code: 'CRMSCRIPT_E101',
              });
            }
            // Track declared variable for unused detection
            if (res.ok) {
              declaredVars.set(`${res.info.name}@${res.info.scopeId}`, { tok, used: false });
            }
          }
        }
      }
      if (n.name === 'foreachStmt') {
        const idTokens = n.children?.Identifier;
        if (Array.isArray(idTokens) && idTokens[0] && isIToken(idTokens[0])) {
            const tok = idTokens[0] as IToken;
          const res = table.define(tok.image, 'variable');
            if (res.ok) {
              declaredVars.set(`${res.info.name}@${res.info.scopeId}`, { tok, used: false });
            }
        }
      }
      if (n.name === 'structDefinition') {
        // Collect struct members and name if present
        const structNameToken = n.children?.Identifier?.[0] as IToken | undefined;
        if (structNameToken && isIToken(structNameToken)) {
          const structName = structNameToken.image;
          table.define(structName, 'struct');
          const members = new Map<string, string | undefined>();
          const varDecls = n.children?.variableDeclaration;
          if (Array.isArray(varDecls)) {
            for (const vd of varDecls) {
              const idTok = (vd as AnyCstNode).children?.Identifier?.[0] as IToken | undefined;
              const typeNode = (vd as AnyCstNode).children?.type?.[0] as AnyCstNode | undefined;
              const memberType = getTypeName(typeNode);
              if (idTok && isIToken(idTok)) members.set(idTok.image, memberType);
            }
          }
          structMembers.set(structName, members);
        }
      }
    },
    (n) => {
      if (n.name === 'functionDefinition') {
        // Leave function scope created earlier
        const sid = (n as AnyCstNode).__scopeId as number | undefined;
        if (typeof sid === 'number') {
          table.popScope();
            // Pop function name tracking
            if (functionStack.length > 0) functionStack.pop();
        }
      }
    }
  );

  // Second pass: find references and check resolution
  // During the second pass we need to temporarily set the current scope to the
  // function scope while inside a function so that parameters and local vars
  // resolve correctly.
  const previousScopes: number[] = [];
  walkCst(cst, (n) => {
    if (n.name === 'functionDefinition') {
      const sid = (n as AnyCstNode).__scopeId as number | undefined;
      if (typeof sid === 'number') {
        previousScopes.push(table.getCurrentScopeId());
        table.setCurrentScopeById(sid);
      }
    }
    if (n.name === 'variableOrFunctionCall') {
      // variableOrFunctionCall grammar: Identifier (optional function call)
      const idTokens = n.children?.Identifier;
      if (Array.isArray(idTokens) && idTokens[0] && isIToken(idTokens[0])) {
        const tok = idTokens[0] as IToken;
        // Check for LParen to detect function call - skip function calls
        const lparen = n.children?.LParen;
        if (!lparen) {
          const name = tok.image;
          
          // Check if this variableOrFunctionCall is part of a dot statement
          // by checking if its parent is a dotStatement
          let isPartOfDotStatement = false;
          const parent = (n as AnyCstNode & { __parent?: AnyCstNode }).__parent;
          if (parent && parent.name === 'dotStatement') {
            isPartOfDotStatement = true;
          }
          
          // Only report undefined variable if it's not part of a dot statement
          // (dot statement property names are validated separately in struct validator)
          if (!isPartOfDotStatement) {
            // Determine current scope by walking ancestor nodes to find enclosing functionDefinition
            // (Simpler approach: rely on table.resolve which uses current scope; to be safe ensure we set current scope when entering functionDefinition nodes)
            const varResolved = table.resolve(name);
            if (!varResolved) {
              diagnostics.push({
                range: {
                  start: { line: (tok.startLine ?? 1) - 1, character: (tok.startColumn ?? 1) - 1 },
                  end: { line: (tok.endLine ?? 1) - 1, character: (tok.endColumn ?? 1) },
                },
                message: `Undefined variable '${name}'`,
                severity: DiagnosticSeverity.Error,
                source: 'crmscript',
                code: 'CRMSCRIPT_E100',
              });
            }
            // Mark variable as used if present
            if (varResolved) {
              const key = `${varResolved.name}@${varResolved.scopeId}`;
              const rec = declaredVars.get(key);
              if (rec) rec.used = true;
            }
          }
        }
        else {
          // It's a function call: validate arity if function is defined
          const name = tok.image;
          const symbol = table.resolve(name);
          if (symbol && symbol.kind === 'function') {
            const expected = functionParams.get(name) ?? 0;
            const paramsNodes = n.children?.parameters;
            const actual = Array.isArray(paramsNodes) ? paramsNodes.length : 0;
            if (expected !== actual && process.env.DEBUG_SEM === 'true') {
              diagnostics.push({
                range: {
                  start: { line: (tok.startLine ?? 1) - 1, character: (tok.startColumn ?? 1) - 1 },
                  end: { line: (tok.endLine ?? 1) - 1, character: (tok.endColumn ?? 1) },
                },
                message: `Incorrect number of arguments for '${name}': expected ${expected}, got ${actual}`,
                severity: DiagnosticSeverity.Error,
                source: 'crmscript',
                code: 'CRMSCRIPT_E104',
              });
            }
          }
        }
      }
    }
    if (n.name === 'dotStatement') {
      // Validate struct member access inline during the first pass when scope context is available
      const varCall = n.children?.variableOrFunctionCall?.[0] as AnyCstNode | undefined;
      if (varCall && Array.isArray(varCall.children?.Identifier) && varCall.children?.Identifier[0]) {
        const prop = varCall.children.Identifier[0] as unknown as { image?: string; startLine?: number; startColumn?: number; endLine?: number; endColumn?: number };
        // Find object name by walking up to parent primaryExpression
        let objectName: string | undefined;
        const gp = ((n as unknown) as AnyCstNode & { __parent?: AnyCstNode }).__parent as AnyCstNode | undefined;
        if (gp && Array.isArray(gp.children?.variableOrFunctionCall) && gp.children.variableOrFunctionCall[0]) {
          const left = gp.children.variableOrFunctionCall[0] as AnyCstNode;
          const idTok = left.children?.Identifier?.[0] as unknown as { image?: string } | undefined;
          if (idTok && typeof idTok.image === 'string') objectName = idTok.image;
        }
        
        if (prop && typeof prop.image === 'string' && objectName) {
          // Resolve the base variable type in the current scope context
          const baseType = table.resolve(objectName)?.type;
          if (baseType) {
            // Map array types to Array for API lookup, same logic as completion handler
            let baseTypeName = baseType;
            if (baseType.endsWith('[]')) {
              baseTypeName = 'Array';
            }
            
            // Check if the member exists
            const members = structMembers.get(baseTypeName);
            let foundMember: string | undefined;
            if (members) {
              // First try exact match
              if (members.has(prop.image)) {
                foundMember = members.get(prop.image);
              } else {
                // Then try to find a method that starts with the name (for API cache methods with signatures)
                for (const [memberName, memberType] of members) {
                  if (memberName.startsWith(prop.image + '(')) {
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
              foundMember = builtInArrayMethods.includes(prop.image) ? 'void' : undefined;
            }
            
            // Determine if we should validate this type
            const shouldValidate = members !== undefined || baseTypeName === 'Array';
            
            // Only report diagnostics if we should validate this type and member was not found
            if (!foundMember && shouldValidate) {
              if (process.env.DEBUG_SEM === 'true') {
                // eslint-disable-next-line no-console
                console.log(`[inline-struct-validator] Invalid member '${prop.image}' on '${objectName}' (type: ${baseType} -> ${baseTypeName})`);
              }
              diagnostics.push({
                range: {
                  start: { line: (prop.startLine ?? 1) - 1, character: (prop.startColumn ?? 1) - 1 },
                  end: { line: (prop.endLine ?? 1) - 1, character: (prop.endColumn ?? 1) - 1 },
                },
                message: `Invalid struct member access '${prop.image}' on '${objectName}'`,
                severity: DiagnosticSeverity.Error,
                source: 'crmscript',
                code: 'CRMSCRIPT_E102',
              });
            }
          }
        }
      }
    }
  });

  // Exit handler to restore the scope when leaving functionDefinition nodes
  walkCst(cst, undefined, (n) => {
    if (n.name === 'functionDefinition') {
      const prev = previousScopes.pop();
      if (typeof prev === 'number') table.setCurrentScopeById(prev);
    }
  });

  // Unused variable detection (debug-only)
  if (process.env.DEBUG_SEM === 'true') {
    declaredVars.forEach((v, name) => {
      if (!v.used) {
        const parts = name.split('@');
        const varName = parts[0];
        const tok = v.tok;
        diagnostics.push({
          range: {
            start: { line: (tok.startLine ?? 1) - 1, character: (tok.startColumn ?? 1) - 1 },
            end: { line: (tok.endLine ?? 1) - 1, character: (tok.endColumn ?? 1) },
          },
          message: `Unused variable '${varName}'`,
          severity: DiagnosticSeverity.Warning,
          source: 'crmscript',
          code: 'CRMSCRIPT_W002',
        });
      }
    });
  }

  // Run struct member validation (currently syntactic/lightweight)
  // Populate struct members with built-in API types from the API cache
  if (apiCache && !apiCache.isEmpty()) {
    const allNamespaces = apiCache.getNamespaces();
    for (const namespace of allNamespaces) {
      const methods = apiCache.getMethodsInNamespace(namespace);
      if (methods.length > 0) {
        const members = new Map<string, string | undefined>();
        
        for (const method of methods) {
          // Store method name -> return type for struct member access validation
          members.set(method.name, method.returnType || 'Void');
        }
        
        // Add built-in type to struct members map
        structMembers.set(namespace, members);
        
        if (process.env.DEBUG_SEM === 'true') {
          // eslint-disable-next-line no-console
          console.log(`[API Cache] Added built-in type '${namespace}' with ${members.size} methods:`, Array.from(members.keys()));
        }
      }
    }
  }

  if (process.env.DEBUG_SEM === 'true') {
    // eslint-disable-next-line no-console
    console.log('structMembers map:', JSON.stringify(Array.from(structMembers.entries()).map(([k, m]) => [k, Array.from(m.entries())])));
  }
  // Run struct member validation (now handled inline during first pass for proper scope context)
  // const structDiags = validateStructMembers(cst, structMembers, table);
  // diagnostics.push(...structDiags);

  // Run type mismatch validator
  const typeDiags = validateTypes(cst, table, structMembers, apiCache);
  diagnostics.push(...typeDiags);

  // Run nesting depth validator
  const nestingDiags = validateNesting(cst);
  diagnostics.push(...nestingDiags);

  return diagnostics;
}
