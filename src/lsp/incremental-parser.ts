import { TextDocument } from 'vscode-languageserver-textdocument';
import { Diagnostic } from 'vscode-languageserver';

/**
 * Minimal incremental parser scheduler.
 * Schedules diagnostics rebuild for a document with debounce.
 */
export class IncrementalParser {
  private readonly debounceMs: number;
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private lastText: Map<string, string> = new Map();

  constructor(debounceMs: number = 40) {
    this.debounceMs = debounceMs;
  }

  scheduleDiagnostics(
    document: TextDocument,
    computeDiagnostics: (doc: TextDocument, changedRange?: { startLine: number; endLine: number }) => Diagnostic[],
    onDiagnosticsReady: (uri: string, diagnostics: Diagnostic[]) => void
  ): void {
    const uri = document.uri;
    // CRITICAL FIX: Snapshot current text BEFORE any processing
    const currentText = document.getText();
    
    // Determine changed line range by comparing with last captured text
    const prevText = this.lastText.get(uri);
    let changedRange: { startLine: number; endLine: number } | undefined;
    if (prevText !== undefined && prevText !== currentText) {
      const prevLines = prevText.split(/\r?\n/);
      const currLines = currentText.split(/\r?\n/);
      let start = 0;
      while (start < prevLines.length && start < currLines.length && prevLines[start] === currLines[start]) {
        start++;
      }
      let endPrev = prevLines.length - 1;
      let endCurr = currLines.length - 1;
      while (endPrev >= start && endCurr >= start && prevLines[endPrev] === currLines[endCurr]) {
        endPrev--;
        endCurr--;
      }
      if (start <= endCurr) changedRange = { startLine: start, endLine: endCurr };
    }

    // If the changed area spans >100 lines, fall back to full reparse
    if (changedRange) {
      const span = changedRange.endLine - changedRange.startLine + 1;
      if (span > 100) {
        changedRange = undefined;
      } else {
        // CRITICAL FIX: Invalidate incremental parsing for structural changes
        // Check if changes affect function/struct boundaries  
        const changedLines = currentText.split(/\r?\n/).slice(changedRange.startLine, changedRange.endLine + 1);
        const hasStructuralChange = changedLines.some(line => 
          /^\s*(struct|void|function|Integer|String|Bool|Float)\s+\w+/.test(line) ||
          /^\s*}\s*$/.test(line) ||
          /^\s*{\s*$/.test(line)
        );
        
        if (hasStructuralChange) {
          // Force full reparse for structural changes to ensure symbol consistency
          changedRange = undefined;
        }
      }
    }

    if (this.timers.has(uri)) {
      clearTimeout(this.timers.get(uri));
      this.timers.delete(uri);
      // CRITICAL FIX: Also cancel active marker to prevent stale results
      this.timers.delete(uri + ':active');
    }
    const timer = setTimeout(() => {
      this.timers.delete(uri);
      
      // CRITICAL FIX: Check if this request was canceled while waiting
      if (!this.timers.has(uri + ':active')) {
        return; // Request was canceled, don't send stale diagnostics
      }
      
      try {
        const diagnostics = computeDiagnostics(document, changedRange);
        
        // Double-check cancellation before sending results
        if (this.timers.has(uri + ':active')) {
          onDiagnosticsReady(uri, diagnostics);
          // CRITICAL FIX: Update snapshot with the text we actually processed
          this.lastText.set(uri, currentText);
        }
      } catch (err) {
        // swallow parse errors in scheduler
        // eslint-disable-next-line no-console
        console.error('Error computing diagnostics', err);
      } finally {
        // Clean up active marker
        this.timers.delete(uri + ':active');
      }
    }, this.debounceMs);
    
    this.timers.set(uri, timer);
    // Mark as active to track cancellation
    this.timers.set(uri + ':active', setTimeout(() => {}, 0));
  }

  cancel(uri: string): void {
    const t = this.timers.get(uri);
    if (t) {
      clearTimeout(t);
      this.timers.delete(uri);
    }
    // CRITICAL FIX: Also cancel active marker to prevent stale results
    this.timers.delete(uri + ':active');
  }
}
