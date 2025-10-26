const { computeDiagnostics } = require('../dist/src/diagnostics/diagnostics.js');
const { ApiReferenceCache } = require('../dist/src/utils/api-cache.js');
const { ApiCacheAdapter } = require('../dist/src/lsp/adapters/api-cache-adapter.js');

// Set up API cache
const apiCache = new ApiReferenceCache();
const yamlPath = path.resolve(__dirname, '../assets/api-reference.yaml');
const success = apiCache.load(yamlPath);
console.log('API cache loaded:', success, 'with', apiCache.methods.size, 'methods');

// Test with small code sample
const text = 'Vector names; names.pushBack("test");';
const apiCacheAdapter = new ApiCacheAdapter(apiCache);
const diagnostics = computeDiagnostics(text, undefined, 2, apiCacheAdapter);
console.log('=== FINAL DIAGNOSTICS ===');
console.log('Total:', diagnostics.length);
diagnostics.forEach(d => {
  if (d.message.includes('pushBack')) {
    console.log('pushBack error:', d.message);
  }
});