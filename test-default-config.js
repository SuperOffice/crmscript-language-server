const { defaultConfig } = require('./dist/src/utils/config.js');
const fs = require('fs');

console.log('Default API path:', defaultConfig.apiYamlPath);
console.log('Path exists:', fs.existsSync(defaultConfig.apiYamlPath));

const { ApiReferenceCache } = require('./dist/src/utils/api-cache.js');
const cache = new ApiReferenceCache();
const success = cache.load(defaultConfig.apiYamlPath);
console.log('Load success:', success);
if (success) {
  console.log('Methods loaded:', cache.methods.size);
} else {
  console.log('Error:', cache.loadError?.message);
}