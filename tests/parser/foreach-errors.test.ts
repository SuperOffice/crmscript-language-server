import { CRMLexer } from '../../src/parser/tokens';
import { parse, parserInstance } from '../../src/parser/parser';

describe('Parser Error Handling - foreach syntax (T035)', () => {
  it('should report parse error for malformed foreach and continue', () => {
    const code = 'foreach (Integer i collection) { }';
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors.length).toBe(0);

    const cst = parse(lexResult.tokens);
    expect(parserInstance.errors.length).toBeGreaterThan(0);
    expect(cst).toBeDefined();
  });
});
