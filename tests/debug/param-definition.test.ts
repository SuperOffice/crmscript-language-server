import { findDefinition } from '../../src/lsp/handlers/definition.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';
import { CRMLexer } from '../../src/parser/tokens.js';
import { parse } from '../../src/parser/parser.js';
import { buildSymbolTable } from '../../src/semantic/scope-builder.js';
import { AnyCstNode } from '../../src/semantic/semantic-diagnostics.js';

describe('Debug - Parameter Definition', () => {
  it('should debug parameter resolution', () => {
    const code = `
void resize(Integer width, Integer height) {
  Integer area = width * height;
}
`.trim();

    // Parse and build symbol table
    const lexResult = CRMLexer.tokenize(code);
    const cst = parse(lexResult.tokens);
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);

    // Log all scopes
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const scopes = (symbolTable as any).scopes as Map<number, any>;
    console.log('Scopes:');
    for (const [id, scope] of scopes.entries()) {
      console.log(`  Scope ${id}: start=${scope.startOffset} end=${scope.endOffset} parent=${scope.parent?.id}`);
      console.log(`    Symbols:`, Array.from(scope.symbols.keys()));
    }

    // Try to resolve 'width' from line 1
    const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
    
    // Let's print line 1 to see exact positions
    const lines = code.split('\n');
    console.log(`Line 1: "${lines[1]}"`);
    for (let i = 0; i < lines[1].length; i++) {
      if (i % 10 === 0) console.log(`Position ${i}: "${lines[1][i]}"`);
    }
    
    const position = Position.create(1, 17); // "width" starts around char 17
    
    // Calculate offset manually
    let offset = 0;
    for (let i = 0; i < 1; i++) {
      offset += lines[i].length + 1;
    }
    offset += 17;
    console.log(`Position (1, 17) = offset ${offset}, character at offset: "${code[offset]}"`);
    
    // Find scope at this offset
    const scopeId = symbolTable.findScopeByOffset(offset);
    console.log(`Scope at offset ${offset}: ${scopeId}`);
    
    // Try to find the token
    const lexResult2 = CRMLexer.tokenize(code);
    const tokens = lexResult2.tokens;
    console.log('Tokens around offset', offset);
    for (const tok of tokens) {
      if (tok.startOffset && tok.endOffset && tok.startOffset <= offset && offset <= tok.endOffset) {
        console.log(`  Token at cursor: "${tok.image}" [${tok.startOffset}-${tok.endOffset}] type=${tok.tokenType.name}`);
      }
    }
    
    const definition = findDefinition(document, position);
    console.log('Definition:', definition);
    
    expect(definition).not.toBeNull();
  });
});
