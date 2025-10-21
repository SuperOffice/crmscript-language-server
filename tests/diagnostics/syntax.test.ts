import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver';
import { computeDiagnostics } from '../../src/diagnostics/diagnostics';
import { CRMLexer } from '../../src/parser/tokens';
import { parse } from '../../src/parser/parser';

/**
 * Helper to build diagnostics from text (mirroring server.ts logic)
 */
function buildDiagnostics(text: string): Diagnostic[] {
  return computeDiagnostics(text);
}

describe('Diagnostics (FR-001, FR-004)', () => {
  describe('Syntax Errors', () => {
    it('should report error for missing semicolon', () => {
      const code = 'Integer x';
      const diags = buildDiagnostics(code);
      expect(diags.length).toBeGreaterThan(0);
      expect(diags[0].severity).toBe(DiagnosticSeverity.Error);
    });

    it('should report error for unmatched braces', () => {
      const code = 'if (true) { x = 1;';
      const diags = buildDiagnostics(code);
      expect(diags.length).toBeGreaterThan(0);
    });

    it('should report error for malformed foreach', () => {
      const code = 'foreach (Integer item items) { }';
      const diags = buildDiagnostics(code);
      expect(diags.length).toBeGreaterThan(0);
    });

    it('should report no errors for valid code', () => {
      const code = 'Integer x = 42;';
      const diags = buildDiagnostics(code);
      expect(diags).toHaveLength(0);
    });
  });

  describe('Lexer Errors', () => {
    it('should report error for invalid characters', () => {
      const code = 'Integer $ = 1;';
      const diags = buildDiagnostics(code);
      expect(diags.length).toBeGreaterThan(0);
    });

    it('should provide precise error ranges', () => {
      const code = 'Integer x = $;';
      const diags = buildDiagnostics(code);
      expect(diags.length).toBeGreaterThan(0);
      expect(diags[0].range.start.line).toBe(0);
      // Check that range is defined
      expect(diags[0].range).toBeDefined();
    });
  });

  describe('Error Recovery', () => {
    it('should continue parsing after error', () => {
      const code = `
        Integer x
        Integer y = 10;
      `;
      const diags = buildDiagnostics(code);
      // Should have error for missing semicolon but continue parsing
      expect(diags.length).toBeGreaterThan(0);
      // CST should still be produced
      const lex = CRMLexer.tokenize(code);
      const cst = parse(lex.tokens);
      expect(cst).toBeDefined();
    });

    it('should recover from statement-level errors', () => {
      const code = `
        if (x > 0 { y = 1; }
        Integer z = 5;
      `;
      const diags = buildDiagnostics(code);
      expect(diags.length).toBeGreaterThan(0);
      // Parser should continue
      const lex = CRMLexer.tokenize(code);
      const cst = parse(lex.tokens);
      expect(cst).toBeDefined();
    });
  });

  describe('Diagnostic Codes (FR-019)', () => {
    it('should have source set to crmscript', () => {
      const code = 'Integer $ = 1;';
      const diags = buildDiagnostics(code);
      expect(diags.length).toBeGreaterThan(0);
      expect(diags[0].source).toBe('crmscript');
    });

    // Future: test CRMSCRIPT_ prefixed codes when implemented
    it.skip('should use CRMSCRIPT_ prefixed diagnostic codes', () => {
      const code = 'Integer x;';
      buildDiagnostics(code);
      // Once codes are added, verify prefix
      // expect(diags[0].code).toMatch(/^CRMSCRIPT_/);
    });
  });

  describe('Multiple Errors', () => {
    it('should report all syntax errors in file', () => {
      const code = `
        Integer x
        String name
        return
      `;
      const diags = buildDiagnostics(code);
      // Multiple missing semicolons
      expect(diags.length).toBeGreaterThan(1);
    });
  });
});
