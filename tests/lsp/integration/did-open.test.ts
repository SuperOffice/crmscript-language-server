/**
 * Integration test for textDocument/didOpen with syntax errors
 * Task: T031 [P] [US1]
 * 
 * Tests that when a document is opened with syntax errors,
 * diagnostics are generated and sent to the client.
 * 
 * Per FR-001: Syntax error detection with error codes
 * Per SC-001: <1s diagnostic delivery
 */

import { DiagnosticSeverity, Diagnostic } from 'vscode-languageserver';
import { computeDiagnostics } from '../../../src/diagnostics/diagnostics.js';

describe('LSP Integration - textDocument/didOpen', () => {
  /**
   * Helper to create diagnostics from source code
   * Mimics what the LSP server will do in didOpen handler
   */
  function buildDiagnostics(text: string): Diagnostic[] {
    return computeDiagnostics(text);
  }

  describe('Syntax Error Detection', () => {
    it('should detect missing semicolon', () => {
      const code = `Integer x = 5`;
  // eslint-disable-next-line no-console
  console.log('Code snippet for function test:', JSON.stringify(code));
  const diagnostics = buildDiagnostics(code);
      
      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].severity).toBe(DiagnosticSeverity.Error);
      expect(diagnostics[0].source).toBe('crmscript');
    });

    it('should detect unterminated string literal', () => {
      const code = `String s = "hello`;
      const diagnostics = buildDiagnostics(code);
      
      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].severity).toBe(DiagnosticSeverity.Error);
    });

    it('should detect malformed foreach syntax', () => {
      const code = `foreach (Integer i collection) { }`;
      const diagnostics = buildDiagnostics(code);
      
      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].severity).toBe(DiagnosticSeverity.Error);
    });

    it('should detect unmatched parentheses', () => {
      const code = `if (x > 5 { return; }`;
      const diagnostics = buildDiagnostics(code);
      
      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].severity).toBe(DiagnosticSeverity.Error);
    });

    it('should detect multiple syntax errors', () => {
      const code = `
        Integer x = 5
        String s = "unterminated
        foreach (Integer i collection) { }
      `;
      const diagnostics = buildDiagnostics(code);
      
      // Should detect multiple errors
      expect(diagnostics.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Valid Code', () => {
    it('should return no diagnostics for valid variable declaration', () => {
      const code = `Integer x = 5;`;
      const diagnostics = buildDiagnostics(code);
      // Debug: log diagnostics
      // eslint-disable-next-line no-console
      console.log('Diagnostics for function test:', JSON.stringify(diagnostics, null, 2));
      expect(diagnostics.length).toBe(0);
    });

    it('should return no diagnostics for valid function', () => {
      const code = `
        Integer add(Integer a, Integer b) {
          return a + b;
        }
      `;
      const diagnostics = buildDiagnostics(code);
      // eslint-disable-next-line no-console
      console.log('Diagnostics for function test:', JSON.stringify(diagnostics, null, 2));
      
      expect(diagnostics.length).toBe(0);
    });

    it('should return no diagnostics for valid foreach', () => {
      const code = `
        Integer[] arr;
        foreach (Integer i in arr) {
          print(i);
        }
      `;
      const diagnostics = buildDiagnostics(code);
      
      expect(diagnostics.length).toBe(0);
    });
  });

  describe('Performance', () => {
    it('should generate diagnostics within 1 second', () => {
      // Generate a reasonably sized file (100 lines)
      const lines = Array(100).fill('Integer x = 5;').join('\n');
      
      const startTime = Date.now();
      buildDiagnostics(lines);
      const duration = Date.now() - startTime;
      
      // Should complete within 1000ms per SC-001
      expect(duration).toBeLessThan(1000);
    });

    it('should handle empty document efficiently', () => {
      const code = '';
      const startTime = Date.now();
      const diagnostics = buildDiagnostics(code);
      const duration = Date.now() - startTime;
      
      expect(diagnostics.length).toBe(0);
      expect(duration).toBeLessThan(100); // Should be very fast
    });
  });

  describe('Diagnostic Details', () => {
    it('should include correct line/column ranges', () => {
      const code = `Integer x = 5`;
      const diagnostics = buildDiagnostics(code);
      
      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].range).toBeDefined();
      // Log diagnostic when range values are invalid to help debugging
      if (Number.isNaN(diagnostics[0].range.start.line) || Number.isNaN(diagnostics[0].range.start.character)) {
        // eslint-disable-next-line no-console
        console.error('Invalid diagnostic range:', JSON.stringify(diagnostics, null, 2));
      }
      expect(diagnostics[0].range.start.line).toBeGreaterThanOrEqual(0);
      expect(diagnostics[0].range.start.character).toBeGreaterThanOrEqual(0);
    });

    it('should include descriptive error messages', () => {
      const code = `Integer x = 5`;
      const diagnostics = buildDiagnostics(code);
      
      expect(diagnostics.length).toBeGreaterThan(0);
      expect(diagnostics[0].message).toBeDefined();
      expect(diagnostics[0].message.length).toBeGreaterThan(0);
    });
  });
});
