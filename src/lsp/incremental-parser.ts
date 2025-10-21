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
    // Determine changed line range by comparing with last captured text
    const prevText = this.lastText.get(uri);
    let changedRange: { startLine: number; endLine: number } | undefined;
  if (prevText !== undefined && prevText !== document.getText()) {
      const prevLines = prevText.split(/\r?\n/);
      const currLines = document.getText().split(/\r?\n/);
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
      }
    }

    if (this.timers.has(uri)) {
      clearTimeout(this.timers.get(uri));
    }
    const timer = setTimeout(() => {
      this.timers.delete(uri);
      try {
        const diagnostics = computeDiagnostics(document, changedRange);
        onDiagnosticsReady(uri, diagnostics);
        // Update lastText snapshot
        this.lastText.set(uri, document.getText());
      } catch (err) {
        // swallow parse errors in scheduler
        // eslint-disable-next-line no-console
        console.error('Error computing diagnostics', err);
      }
    }, this.debounceMs);
    this.timers.set(uri, timer);
  }

  cancel(uri: string): void {
    const t = this.timers.get(uri);
    if (t) {
      clearTimeout(t);
      this.timers.delete(uri);
    }
  }
}
