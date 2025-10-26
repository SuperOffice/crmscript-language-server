const { TextDocument } = require('vscode-languageserver-textdocument');
const { Position } = require('vscode-languageserver');
const { CRMLexer } = require('../dist/src/parser/tokens.js');

// Test string literal completion - this is what the failing test is doing
const code = 'void test() {\n  "hello".\n}';
const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);

console.log('Code with character positions:');
const lines = code.split('\n');
lines.forEach((line, i) => {
  console.log(`Line ${i}: "${line}"`);
  console.log(`      ${'0123456789'.repeat(Math.ceil(line.length / 10))}`);
  console.log(`      ${Array.from({length: line.length}, (_, j) => j % 10).join('')}`);
});

// Position right after the dot following string literal
const position = Position.create(1, 9);
console.log('\nPosition:', position);

// Tokenize to see what tokens we have
const lexResult = CRMLexer.tokenize(code);
console.log('\nTokens:');
lexResult.tokens.forEach((token, i) => {
  console.log(`${i}: ${token.tokenType.name}("${token.image}") [${token.startOffset}-${token.endOffset}]`);
});

console.log('\nCalculating offset for position (1, 9):');
// Position to offset calculation like in the code
let offset = 0;
for (let i = 0; i < position.line; i++) {
  offset += lines[i].length + 1; // +1 for newline
}
offset += position.character;
console.log('Calculated offset:', offset);

// Find what character is at this offset
console.log('Character at offset:', JSON.stringify(code.charAt(offset)));