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
    const currentText = document.getText();
    
    // Clear any existing timer for this URI to prevent multiple executions
    if (this.timers.has(uri)) {
      clearTimeout(this.timers.get(uri)!);
      this.timers.delete(uri);
    }
    
    // Determine changed line range by comparing with last captured text
    const prevText = this.lastText.get(uri);
    let changedRange: { startLine: number; endLine: number } | undefined;
    
    if (prevText !== undefined && prevText !== currentText) {
      const prevLines = prevText.split(/\r?\n/);
      const currLines = currentText.split(/\r?\n/);
      
      // Find first differing line
      let start = 0;
      while (start < prevLines.length && start < currLines.length && prevLines[start] === currLines[start]) {
        start++;
      }
      
      // Find last differing line
      let endPrev = prevLines.length - 1;
      let endCurr = currLines.length - 1;
      while (endPrev >= start && endCurr >= start && prevLines[endPrev] === currLines[endCurr]) {
        endPrev--;
        endCurr--;
      }
      
      // Set changed range if we found differences
      if (start <= Math.max(endPrev, endCurr)) {
        changedRange = { 
          startLine: start, 
          endLine: Math.max(endPrev, endCurr) 
        };
        
        // If the changed area spans >100 lines, fall back to full reparse
        const span = changedRange.endLine - changedRange.startLine + 1;
        if (span > 100) {
          changedRange = undefined;
        }
      }
    }

    // Update the text snapshot immediately for next comparison
    this.lastText.set(uri, currentText);
    
    const timer = setTimeout(() => {
      this.timers.delete(uri);
      
      try {
        const diagnostics = computeDiagnostics(document, changedRange);
        onDiagnosticsReady(uri, diagnostics);
      } catch (err) {
        // Log errors but ensure the callback is still called
        console.error('Error computing diagnostics:', err);
        onDiagnosticsReady(uri, []);
      }
    }, this.debounceMs);
    
    this.timers.set(uri, timer);
  }

  cancel(uri: string): void {
    const timer = this.timers.get(uri);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(uri);
    }
  }
}
