const { TextDocument } = require('vscode-languageserver-textdocument');
const { Position } = require('vscode-languageserver');
const { findCompletions } = require('../dist/src/lsp/handlers/completion.js');
const { ApiReferenceCache } = require('../dist/src/utils/api-cache.js');
const { ApiCacheAdapter } = require('../dist/src/lsp/adapters/api-cache-adapter.js');
const path = require('path');

// Load API cache like in the test
const yamlPath = path.resolve(__dirname, '../assets/api-reference.yaml');
const apiCache = new ApiReferenceCache();
const success = apiCache.load(yamlPath);

if (!success) {
  console.error('Failed to load API reference:', apiCache.loadError?.message);
  process.exit(1);
}

const apiCacheAdapter = new ApiCacheAdapter(apiCache);

// Create a simple document with member access
const document = TextDocument.create(
  'file:///test.crmscript',
  'crmscript',
  1,
  'void test() {\n  String s = "hello";\n  s.\n}'
);

// Position right after the dot
const position = Position.create(2, 4);

console.log('Document text:', JSON.stringify(document.getText()));
console.log('Position:', position);

try {
  const completions = findCompletions(document, position, undefined, apiCacheAdapter);
  console.log('Completion items:', completions?.items.length || 0);
  console.log('Labels:', completions?.items.map(item => item.label).slice(0, 10));
  
  // Let's also check what happens if we manually ask for String type members
  console.log('\nManual test - String type members:');
  const stringMembers = apiCacheAdapter.getTypeMembers('String');
  console.log('String members count:', stringMembers.length);
  console.log('First 5 String members:', stringMembers.slice(0, 5).map(m => m.name));
} catch (error) {
  console.error('Error:', error.message);
}