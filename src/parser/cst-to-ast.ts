import type { CstNode, CstToken } from './cst-node';
import type { Program, VariableDecl, FunctionDecl, StructDecl, TypeName } from './ast-node';

// Very small CST-to-AST converter for minimal testing and tooling
export function convertProgram(cst: CstNode | undefined): Program {
  const program: Program = { body: [] };
  if (!cst || !cst.children) return program;
  for (const key of Object.keys(cst.children)) {
    for (const ch of cst.children[key] as CstNode[]) {
      if (!ch) continue;
      // Statements may wrap declarations; dig into statement children
      if (ch.name === 'statement' && ch.children) {
        for (const ck of Object.keys(ch.children)) {
          for (const inner of ch.children[ck] as CstNode[]) {
            if (!inner) continue;
            if (inner.name === 'variableDeclaration') {
              const vd = convertVariableDeclaration(inner);
              if (vd) program.body.push(vd);
            }
            if (inner.name === 'functionDefinition') {
              const fd = convertFunctionDefinition(inner);
              if (fd) program.body.push(fd);
            }
            if (inner.name === 'structDefinition') {
              const sd = convertStructDefinition(inner);
              if (sd) program.body.push(sd);
            }
          }
        }
      }
    }
  }
  return program;
}

function extractIdentifier(n?: CstNode): string | undefined {
  if (!n || !n.children) return undefined;
  const ids = n.children.Identifier as CstToken[] | undefined;
  if (ids && ids[0] && ids[0].image) return ids[0].image as string;
  return undefined;
}

function convertType(n?: CstNode): TypeName | undefined {
  if (!n) return undefined;
  const base = extractIdentifier(n);
  if (!base) return undefined;
  const dims = Array.isArray(n.children?.arrayDimension) ? n.children.arrayDimension!.length : 0;
  return base + '[]'.repeat(dims);
}

function convertVariableDeclaration(n: CstNode): VariableDecl | undefined {
  const name = extractIdentifier(n);
  const typeNode = (n.children?.type?.[0] as CstNode | undefined);
  const type = convertType(typeNode);
  if (!name) return undefined;
  return { kind: 'variable', name, type };
}

function convertFunctionDefinition(n: CstNode): FunctionDecl | undefined {
  const name = extractIdentifier(n);
  const typeNode = (n.children?.type?.[0] as CstNode | undefined);
  const returnType = convertType(typeNode);
  const params: Array<{ name: string; type?: TypeName }> = [];
  const paramsNode = n.children?.parametersDefinition as CstNode[] | undefined;
  if (Array.isArray(paramsNode) && paramsNode[0]) {
    const defs = paramsNode[0].children?.singleParameterDef as CstNode[] | undefined;
    if (Array.isArray(defs)) {
      for (const d of defs) {
        const pname = extractIdentifier(d);
        const ptype = convertType(d.children?.type?.[0] as CstNode | undefined);
        if (pname) params.push({ name: pname, type: ptype });
      }
    }
  }
  return { kind: 'function', name: name ?? 'anonymous', returnType, params, body: [] };
}

function convertStructDefinition(n: CstNode): StructDecl | undefined {
  const name = extractIdentifier(n);
  const members: VariableDecl[] = [];
  const varDecls = n.children?.variableDeclaration as CstNode[] | undefined;
  if (Array.isArray(varDecls)) {
    for (const vd of varDecls) {
      const mem = convertVariableDeclaration(vd);
      if (mem) members.push(mem);
    }
  }
  return { kind: 'struct', name, members };
}

export default convertProgram;
