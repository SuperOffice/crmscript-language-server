import { CRMLexer } from '../../src/parser/tokens.js';
import { parse } from '../../src/parser/parser.js';
import { buildSymbolTable } from '../../src/semantic/scope-builder.js';

test('inspect CST and symbol table for nested for loop', () => {
  const code = `
void myFunction() {
  Integer level1 = 1;
  if (true) {
    Integer level2 = 2;
    for (Integer i = 0; i < 10; i++) {
      Integer level3 = 3;
      
    }
  }
}
`.trim();

  const lex = CRMLexer.tokenize(code);
  console.log('tokens', lex.tokens.map(t => `${t.tokenType.name}(${t.image}) [${t.startOffset}-${t.endOffset}]`));
  const cst = parse(lex.tokens);
  function dump(node: any, indent = 0) {
    if (!node || !node.name) return;
    console.log(' '.repeat(indent) + node.name);
    if (node.children) {
      for (const k of Object.keys(node.children)) {
        for (const ch of node.children[k]) {
          dump(ch, indent + 2);
        }
      }
    }
  }
  dump(cst as any);

  // Find and dump specific forStmt subtree
  function findAndDumpFor(node: any) {
    if (!node || !node.name || !node.children) return false;
    if (node.name === 'forStmt') {
      console.log('--- forStmt subtree ---');
      dump(node, 2);
      return true;
    }
    for (const k of Object.keys(node.children)) {
      for (const ch of node.children[k]) {
        if (findAndDumpFor(ch)) return true;
      }
    }
    return false;
  }
  findAndDumpFor(cst as any);

  const table = buildSymbolTable(cst as any, code);
  // Print scopes and symbol keys
  // eslint-disable-next-line no-console
  console.log('scopes', Array.from((table as any).scopes?.values?.() || []).map((s: any) => ({ id: s.id, start: s.startOffset, end: s.endOffset, symbols: Array.from(s.symbols.keys()) })));
});
