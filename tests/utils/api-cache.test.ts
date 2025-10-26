/**
 * ApiReferenceCache Tests
 * Verifies API YAML parsing and graceful degradation per FR-016
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ApiReferenceCache } from '../../src/utils/api-cache.js';

describe('ApiReferenceCache', () => {
  let cache: ApiReferenceCache;
  let tempDir: string;

  beforeEach(() => {
    cache = new ApiReferenceCache();
    // Create temp directory for test files
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-cache-test-'));
  });

  afterEach(() => {
    // Clean up temp directory
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  /**
   * Helper to create a test YAML file
   */
  function createYamlFile(filename: string, content: string): string {
    const filepath = path.join(tempDir, filename);
    fs.writeFileSync(filepath, content, 'utf8');
    return filepath;
  }

  describe('Initial State', () => {
    it('should start with empty state', () => {
      expect(cache.methods.size).toBe(0);
      expect(cache.namespaces.size).toBe(0);
      expect(cache.loadError).toBeNull();
      expect(cache.lastLoadTime).toBe(0);
      expect(cache.yamlPath).toBeNull();
    });

    it('should have no methods initially', () => {
      expect(cache.hasAnyMethods()).toBe(false);
    });
  });

  describe('Valid YAML Loading', () => {
    it('should load valid YAML with single method', () => {
      const yaml = `
methods:
  - name: printLine
    namespace: Global
    description: Print a line to stdout
    returnType: Void
    parameters:
      - name: text
        type: String
        description: Text to print
        optional: false
`;
      const filepath = createYamlFile('valid-single.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(true);
      expect(cache.loadError).toBeNull();
      expect(cache.yamlPath).toBe(filepath);
      expect(cache.methods.size).toBe(1);
      expect(cache.hasAnyMethods()).toBe(true);
      expect(cache.lastLoadTime).toBeGreaterThan(0);

      const method = cache.getMethod('printLine');
      expect(method).toBeDefined();
      expect(method!.name).toBe('printLine');
      expect(method!.namespace).toBe('Global');
      expect(method!.description).toBe('Print a line to stdout');
      expect(method!.returnType).toBe('Void');
      expect(method!.parameters).toHaveLength(1);
      expect(method!.parameters[0].name).toBe('text');
      expect(method!.parameters[0].type).toBe('String');
      expect(method!.parameters[0].description).toBe('Text to print');
      expect(method!.parameters[0].optional).toBe(false);
    });

    it('should load valid YAML with multiple methods', () => {
      const yaml = `
methods:
  - name: getString
    namespace: String
    description: Get string value
    returnType: String
    parameters: []
  - name: getInteger
    namespace: Integer
    description: Get integer value
    returnType: Integer
    parameters: []
  - name: stringLength
    namespace: String
    description: Get string length
    returnType: Integer
    parameters:
      - name: str
        type: String
        description: Input string
`;
      const filepath = createYamlFile('valid-multi.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(true);
      expect(cache.methods.size).toBe(3);
      expect(cache.getMethod('getString')).toBeDefined();
      expect(cache.getMethod('getInteger')).toBeDefined();
      expect(cache.getMethod('stringLength')).toBeDefined();
    });

    it('should group methods by namespace', () => {
      const yaml = `
methods:
  - name: printLine
    namespace: Global
    description: Print line
    returnType: Void
    parameters: []
  - name: getLength
    namespace: String
    description: Get length
    returnType: Integer
    parameters: []
  - name: toUpper
    namespace: String
    description: Convert to uppercase
    returnType: String
    parameters: []
`;
      const filepath = createYamlFile('namespaces.yaml', yaml);
      cache.load(filepath);

      expect(cache.namespaces.size).toBe(2);
      expect(cache.getNamespaces()).toEqual(expect.arrayContaining(['Global', 'String']));
      
      const globalMethods = cache.getNamespaceMethods('Global');
      expect(globalMethods).toHaveLength(1);
      expect(globalMethods[0].name).toBe('printLine');

      const stringMethods = cache.getNamespaceMethods('String');
      expect(stringMethods).toHaveLength(2);
      expect(stringMethods.map(m => m.name)).toEqual(expect.arrayContaining(['getLength', 'toUpper']));
    });

    it('should handle optional parameters', () => {
      const yaml = `
methods:
  - name: log
    namespace: Global
    description: Log message
    returnType: Void
    parameters:
      - name: message
        type: String
        description: Message
        optional: false
      - name: level
        type: String
        description: Log level
        optional: true
`;
      const filepath = createYamlFile('optional-params.yaml', yaml);
      cache.load(filepath);

      const method = cache.getMethod('log');
      expect(method!.parameters).toHaveLength(2);
      expect(method!.parameters[0].optional).toBe(false);
      expect(method!.parameters[1].optional).toBe(true);
    });

    it('should handle methods with no parameters', () => {
      const yaml = `
methods:
  - name: getCurrentTime
    namespace: Global
    description: Get current time
    returnType: DateTime
    parameters: []
`;
      const filepath = createYamlFile('no-params.yaml', yaml);
      cache.load(filepath);

      const method = cache.getMethod('getCurrentTime');
      expect(method!.parameters).toHaveLength(0);
    });
  });

  describe('Graceful Degradation (FR-016)', () => {
    it('should handle missing file gracefully', () => {
      const result = cache.load('/nonexistent/file.yaml');

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.loadError!.message).toContain('ENOENT');
      expect(cache.methods.size).toBe(0);
      expect(cache.namespaces.size).toBe(0);
    });

    it('should handle empty path gracefully', () => {
      const result = cache.load('');

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.loadError!.message).toContain('cannot be empty');
      expect(cache.methods.size).toBe(0);
    });

    it('should handle malformed YAML gracefully', () => {
      const yaml = `
methods:
  - name: test
    invalid yaml here:::
      - broken
`;
      const filepath = createYamlFile('malformed.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.methods.size).toBe(0);
      expect(cache.namespaces.size).toBe(0);
    });

    it('should handle invalid YAML structure (not an object)', () => {
      const yaml = `
- just
- an
- array
`;
      const filepath = createYamlFile('invalid-root.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
      // Arrays are parsed as objects in JS, but will fail when looking for 'methods' property
      expect(cache.loadError!.message).toContain('missing or invalid "methods"');
    });

    it('should handle missing methods array', () => {
      const yaml = `
settings:
  version: 1.0
`;
      const filepath = createYamlFile('no-methods.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.loadError!.message).toContain('missing or invalid "methods"');
    });

    it('should handle invalid method structure', () => {
      const yaml = `
methods:
  - invalid: true
`;
      const filepath = createYamlFile('invalid-method.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.loadError!.message).toContain('missing or invalid "name"');
    });

    it('should handle missing required method fields', () => {
      const yaml = `
methods:
  - name: test
    # Missing namespace, description, returnType
`;
      const filepath = createYamlFile('missing-fields.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
    });

    it('should handle invalid parameters structure', () => {
      const yaml = `
methods:
  - name: test
    namespace: Global
    description: Test
    returnType: Void
    parameters: "not an array"
`;
      const filepath = createYamlFile('invalid-params.yaml', yaml);
      const result = cache.load(filepath);

      expect(result).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.loadError!.message).toContain('parameters" must be an array');
    });

    it('should gracefully skip invalid parameter structure', () => {
      const yaml = `
methods:
  - name: test
    namespace: Global
    description: Test
    returnType: Void
    parameters:
      - invalid: true
`;
      const filepath = createYamlFile('invalid-param.yaml', yaml);
      const result = cache.load(filepath);

      // Should succeed and load the method, just without the invalid parameter
      expect(result).toBe(true);
      expect(cache.methods.size).toBe(1);
      const method = cache.getMethod('test');
      expect(method).toBeDefined();
      expect(method!.parameters).toHaveLength(0); // Invalid parameter skipped
    });

    it('should clear previous data on failed load', () => {
      // First load valid data
      const validYaml = `
methods:
  - name: test
    namespace: Global
    description: Test
    returnType: Void
    parameters: []
`;
      const validFile = createYamlFile('valid.yaml', validYaml);
      cache.load(validFile);
      expect(cache.methods.size).toBe(1);

      // Then load invalid data
      const result = cache.load('/nonexistent.yaml');
      
      expect(result).toBe(false);
      expect(cache.methods.size).toBe(0);
      expect(cache.namespaces.size).toBe(0);
    });
  });

  describe('Cache Management', () => {
    it('should clear all data', () => {
      const yaml = `
methods:
  - name: test
    namespace: Global
    description: Test
    returnType: Void
    parameters: []
`;
      const filepath = createYamlFile('test.yaml', yaml);
      cache.load(filepath);
      
      expect(cache.methods.size).toBe(1);
      expect(cache.yamlPath).toBe(filepath);

      cache.clear();

      expect(cache.methods.size).toBe(0);
      expect(cache.namespaces.size).toBe(0);
      expect(cache.loadError).toBeNull();
      expect(cache.lastLoadTime).toBe(0);
      expect(cache.yamlPath).toBeNull();
    });

    it('should update lastLoadTime on successful load', () => {
      const yaml = `
methods:
  - name: test
    namespace: Global
    description: Test
    returnType: Void
    parameters: []
`;
      const filepath = createYamlFile('test.yaml', yaml);
      
      const before = Date.now();
      cache.load(filepath);
      const after = Date.now();

      expect(cache.lastLoadTime).toBeGreaterThanOrEqual(before);
      expect(cache.lastLoadTime).toBeLessThanOrEqual(after);
    });

    it('should not update lastLoadTime on failed load', () => {
      cache.load('/nonexistent.yaml');
      expect(cache.lastLoadTime).toBe(0);
    });

    it('should return empty array for unknown namespace', () => {
      const methods = cache.getNamespaceMethods('UnknownNamespace');
      expect(methods).toHaveLength(0);
    });

    it('should return undefined for unknown method', () => {
      const method = cache.getMethod('unknownMethod');
      expect(method).toBeUndefined();
    });
  });

  describe('Reload Behavior', () => {
    it('should replace data on reload', () => {
      // Load first file
      const yaml1 = `
methods:
  - name: method1
    namespace: NS1
    description: Test 1
    returnType: Void
    parameters: []
`;
      const file1 = createYamlFile('file1.yaml', yaml1);
      cache.load(file1);
      expect(cache.methods.size).toBe(1);
      expect(cache.getMethod('method1')).toBeDefined();

      // Load second file
      const yaml2 = `
methods:
  - name: method2
    namespace: NS2
    description: Test 2
    returnType: Integer
    parameters: []
`;
      const file2 = createYamlFile('file2.yaml', yaml2);
      cache.load(file2);
      
      // Old data should be gone
      expect(cache.methods.size).toBe(1);
      expect(cache.getMethod('method1')).toBeUndefined();
      expect(cache.getMethod('method2')).toBeDefined();
      expect(cache.yamlPath).toBe(file2);
    });
  });
});
