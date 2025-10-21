import { CRMLexer } from '../../src/parser/tokens';
import { parse } from '../../src/parser/parser';
import convertProgram from '../../src/parser/cst-to-ast';

describe('CST to AST conversion', () => {
  it('converts simple top-level declarations', () => {
    const code = `
      Integer x = 5;
      Integer add(Integer a, Integer b) { return a; }
      struct Point { Integer x; Integer y; };
    `;
    const lexResult = CRMLexer.tokenize(code);
    const cst = parse(lexResult.tokens);
  // eslint-disable-next-line no-console, @typescript-eslint/no-explicit-any
  console.log('CST children keys:', cst ? Object.keys((cst as unknown as any).children || {}) : 'no cst');
  const ast = convertProgram(cst);
    expect(ast.body.length).toBeGreaterThanOrEqual(3);
    const vars = ast.body.filter(b => b.kind === 'variable');
    expect(vars.length).toBeGreaterThanOrEqual(1);
  });
});
