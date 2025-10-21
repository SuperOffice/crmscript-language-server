import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver';
import type { AnyCstNode } from '../semantic-diagnostics';
import { IToken } from 'chevrotain';

/**
 * Validates nesting depth of control structures (if, while, for, foreach).
 * Emits CRMSCRIPT_W001 warning if nesting exceeds the configured limit (default: 64).
 *
 * @param cst - The CST root node to validate
 * @param maxDepth - Maximum allowed nesting depth (default: 64)
 * @returns Array of diagnostics for excessive nesting violations
 */
export function validateNesting(cst: AnyCstNode, maxDepth: number = 64): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  let currentDepth = 0;
  const nestingNodeTypes = new Set([
    'ifStmt',
    'whileStmt',
    'forStmt',
    'foreachStmt',
  ]);

  /**
   * Walk the CST and track nesting depth of control structures.
   * When entering a nesting node, increment depth; when exiting, decrement.
   */
  function walk(node: AnyCstNode | undefined, enter: (n: AnyCstNode) => void, exit: (n: AnyCstNode) => void): void {
    if (!node || !node.children) return;
    if (node.name && enter) enter(node);
    for (const key of Object.keys(node.children)) {
      for (const child of node.children[key]) {
        const ch = child as AnyCstNode;
        if (ch && ch.name) {
          walk(ch, enter, exit);
        }
      }
    }
    if (node.name && exit) exit(node);
  }

  walk(cst,
    (n) => {
      // Entering a nesting node
      if (nestingNodeTypes.has(n.name!)) {
        currentDepth++;
        if (currentDepth > maxDepth) {
          // Emit warning for excessive nesting
          // Try to find a token to locate the diagnostic
          let tok: IToken | undefined;
          // Look for keyword tokens like If, While, For, Foreach
          for (const key of ['If', 'While', 'For', 'Foreach']) {
            const tokens = n.children?.[key];
            if (Array.isArray(tokens) && tokens[0]) {
              tok = tokens[0] as IToken;
              break;
            }
          }
          
          if (tok) {
            diagnostics.push({
              range: {
                start: { line: (tok.startLine ?? 1) - 1, character: (tok.startColumn ?? 1) - 1 },
                end: { line: (tok.endLine ?? 1) - 1, character: (tok.endColumn ?? 1) },
              },
              message: `Excessive nesting depth: ${currentDepth} levels (maximum allowed: ${maxDepth})`,
              severity: DiagnosticSeverity.Warning,
              source: 'crmscript',
              code: 'CRMSCRIPT_W001',
            });
          }
        }
      }
    },
    (n) => {
      // Exiting a nesting node
      if (nestingNodeTypes.has(n.name!)) {
        currentDepth--;
      }
    }
  );

  return diagnostics;
}

export default validateNesting;
