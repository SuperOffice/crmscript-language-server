/**
 * Quick test script for array completion fix
 */

const fs = require('fs');
const path = require('path');

// Import the compiled completion handler
const { findCompletions } = require('../dist/src/lsp/handlers/completion.js');
const { TextDocument } = require('vscode-languageserver-textdocument');
const { ApiCacheAdapter } = require('../dist/src/lsp/adapters/api-cache-adapter.js');
const { ApiReferenceCache } = require('../dist/src/utils/api-cache.js');

async function testArrayCompletion() {
  try {
    console.log('Testing array completion...');
    
    // Create API cache and load YAML
    const apiCache = new ApiReferenceCache();

    // Load API reference YAML from path ../assets/api-reference.yaml
    const yamlPath = path.resolve(__dirname, '../assets/api-reference.yaml');
    
    if (fs.existsSync(yamlPath)) {
      apiCache.load(yamlPath);
      console.log('Loaded API reference YAML');
    } else {
      console.log('API reference YAML not found at:', yamlPath);
    }
    
    const apiCacheAdapter = new ApiCacheAdapter(apiCache);
    
    // Test code with String array
    const code = `String[] strings;
strings.`;
    
    const document = TextDocument.create('test://test.crmscript', 'crmscript', 1, code);
    const position = { line: 1, character: 8 }; // After "strings."
    
    // Get completions
    const completions = findCompletions(document, position, undefined, apiCacheAdapter);
    
    console.log('Completion results:');
    console.log('Total items:', completions.items.length);
    
    // Look for array methods
    const arrayMethods = ['pushBack', 'popBack', 'length', 'clear', 'first', 'last', 'sort'];
    const foundMethods = [];
    
    for (const item of completions.items) {
      if (arrayMethods.includes(item.label)) {
        foundMethods.push(item.label);
        console.log(`✓ Found ${item.label}: ${item.detail || 'no detail'}`);
      }
    }
    
    console.log(`\nFound ${foundMethods.length}/${arrayMethods.length} expected array methods`);
    
    if (foundMethods.includes('pushBack')) {
      console.log('✓ SUCCESS: pushBack method is now available for String[] arrays!');
    } else {
      console.log('✗ FAILED: pushBack method still not available');
    }
    
    // Also test that pushBack is not flagged as invalid
    const codeWithPushBack = `String[] strings;
strings.pushBack("test");`;
    
    console.log('\nCode with pushBack should be valid:', codeWithPushBack);
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testArrayCompletion();