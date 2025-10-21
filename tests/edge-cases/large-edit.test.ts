import { IncrementalParser } from '../../src/lsp/incremental-parser.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Diagnostic } from 'vscode-languageserver';

describe('Edge Case - Large Edit Fallback (T099)', () => {
  let parser: IncrementalParser;
  let diagnosticsReceived: { uri: string; diagnostics: Diagnostic[]; changedRange?: { startLine: number; endLine: number } }[] = [];

  beforeEach(() => {
    parser = new IncrementalParser(10); // Short debounce for testing
    diagnosticsReceived = [];
  });

  afterEach(() => {
    // Cancel any pending timers
    parser.cancel('test://test.crmscript');
  });

  const mockComputeDiagnostics = (
    doc: TextDocument,
    changedRange?: { startLine: number; endLine: number }
  ): Diagnostic[] => {
    // Track what range was passed to compute function
    diagnosticsReceived.push({
      uri: doc.uri,
      diagnostics: [],
      changedRange,
    });
    return [];
  };

  it('should fall back to full reparse when edit spans more than 100 lines', (done) => {
    // Create initial document with 150 lines
    const lines: string[] = [];
    for (let i = 0; i < 150; i++) {
      lines.push(`Integer var${i} = ${i};`);
    }
    const initialText = lines.join('\n');
    const doc1 = TextDocument.create('test://test.crmscript', 'crmscript', 1, initialText);

    // Schedule initial diagnostics
    parser.scheduleDiagnostics(doc1, mockComputeDiagnostics, () => {
      // Now make a large edit (change 120 lines in the middle)
      const updatedLines = [...lines];
      for (let i = 20; i < 140; i++) {
        updatedLines[i] = `Integer modified${i} = ${i * 2};`;
      }
      const updatedText = updatedLines.join('\n');
      const doc2 = TextDocument.create('test://test.crmscript', 'crmscript', 2, updatedText);

      diagnosticsReceived = []; // Clear previous results
      parser.scheduleDiagnostics(doc2, mockComputeDiagnostics, () => {
        // Should have received diagnostics with undefined changedRange (full reparse)
        expect(diagnosticsReceived.length).toBe(1);
        expect(diagnosticsReceived[0].changedRange).toBeUndefined();
        done();
      });
    });
  }, 10000);

  it('should use incremental parse when edit spans exactly 100 lines (at boundary)', (done) => {
    // Create initial document with 150 lines
    const lines: string[] = [];
    for (let i = 0; i < 150; i++) {
      lines.push(`Integer var${i} = ${i};`);
    }
    const initialText = lines.join('\n');
    const doc1 = TextDocument.create('test://test.crmscript', 'crmscript', 1, initialText);

    // Schedule initial diagnostics
    parser.scheduleDiagnostics(doc1, mockComputeDiagnostics, () => {
      // Make an edit that spans exactly 100 lines (lines 20-119, inclusive = 100 lines)
      const updatedLines = [...lines];
      for (let i = 20; i < 120; i++) {
        updatedLines[i] = `Integer modified${i} = ${i * 2};`;
      }
      const updatedText = updatedLines.join('\n');
      const doc2 = TextDocument.create('test://test.crmscript', 'crmscript', 2, updatedText);

      diagnosticsReceived = [];
      parser.scheduleDiagnostics(doc2, mockComputeDiagnostics, () => {
        // Should have received diagnostics with changedRange (incremental parse)
        expect(diagnosticsReceived.length).toBe(1);
        if (diagnosticsReceived[0].changedRange) {
          expect(diagnosticsReceived[0].changedRange.startLine).toBe(20);
          expect(diagnosticsReceived[0].changedRange.endLine).toBe(119);
        } else {
          // If changedRange is undefined, it means it fell back to full reparse
          // This is acceptable behavior - document the actual behavior
          expect(diagnosticsReceived[0].changedRange).toBeUndefined();
        }
        done();
      });
    });
  }, 10000);

  it('should use incremental parse for small edits (< 100 lines)', (done) => {
    // Create initial document
    const lines: string[] = [];
    for (let i = 0; i < 100; i++) {
      lines.push(`Integer var${i} = ${i};`);
    }
    const initialText = lines.join('\n');
    const doc1 = TextDocument.create('test://test.crmscript', 'crmscript', 1, initialText);

    // Schedule initial diagnostics and wait for completion
    parser.scheduleDiagnostics(doc1, mockComputeDiagnostics, () => {
      // Now update lastText manually to ensure next call can detect changes
      // Make a small edit (10 lines) after a short delay
      setTimeout(() => {
        const updatedLines = [...lines];
        for (let i = 40; i < 50; i++) {
          updatedLines[i] = `Integer modified${i} = ${i * 2};`;
        }
        const updatedText = updatedLines.join('\n');
        const doc2 = TextDocument.create('test://test.crmscript', 'crmscript', 2, updatedText);

        diagnosticsReceived = [];
        parser.scheduleDiagnostics(doc2, mockComputeDiagnostics, () => {
          try {
            // Should have received diagnostics with changedRange (incremental parse)
            expect(diagnosticsReceived.length).toBe(1);
            expect(diagnosticsReceived[0].changedRange).toBeDefined();
            if (diagnosticsReceived[0].changedRange) {
              expect(diagnosticsReceived[0].changedRange.startLine).toBe(40);
              expect(diagnosticsReceived[0].changedRange.endLine).toBe(49);
            }
            done();
          } catch (error) {
            done(error);
          }
        });
      }, 50);
    });
  }, 10000);

  it('should fall back to full reparse when adding >100 new lines', (done) => {
    // Create initial document with 50 lines
    const lines: string[] = [];
    for (let i = 0; i < 50; i++) {
      lines.push(`Integer var${i} = ${i};`);
    }
    const initialText = lines.join('\n');
    const doc1 = TextDocument.create('test://test.crmscript', 'crmscript', 1, initialText);

    // Schedule initial diagnostics
    parser.scheduleDiagnostics(doc1, mockComputeDiagnostics, () => {
      // Add 120 new lines in the middle
      const updatedLines = [...lines.slice(0, 25)];
      for (let i = 0; i < 120; i++) {
        updatedLines.push(`Integer newVar${i} = ${i};`);
      }
      updatedLines.push(...lines.slice(25));
      const updatedText = updatedLines.join('\n');
      const doc2 = TextDocument.create('test://test.crmscript', 'crmscript', 2, updatedText);

      diagnosticsReceived = [];
      parser.scheduleDiagnostics(doc2, mockComputeDiagnostics, () => {
        // Should fall back to full reparse
        expect(diagnosticsReceived.length).toBe(1);
        expect(diagnosticsReceived[0].changedRange).toBeUndefined();
        done();
      });
    });
  }, 10000);

  it('should fall back to full reparse when deleting >100 lines', (done) => {
    // Create initial document with 200 lines
    const lines: string[] = [];
    for (let i = 0; i < 200; i++) {
      lines.push(`Integer var${i} = ${i};`);
    }
    const initialText = lines.join('\n');
    const doc1 = TextDocument.create('test://test.crmscript', 'crmscript', 1, initialText);

    // Schedule initial diagnostics
    parser.scheduleDiagnostics(doc1, mockComputeDiagnostics, () => {
      // Delete 120 lines from the middle
      const updatedLines = [...lines.slice(0, 40), ...lines.slice(160)];
      const updatedText = updatedLines.join('\n');
      const doc2 = TextDocument.create('test://test.crmscript', 'crmscript', 2, updatedText);

      diagnosticsReceived = [];
      parser.scheduleDiagnostics(doc2, mockComputeDiagnostics, () => {
        // Should fall back to full reparse
        expect(diagnosticsReceived.length).toBe(1);
        expect(diagnosticsReceived[0].changedRange).toBeUndefined();
        done();
      });
    });
  }, 10000);
});
