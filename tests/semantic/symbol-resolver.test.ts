import { CRMLexer } from '../../src/parser/tokens';
import { parse } from '../../src/parser/parser';
import { buildSymbolTable } from '../../src/semantic/scope-builder';
import { resolveSymbol } from '../../src/semantic/symbol-resolver';
import type { AnyCstNode } from '../../src/semantic/semantic-diagnostics';

describe('Symbol Resolver', () => {
  it('resolves symbols defined in table', () => {
    const code = `
      Integer x = 1;
      Integer add(Integer a, Integer b) { return a; }
    `;
    const lexResult = CRMLexer.tokenize(code);
    const cst = parse(lexResult.tokens) as AnyCstNode;
    const table = buildSymbolTable(cst);
    const symX = resolveSymbol(table, 'x');
    expect(symX).toBeDefined();
    expect(symX?.kind).toBe('variable');
    const symAdd = resolveSymbol(table, 'add');
    expect(symAdd).toBeDefined();
    expect(symAdd?.kind).toBe('function');
  });
});
