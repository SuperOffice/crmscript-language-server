/**
 * Integration test for publishDiagnostics behavior
 * Task: T033 [P] [US1]
 *
 * Ensures diagnostics from parser are transformed and would be sent to
 * the client in the expected shape (uri + diagnostics array)
 */

import { Diagnostic } from 'vscode-languageserver';
import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';

function buildDiagnosticsForUri(uri: string, text: string): { uri: string; diagnostics: Diagnostic[] } {
  return { uri, diagnostics: computeDiagnostics(text) };
}

describe('LSP Integration - publishDiagnostics', () => {
  it('should produce a diagnostics payload with uri and diagnostics array', () => {
    const uri = 'file://test.crm';
    const text = 'Integer x = 5';
    const payload = buildDiagnosticsForUri(uri, text);

    expect(payload).toHaveProperty('uri');
    expect(payload).toHaveProperty('diagnostics');
    expect(Array.isArray(payload.diagnostics)).toBeTruthy();
    expect(payload.diagnostics.length).toBeGreaterThan(0);
    expect(payload.diagnostics[0].source).toBe('crmscript');
  });

  it('should send empty diagnostics array for valid documents', () => {
    const uri = 'file://valid.crm';
    const text = 'Integer x = 5;';
    const payload = buildDiagnosticsForUri(uri, text);

    expect(payload.uri).toBe(uri);
    expect(payload.diagnostics.length).toBe(0);
  });
});
