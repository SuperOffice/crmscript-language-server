import { CRMLexer } from '../../src/parser/tokens';
import { parse, parserInstance } from '../../src/parser/parser';

describe('Parser Error Recovery - Missing Semicolon (T034)', () => {
  it('should report error for missing semicolon and continue parsing', () => {
    const code = `
      Integer x
      Integer y = 10;
      Integer z = 5;
    `;

    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors.length).toBe(0);

    const cst = parse(lexResult.tokens);
    // Should produce at least one parser error for missing semicolon
    expect(parserInstance.errors.length).toBeGreaterThan(0);
    // And CST should still be produced
    expect(cst).toBeDefined();
  });
});
