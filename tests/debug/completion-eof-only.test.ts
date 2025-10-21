import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { findCompletions } from '../../src/lsp/handlers/completion.js';

test('EOF completion direct call', () => {
  const code = `
void myFunction() {
  Integer var1 = 10;
  `;
  const doc = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const pos = Position.create(2, 2);
  // eslint-disable-next-line no-console
  console.log('code lines:');
  code.split('\n').forEach((l, i) => {
    // eslint-disable-next-line no-console
    console.log(i, l.length, JSON.stringify(l));
  });

  const completions = findCompletions(doc, pos, undefined as any);
  // eslint-disable-next-line no-console
  console.log('completion count', completions.items.length);
  // eslint-disable-next-line no-console
  console.log('items', completions.items.map(i => i.label));

  const var1 = completions.items.find(it => it.label === 'var1');
  expect(var1).toBeDefined();
});
