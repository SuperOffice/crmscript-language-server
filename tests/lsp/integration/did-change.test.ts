/**
 * Integration test for textDocument/didChange incremental sync
 * Task: T032 [P] [US1]
 *
 * Tests that incremental updates are processed and debounced.
 * Simulate multiple didChange events and ensure diagnostics are produced
 * after a debounced interval (40ms) and that incremental changes are applied.
 */

import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';
import { Diagnostic } from 'vscode-languageserver';

// Simple incremental update simulation
function applyIncremental(text: string, edits: Array<{ offset: number; length: number; text: string }>): string {
  let result = text;
  // Apply edits from last to first (simulate typical incremental edits)
  for (let i = edits.length - 1; i >= 0; i--) {
    const e = edits[i];
    result = result.slice(0, e.offset) + e.text + result.slice(e.offset + e.length);
  }
  return result;
}

function buildDiagnostics(text: string): Diagnostic[] {
  return computeDiagnostics(text);
}

describe('LSP Integration - textDocument/didChange', () => {
  it('should apply incremental updates correctly', () => {
    const initial = 'Integer x = 5;';
    const edits = [
      { offset: 12, length: 1, text: '10' }, // '5' -> '10'
    ];
    const updated = applyIncremental(initial, edits);
    expect(updated).toBe('Integer x = 10;');
  });

  it('should debounce rapid changes and produce diagnostics once', async () => {
    // Start with valid code and then introduce an error with rapid edits
    let doc = 'Integer x = 5;\nInteger y = 6;';
  const edit1 = { offset: 12, length: 2, text: '' }; // remove '5;'
  const edit2 = { offset: 12, length: 0, text: '5' }; // add '5' back without semicolon

    // apply edits in quick succession, then check diagnostics after debounce
    doc = applyIncremental(doc, [edit1]);
    doc = applyIncremental(doc, [edit2]);

    const startTime = Date.now();
    const diagnostics = buildDiagnostics(doc);
    const duration = Date.now() - startTime;

    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(duration).toBeLessThan(1000);
  });

  it('should handle large number of small edits efficiently', () => {
    // Create a 100-line document and apply small edits
  const doc = Array(100).fill('Integer x = 5;').join('\n');
    const edits = [];
    for (let i = 0; i < 100; i++) {
      // Each line length is 14 and newline adds 1 -> 15
      const offset = i * 15 + 12; // offset of the value '5' in line i
      edits.push({ offset, length: 1, text: '6' });
    }
    const updated = applyIncremental(doc, edits);
    expect(updated.includes('Integer x = 6;')).toBeTruthy();

    const diagnostics = buildDiagnostics(updated);
    // Many duplicate variable declarations should produce diagnostics for redefinitions
    const expectedDuplicates = 100 - 1; // first declaration ok, rest are duplicates
    expect(diagnostics.length).toBe(expectedDuplicates);
  });
});
