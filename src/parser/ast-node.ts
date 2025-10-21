export type TypeName = string; // e.g., 'Integer', 'Integer[]'

export interface VariableDecl {
  kind: 'variable';
  name: string;
  type?: TypeName;
  initializer?: unknown;
}

export interface FunctionDecl {
  kind: 'function';
  name: string;
  returnType?: TypeName;
  params: Array<{ name: string; type?: TypeName }>;
  body: unknown[];
}

export interface StructDecl {
  kind: 'struct';
  name?: string;
  members: VariableDecl[];
}

export type TopLevelDecl = VariableDecl | FunctionDecl | StructDecl;

export interface Program {
  body: TopLevelDecl[];
}

export default Program;
