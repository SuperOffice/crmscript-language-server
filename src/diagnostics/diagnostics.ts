import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver';
import { CRMLexer, Semi, LCurly, RCurly } from '../parser/tokens.js';
import { parse, parserInstance } from '../parser/parser.js';
import type { IToken } from 'chevrotain';
import { computeSemanticDiagnostics, AnyCstNode } from '../semantic/semantic-diagnostics';
import { ApiCacheAdapter } from '../lsp/adapters/api-cache-adapter';

function getNumericProp(obj: unknown, prop: string): number | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const v = (obj as Record<string, unknown>)[prop];
  return typeof v === 'number' ? v : undefined;
}

export function computeDiagnostics(
  text: string, 
  changedRange?: { startLine: number; endLine: number },
  contextLines: number = 2,
  apiCache?: ApiCacheAdapter
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lexResult = CRMLexer.tokenize(text);

  // Collect lex errors; filter by changedRange if provided
  const lexDiagnostics = lexResult.errors
    .filter(err => {
      if (!changedRange) return true;
      const line = (err.line ?? 1) - 1;
      return line >= changedRange.startLine && line <= changedRange.endLine;
    })
    .map(err => ({
      range: {
        start: { line: (err.line ?? 1) - 1, character: (err.column ?? 1) - 1 },
        end: { line: (err.line ?? 1) - 1, character: (err.column ?? 1) + (err.length ?? 1) },
      },
      message: err.message,
      severity: DiagnosticSeverity.Error,
      source: 'crmscript',
  // Map common lexer errors to CRMSCRIPT_ codes when possible
  code: (/unterminat/i.test(err.message) || /unexpected character: ->["']<-/i.test(err.message)) ? 'CRMSCRIPT_E001' : undefined,
    }));

  diagnostics.push(...lexDiagnostics);

  // If changedRange is specified, attempt to perform a localized parse on
  // a subset of tokens that cover the changed lines. This reduces work and
  // focuses diagnostics on the changed area. Fallback to full parse if a
  // subset cannot be determined.
  const tokens = lexResult.tokens;
  let cst: import('chevrotain').CstNode | undefined;
  let parseTokens: typeof tokens = tokens; // Declare at function scope
  
  if (changedRange) {
    // Find tokens overlapping the changed range
    const firstIdx = tokens.findIndex(t => typeof t.startLine === 'number' && (t.startLine - 1) >= changedRange.startLine && (t.startLine - 1) <= changedRange.endLine);
    const lastIdx = tokens.length - 1 - [...tokens].reverse().findIndex(t => typeof t.startLine === 'number' && (t.startLine - 1) >= changedRange.startLine && (t.startLine - 1) <= changedRange.endLine);
    if (firstIdx >= 0 && lastIdx >= 0 && firstIdx <= lastIdx) {
      // Expand to statement boundaries (improved): walk backwards/forwards
      // to nearest statement delimiter; also apply context lines expansion
      let start = firstIdx;
  const firstStartLine = typeof tokens[firstIdx].startLine === 'number' ? tokens[firstIdx].startLine - 1 : 0;
  let minLine = firstStartLine;
      for (let i = firstIdx - 1; i >= 0; i--) {
        const t = tokens[i];
        if (t.tokenType === Semi || t.tokenType === LCurly || t.tokenType === RCurly) {
          start = i + 1; // include the token after delimiter
          break;
        }
        minLine = Math.min(minLine, (typeof t.startLine === 'number' ? t.startLine - 1 : minLine));
      }
      let end = Math.min(tokens.length - 1, lastIdx);
  const lastStartLine = typeof tokens[lastIdx].startLine === 'number' ? tokens[lastIdx].startLine - 1 : 0;
  let maxLine = lastStartLine;
      for (let i = lastIdx + 1; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.tokenType === Semi || t.tokenType === RCurly) {
          end = i; // include the delimiter
          break;
        }
        maxLine = Math.max(maxLine, (typeof t.startLine === 'number' ? t.startLine - 1 : maxLine));
      }
  // Expand by context lines to catch surrounding multi-line constructs
      const expandedStartLine = Math.max(0, minLine - contextLines);
      const expandedEndLine = Math.max(0, maxLine + contextLines);
      // Find token indices corresponding to expanded lines
      // Ensure expansion includes matching braces for block context
      while (start > 0) {
        const t = tokens[start];
        if (typeof t?.startLine !== 'number' || (t.startLine - 1) <= expandedStartLine) break;
        start--;
      }
      while (end < tokens.length - 1) {
        const t = tokens[end];
        if (typeof t?.startLine !== 'number' || (t.startLine - 1) >= expandedEndLine) break;
        end++;
      }

      // Balance braces: if the selection has unmatched braces, expand to include matches
      // Compute net braces in the current window
      let net = 0;
      for (let i = start; i <= end; i++) {
        const t = tokens[i];
        if (!t) continue;
        if (t.tokenType === LCurly) net++;
        if (t.tokenType === RCurly) net--;
      }
      // If there are more closing braces than opening, scan backward to include openings
      if (net < 0) {
        let depth = net;
        let i = start - 1;
        while (i >= 0 && depth < 0) {
          const t = tokens[i];
          if (t.tokenType === LCurly) depth++;
          else if (t.tokenType === RCurly) depth--;
          i--;
        }
        start = Math.max(0, i + 1);
      }
      // If there are more openings than closing, scan forward to include closings
      if (net > 0) {
        let depth = net;
        let i = end + 1;
        while (i < tokens.length && depth > 0) {
          const t = tokens[i];
          if (t.tokenType === RCurly) depth--;
          else if (t.tokenType === LCurly) depth++;
          i++;
        }
        end = Math.min(tokens.length - 1, i - 1);
      }
      parseTokens = tokens.slice(start, end + 1);
      try {
        // Capture CST for semantic analysis later
        // parse returns the CST root
        cst = parse(parseTokens as unknown as IToken[]);
      } catch {
        // On any parse exception, fall back to full parse below
        parseTokens = tokens;
        cst = parse(tokens as unknown as IToken[]);
      }
    } else {
      // No token overlap; perform full parse
  cst = parse(tokens as unknown as IToken[]);
    }
  } else {
  cst = parse(tokens as unknown as IToken[]);
  }
  // Compute semantic diagnostics from parser CST (if available)
  const cstRoot = cst;
  if (cstRoot) {
    // CRITICAL FIX: Semantic analysis requires full document context
    // If we're doing incremental parsing, we must use full CST for semantic analysis
    let semanticCst = cstRoot;
    
    if (changedRange && parseTokens !== tokens) {
      // We did incremental parsing for syntax errors, but semantic analysis needs full context
      try {
        semanticCst = parse(tokens as unknown as IToken[]);
      } catch {
        // If full parse fails, keep the partial CST but mark semantic diagnostics as potentially incomplete
        semanticCst = cstRoot;
      }
    }
    
    // Compute semantic diagnostics for the full CST, regardless of changedRange
    const semanticDiags = computeSemanticDiagnostics(semanticCst as unknown as AnyCstNode, apiCache);
    
    // Filter semantic diagnostics by changedRange if explicitly requested
    if (changedRange) {
      const filteredSemanticDiags = semanticDiags.filter(diag => {
        const line = diag.range.start.line;
        const included = line >= changedRange.startLine && line <= changedRange.endLine;
        if (process.env.DEBUG_SEM === 'true') {
          // eslint-disable-next-line no-console
          console.log(`[diagnostic-filter] Line ${line}: ${included ? 'INCLUDED' : 'EXCLUDED'} (range: ${changedRange.startLine}-${changedRange.endLine})`);
        }
        return included;
      });
      diagnostics.push(...filteredSemanticDiags);
    } else {
      if (process.env.DEBUG_SEM === 'true') {
        // eslint-disable-next-line no-console
        console.log(`[diagnostic-filter] NOT FILTERING: no changedRange specified`);
      }
      // Always include all semantic diagnostics for consistency
      diagnostics.push(...semanticDiags);
    }
  }
  const parseDiagnostics = parserInstance.errors
    .filter(e => {
      if (!changedRange) return true;
      // Prefer token.startLine, but fall back to previousToken start line if needed
  const prevTok: unknown = (e as unknown as { previousToken?: unknown }).previousToken;
  const tokLine = typeof e.token?.startLine === 'number' ? e.token.startLine - 1 : (getNumericProp(prevTok, 'startLine') !== undefined ? (getNumericProp(prevTok, 'startLine')! - 1) : 0);
      const line = Math.max(0, tokLine);
      return line >= changedRange.startLine && line <= changedRange.endLine;
    })
    .map(e => {
  const prev: unknown = (e as unknown as { previousToken?: unknown }).previousToken;
  const startLine = typeof e.token?.startLine === 'number' ? Math.max(0, (e.token.startLine ?? 1) - 1) : (getNumericProp(prev, 'startLine') !== undefined ? Math.max(0, getNumericProp(prev, 'startLine')! - 1) : 0);
  const startChar = typeof e.token?.startColumn === 'number' ? Math.max(0, (e.token.startColumn ?? 1) - 1) : (getNumericProp(prev, 'startColumn') !== undefined ? Math.max(0, getNumericProp(prev, 'startColumn')! - 1) : 0);
      const endLine = typeof e.token?.endLine === 'number' ? Math.max(0, (e.token.endLine ?? 1) - 1) : startLine;
      const endChar = typeof e.token?.endColumn === 'number' ? Math.max(0, e.token.endColumn ?? 0) : startChar;
      return {
        range: {
          start: { line: startLine, character: startChar },
          end: { line: endLine, character: endChar },
        },
        message: e.message,
        severity: DiagnosticSeverity.Error,
        source: 'crmscript',
      } as Diagnostic;
    });

  diagnostics.push(...parseDiagnostics);
  // Sanitize ranges: ensure numeric fields and valid end positions
  diagnostics.forEach(d => {
    if (d.range) {
      const sLine = Number(d.range.start.line);
      const sChar = Number(d.range.start.character);
      const eLine = Number(d.range.end.line);
      const eChar = Number(d.range.end.character);
      d.range.start.line = Number.isFinite(sLine) ? sLine : 0;
      d.range.start.character = Number.isFinite(sChar) ? sChar : 0;
      d.range.end.line = Number.isFinite(eLine) ? eLine : d.range.start.line;
      d.range.end.character = Number.isFinite(eChar) ? eChar : d.range.start.character;
    }
  });
  if (process.env.DEBUG_SEM === 'true') {
    // eslint-disable-next-line no-console
    console.log('computeDiagnostics: ', JSON.stringify(diagnostics, null, 2));
  }

  return diagnostics;
}
