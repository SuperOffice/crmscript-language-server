import { CRMLexer } from '../../src/parser/tokens';
import { parse } from '../../src/parser/parser';
import { buildSymbolTable } from '../../src/semantic/scope-builder';
import type { AnyCstNode } from '../../src/semantic/semantic-diagnostics';

describe('Scope Builder', () => {
  it('defines variables and functions in symbol table', () => {
    const code = `
      Integer x = 1;
      Integer add(Integer a, Integer b) { return a; }
    `;
    const lexResult = CRMLexer.tokenize(code);
    const cst = parse(lexResult.tokens);
  const table = buildSymbolTable(cst as AnyCstNode);
    expect(table.resolve('x')).toBeDefined();
    expect(table.resolve('add')).toBeDefined();
  });
});
