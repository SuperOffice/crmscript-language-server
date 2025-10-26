import { CRMParser } from '../../src/parser/parser';
import { CRMLexer } from '../../src/parser/tokens';
import { computeSemanticDiagnostics, type AnyCstNode } from '../../src/semantic/semantic-diagnostics';

describe('Type Inference Fix Validation', () => {
  it('should correctly handle Bool assignments', () => {
    const code = 'Bool isActive = true;\nBool isInactive = false;';
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    
    const diagnostics = computeSemanticDiagnostics(cst as unknown as AnyCstNode);
    expect(diagnostics).toHaveLength(0);
  });

  it('should correctly handle Float assignments', () => {
    const code = 'Float percentage = 99.3;\nFloat rate = 0.5;';
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    
    const diagnostics = computeSemanticDiagnostics(cst as unknown as AnyCstNode);
    expect(diagnostics).toHaveLength(0);
  });

  it('should correctly handle Integer assignments', () => {
    const code = 'Integer count = 42;\nInteger zero = 0;';
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    
    const diagnostics = computeSemanticDiagnostics(cst as unknown as AnyCstNode);
    expect(diagnostics).toHaveLength(0);
  });

  it('should detect type mismatches correctly', () => {
    const code = 'Bool isActive = 42;'; // Integer assigned to Bool
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    
    const diagnostics = computeSemanticDiagnostics(cst as unknown as AnyCstNode);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toContain('Type mismatch');
    expect(diagnostics[0].message).toContain('Integer');
    expect(diagnostics[0].message).toContain('Bool');
  });

  it('should handle mixed valid assignments', () => {
    const code = `
      Bool isActive = true;
      Float percentage = 99.3;
      Integer count = 42;
      String name = "test";
    `;
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    
    const diagnostics = computeSemanticDiagnostics(cst as unknown as AnyCstNode);
    expect(diagnostics).toHaveLength(0);
  });
});