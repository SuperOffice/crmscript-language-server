/**
 * Type stubs for entities not yet implemented
 * These will be replaced with full implementations in later tasks
 */

/**
 * Placeholder for CstNode (Concrete Syntax Tree Node)
 * Full implementation in later tasks per data-model.md Section 1.3
 */
export interface CstNode {
  name: string;
  children: Record<string, CstElement[]>;
  recoveredNode?: boolean;
}

export type CstElement = CstNode | unknown; // Token type not yet available

/**
 * Placeholder for AstNode (Abstract Syntax Tree Node)
 * Full implementation in later tasks per data-model.md Section 2.1
 */
export interface AstNode {
  nodeType: string;
  [key: string]: unknown;
}

/**
 * Placeholder for SymbolTable
 * Full implementation in later tasks per data-model.md Section 3.1
 */
export interface SymbolTable {
  symbols: Map<string, unknown>;
}

/**
 * Placeholder for Diagnostic
 * Full implementation in later tasks per data-model.md Section 4.1
 */
export interface Diagnostic {
  severity: 'error' | 'warning' | 'info' | 'hint';
  message: string;
  range: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
}

/**
 * Placeholder for ParseError
 * Full implementation in later tasks
 */
export interface ParseError {
  message: string;
  offset: number;
  line: number;
  column: number;
}
