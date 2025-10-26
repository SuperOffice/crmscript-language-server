const { getSemanticTokens, decodeSemanticTokens, SemanticTokenTypes } = require('../dist/tests/lsp/integration/semantic-tokens.test.js');

const code = `
Integer myVar = 10;
Integer result = myVar;
`.trim();

const tokens = getSemanticTokens(code);
const decoded = decodeSemanticTokens(tokens.data);

console.log('All tokens:');
decoded.forEach((t, i) => {
  console.log(`  ${i}: ${t.tokenType} "${t.text}" at (${t.line}, ${t.character}) modifiers=${t.tokenModifiers}`);
});

console.log('\nVariable tokens only:');
const varTokens = decoded.filter(t => t.tokenType === SemanticTokenTypes.variable);
varTokens.forEach((t, i) => {
  console.log(`  ${i}: "${t.text}" at (${t.line}, ${t.character}) modifiers=${t.tokenModifiers}`);
});
