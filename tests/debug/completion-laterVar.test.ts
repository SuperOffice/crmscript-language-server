import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { findCompletions } from '../../src/lsp/handlers/completion.js';
import { CRMLexer } from '../../src/parser/tokens.js';
import { parse } from '../../src/parser/parser.js';
import { buildSymbolTable } from '../../src/semantic/scope-builder.js';

test('laterVar not suggested before declaration', () => {
  const code = `
void myFunction() {
  
  Integer laterVar = 42;
}
`.trim();

  const doc = TextDocument.create('file:///later.crmscript', 'crmscript', 1, code);
  const pos = Position.create(1, 2);
  const completions = findCompletions(doc, pos, undefined as any);
  // eslint-disable-next-line no-console
  console.log('completions', completions.items.map(i => i.label));

  // Also print symbol table details
  const lex = CRMLexer.tokenize(code);
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const cst = parse(lex.tokens as any) as any;
  const st = buildSymbolTable(cst, code);
  // eslint-disable-next-line no-console,@typescript-eslint/no-explicit-any
  console.log('scopes', Array.from((st as any).scopes.values()).map((s: any) => ({ id: s.id, start: s.startOffset, end: s.endOffset, symbols: Array.from(s.symbols.entries()) })));

  const later = completions.items.find(it => it.label === 'laterVar');
  expect(later).toBeUndefined();
});
