import { TextDocument } from 'vscode-languageserver-textdocument';
import { Diagnostic } from 'vscode-languageserver';
import { IncrementalParser } from '../../src/lsp/incremental-parser.js';

describe('IncrementalParser', () => {
  it('should debounce diagnostics and call handler once', async () => {
    const parser = new IncrementalParser(20);
    const doc = TextDocument.create('file://a', 'crm', 1, 'Integer x = 5;');
    let calls = 0;
  const compute: (d: TextDocument) => Diagnostic[] = () => [];
  const handler: (uri: string, diagnostics?: Diagnostic[]) => void = () => { calls++; };

    // Rapidly schedule
    parser.scheduleDiagnostics(doc, compute, handler);
    parser.scheduleDiagnostics(doc, compute, handler);
    parser.scheduleDiagnostics(doc, compute, handler);

    // Wait longer than debounce
    await new Promise(r => setTimeout(r, 50));
    expect(calls).toBe(1);
  });

  it('should cancel scheduled diagnostics', async () => {
    const parser = new IncrementalParser(50);
    const doc = TextDocument.create('file://b', 'crm', 1, '');
    let calls = 0;
  const compute: (d: TextDocument) => Diagnostic[] = () => [];
  const handler: (uri: string, diagnostics?: Diagnostic[]) => void = () => { calls++; };

    parser.scheduleDiagnostics(doc, compute, handler);
    parser.cancel(doc.uri);

    await new Promise(r => setTimeout(r, 70));
    expect(calls).toBe(0);
  });

  it('should fallback to full reparse for large edits (>100 lines)', async () => {
    const parser = new IncrementalParser(20);
    const base = Array(300).fill('Integer x = 5;').join('\n');
    const doc1 = TextDocument.create('file://c', 'crm', 1, base);

    const changedRanges: Array<{ startLine: number; endLine: number } | undefined> = [];
    const compute = (d: TextDocument, cr?: { startLine: number; endLine: number }): Diagnostic[] => {
      changedRanges.push(cr);
      return [];
    };
    const handler = (_uri: string, _diags?: Diagnostic[]): void => {};

    // Initial snapshot
    parser.scheduleDiagnostics(doc1, compute, handler);
    await new Promise(r => setTimeout(r, 40));

    // Small edit: change single line
    const small = base.split('\n');
    small[1] = 'Integer x = 6;';
    const doc2 = TextDocument.create('file://c', 'crm', 1, small.join('\n'));
    parser.scheduleDiagnostics(doc2, compute, handler);
    await new Promise(r => setTimeout(r, 40));

    // Large edit: add many lines, forcing fallback
    const large = small.concat(Array(200).fill('Integer extra = 1;')).join('\n');
    const doc3 = TextDocument.create('file://c', 'crm', 1, large);
    parser.scheduleDiagnostics(doc3, compute, handler);
    await new Promise(r => setTimeout(r, 40));

    // We expect: first call (initial) -> undefined, second -> defined (small change), third -> undefined (fallback)
    expect(changedRanges.length).toBeGreaterThanOrEqual(3);
    expect(changedRanges[1]).toBeDefined();
    expect(changedRanges[2]).toBeUndefined();
  });
});
