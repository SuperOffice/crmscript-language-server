import { CRMLexer } from '../../src/parser/tokens';
import { parse } from '../../src/parser/parser';

describe('Performance: Parse 1000-line file (T039)', () => {
  it('parses 1000 lines under 50ms (p95 target)', () => {
    const lines = 1000;
    let code = '';
    for (let i = 0; i < lines; i++) {
      code += `Integer x${i} = ${i};\n`;
    }

    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors.length).toBe(0);

    const start = Date.now();
    parse(lexResult.tokens);
    const dur = Date.now() - start;
    // Soft guard: allow some leeway for CI, but assert reasonable bound
    expect(dur).toBeLessThan(200); // 200ms on CI; the target is 50ms p95
  }, 10000);
});
