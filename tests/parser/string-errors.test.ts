import { CRMLexer } from '../../src/parser/tokens';

describe('Lexer Error - Unterminated String (T036)', () => {
  it('should report lex error for unterminated string literal', () => {
    const code = 'String s = "unterminated';
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors.length).toBeGreaterThan(0);
  });
});
