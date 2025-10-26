const { CRMScriptParser } = require('../dist/src/parser/parser.js');
const { buildSymbolTable } = require('../dist/src/semantic/scope-builder.js');
const { findCompletions } = require('../dist/src/lsp/handlers/completion.js');

console.log('Testing struct member completion filtering...\n');

const code = `struct Contact {
  String name;
  String email;
  Integer phone;
}

struct Vector {
  Integer x;
  Integer y;
}

void test() {
  Contact c = createContact();
  Vector v = createVector();
  c.
}`;

const parser = new CRMScriptParser();
const { cst, tokens } = parser.parse(code);
const { scopes, symbols } = buildSymbolTable(cst, tokens);

// Test completion at position after "c."
const position = { line: 14, character: 4 }; // Position after "c."
const result = findCompletions('file:///test.crmscript', position, cst, tokens, symbols, scopes);

console.log('=== Completion Results ===');
console.log(`Total completions: ${result.items.length}`);

// Filter for struct member completions
const structMembers = result.items.filter(item => 
  item.kind === 5 && // Field kind
  ['name', 'email', 'phone', 'x', 'y'].includes(item.label)
);

console.log('\n=== Struct Member Completions ===');
structMembers.forEach(item => {
  console.log(`- ${item.label} (${item.detail || 'no type'})`);
});

// Check if Contact members are present
const contactMembers = ['name', 'email', 'phone'];
const vectorMembers = ['x', 'y'];

const foundContactMembers = structMembers.filter(item => 
  contactMembers.includes(item.label)
);

const foundVectorMembers = structMembers.filter(item => 
  vectorMembers.includes(item.label)
);

console.log('\n=== Filtering Analysis ===');
console.log(`Contact members found: ${foundContactMembers.length}/3`);
foundContactMembers.forEach(item => console.log(`  ✓ ${item.label}`));

console.log(`Vector members found: ${foundVectorMembers.length}/3`);
foundVectorMembers.forEach(item => console.log(`  ❌ ${item.label} (should not appear)`));

const isCorrectlyFiltered = foundContactMembers.length === 3 && foundVectorMembers.length === 0;
console.log(`\n${isCorrectlyFiltered ? '✅' : '❌'} Struct member filtering: ${isCorrectlyFiltered ? 'WORKING' : 'BROKEN'}`);