import { findDefinition } from '../../src/lsp/handlers/definition.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';

describe('Debug - Literal Definition', () => {
  it('should return null for literal position', () => {
    const code = `Integer x = 123;`;
    
    const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
    
    // Position 12 should be in "123"
    // eslint-disable-next-line no-console
    console.log(`Character at position 12: "${code[12]}"`);
    const position = Position.create(0, 12);
    
    const definition = findDefinition(document, position);
    // eslint-disable-next-line no-console
    console.log('Definition:', definition);
    
    expect(definition).toBeNull();
  });
});
