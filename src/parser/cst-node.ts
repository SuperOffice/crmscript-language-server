export type CstToken = { image?: string; startLine?: number; startColumn?: number; endLine?: number; endColumn?: number };

export interface CstNode {
  name: string;
  children: Record<string, unknown[]>;
  __parent?: CstNode;
}

export default CstNode;
