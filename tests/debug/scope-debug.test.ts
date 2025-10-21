import { CRMLexer } from '../../src/parser/tokens.js';
import { parse } from '../../src/parser/parser.js';
import { buildSymbolTable } from '../../src/semantic/scope-builder.js';

test('inspect scopes for EOF example', () => {
  const code = `
void myFunction() {
  Integer var1 = 10;
  `;

  const lexResult = CRMLexer.tokenize(code);
  const cst = parse(lexResult.tokens as any) as any;
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const table = buildSymbolTable(cst, code as any);

  // Print scope ranges and symbols
  // eslint-disable-next-line no-console
  console.log('scopes:', Array.from((table as any).scopes.values()).map((s: any) => ({ id: s.id, start: s.startOffset, end: s.endOffset, symbols: Array.from(s.symbols.keys()) })));
  // eslint-disable-next-line no-console
  console.log('cursor offset at EOF:', code.length - 1);
  // Try to find scope by EOF offset
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sid = (table as any).findScopeByOffset ? (table as any).findScopeByOffset(code.length - 1) : undefined;
  // eslint-disable-next-line no-console
  console.log('findScopeByOffset for EOF:', sid);
  expect(true).toBe(true);
});
