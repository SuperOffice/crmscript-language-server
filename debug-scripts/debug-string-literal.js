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

// Test string literal completion - this is what the failing test is doing
const document = TextDocument.create(
  'file:///test.crmscript',
  'crmscript',
  1,
  'void test() {\n  "hello".\n}'
);

// Position right after the dot following string literal
const position = Position.create(1, 9);

console.log('Testing string literal completion:');
console.log('Document text:', JSON.stringify(document.getText()));
console.log('Position:', position);

try {
  const completions = findCompletions(document, position, undefined, apiCacheAdapter);
  console.log('Completion items:', completions?.items.length || 0);
  console.log('First 10 labels:', completions?.items.map(item => item.label).slice(0, 10));
} catch (error) {
  console.error('Error:', error.message);
}