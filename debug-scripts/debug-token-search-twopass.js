const { TextDocument } = require('vscode-languageserver-textdocument');
const { Position } = require('vscode-languageserver');
const { CRMLexer } = require('../dist/src/parser/tokens.js');

// Test the FIXED findTokenBeforePosition function with two-pass approach
function findTokenBeforePosition(tokens, offset) {
  let beforeToken = null;
  console.log(`Finding token before offset ${offset}:`);

  // First pass: look for exact start position matches (highest priority)
  console.log('  First pass - exact start matches:');
  for (const token of tokens) {
    console.log(`    Token ${token.tokenType.name}("${token.image}") [${token.startOffset}-${token.endOffset}]: startOffset === ${offset} = ${token.startOffset === offset}`);
    if (token.startOffset === offset) {
      console.log(`    *** RETURNING exact match: ${token.tokenType.name}`);
      return token;
    }
  }

  // Second pass: look for tokens the cursor is inside
  console.log('  Second pass - inside tokens:');
  for (const token of tokens) {
    if (token.startOffset === undefined || token.endOffset === undefined) continue;
    
    const insideCondition = token.startOffset < offset && offset <= token.endOffset + 1;
    const beforeCondition = token.endOffset < offset;
    
    console.log(`    Token ${token.tokenType.name}("${token.image}") [${token.startOffset}-${token.endOffset}]:`);
    console.log(`      inside: ${token.startOffset} < ${offset} && ${offset} <= ${token.endOffset + 1} = ${insideCondition}`);
    console.log(`      before: ${token.endOffset} < ${offset} = ${beforeCondition}`);

    // If cursor is inside this token (including right after last char), return it
    if (insideCondition) {
      console.log(`      *** RETURNING this token (inside)`);
      return token;
    }

    // Otherwise, token ends before cursor - remember as previous
    if (beforeCondition) {
      console.log(`      *** Remembering as beforeToken`);
      beforeToken = token;
      continue;
    }

    // We've passed the cursor position and not inside any token
    console.log(`      *** Breaking (passed cursor)`);
    break;
  }

  console.log(`  *** RETURNING beforeToken: ${beforeToken ? beforeToken.tokenType.name : 'null'}`);
  return beforeToken;
}

// Test string literal completion
const code = 'void test() {\n  "hello".\n}';
const position = Position.create(1, 9);

// Calculate offset
let offset = 0;
const lines = code.split('\n');
for (let i = 0; i < position.line; i++) {
  offset += lines[i].length + 1;
}
offset += position.character;
console.log('Offset:', offset);

// Tokenize
const lexResult = CRMLexer.tokenize(code);
console.log('\nTokens:');
lexResult.tokens.forEach((token, i) => {
  console.log(`${i}: ${token.tokenType.name}("${token.image}") [${token.startOffset}-${token.endOffset}]`);
});

console.log('\nTesting TWO-PASS findTokenBeforePosition:');
const result = findTokenBeforePosition(lexResult.tokens, offset);
console.log('\nResult:', result ? `${result.tokenType.name}("${result.image}")` : 'null');