const { ApiReferenceCache } = require('./dist/src/utils/api-cache.js');
const path = require('path');
const fs = require('fs');

console.log('Current working directory:', process.cwd());

// Test different paths
const testPaths = [
  './assets/api-reference.yaml',
  'assets/api-reference.yaml',
  path.resolve('./assets/api-reference.yaml'),
  path.join(process.cwd(), 'assets', 'api-reference.yaml')
];

testPaths.forEach(testPath => {
  console.log(`\nTesting path: ${testPath}`);
  console.log(`Path exists: ${fs.existsSync(testPath)}`);
  
  if (fs.existsSync(testPath)) {
    const cache = new ApiReferenceCache();
    const success = cache.load(testPath);
    console.log(`Load success: ${success}`);
    if (success) {
      console.log(`Methods loaded: ${cache.methods.size}`);
    } else {
      console.log(`Error: ${cache.loadError?.message}`);
    }
  }
});