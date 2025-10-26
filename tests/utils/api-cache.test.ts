/**
 * ApiReferenceCache Tests (DocFX Format)
 * Verifies DocFX-style API YAML parsing and graceful degradation per FR-016
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ApiReferenceCache } from '../../src/utils/api-cache.js';

describe('ApiReferenceCache (DocFX Format)', () => {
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
      expect(cache.types.size).toBe(0);
      expect(cache.members.size).toBe(0);
      expect(cache.membersByType.size).toBe(0);
      expect(cache.loadError).toBeNull();
      expect(cache.lastLoadTime).toBe(0);
      expect(cache.yamlPath).toBeNull();
    });

    it('should have no data initially', () => {
      expect(cache.hasAnyData()).toBe(false);
    });
  });

  describe('Valid DocFX YAML Loading', () => {
    it('should load simple type with method', () => {
      const yaml = `
items:
  - uid: String
    name: String
    type: Class
    children:
      - String.length()
    summary: String type
  - uid: String.length()
    id: length()
    parent: String
    name: length
    type: Method
    summary: Get string length
    syntax:
      content: Integer {parent}.length()
      return: Integer
`;
      const filepath = createYamlFile('test.yaml', yaml);
      
      const success = cache.load(filepath);
      expect(success).toBe(true);
      expect(cache.loadError).toBeNull();
      
      // Check types
      expect(cache.types.size).toBe(1);
      const stringType = cache.getType('String');
      expect(stringType).toBeDefined();
      expect(stringType!.name).toBe('String');
      expect(stringType!.type).toBe('Class');
      expect(stringType!.children).toEqual(['String.length()']);
      
      // Check members
      expect(cache.members.size).toBe(1);
      const lengthMethod = cache.getMember('String.length()');
      expect(lengthMethod).toBeDefined();
      expect(lengthMethod!.name).toBe('length');
      expect(lengthMethod!.parent).toBe('String');
      expect(lengthMethod!.type).toBe('Method');
      expect(lengthMethod!.syntax?.return).toBe('Integer');
      
      // Check member grouping
      const stringMembers = cache.getTypeMembers('String');
      expect(stringMembers.length).toBe(1);
      expect(stringMembers[0].uid).toBe('String.length()');
    });

    it('should load multiple types and members', () => {
      const yaml = `
items:
  - uid: Array
    name: Array
    type: Class
    children:
      - Array.pushBack()
      - Array.length()
  - uid: String
    name: String
    type: Class
    children:
      - String.append(String)
  - uid: Array.pushBack()
    id: pushBack()
    parent: Array
    name: pushBack
    type: Method
    syntax:
      content: '{parent}.pushBack()'
      return: ''
  - uid: Array.length()
    id: length()
    parent: Array
    name: length
    type: Method
    syntax:
      content: Integer {parent}.length()
      return: Integer
  - uid: String.append(String)
    id: append(String)
    parent: String
    name: append
    type: Method
    syntax:
      content: String {parent}.append(String value)
      return: String
`;
      const filepath = createYamlFile('test.yaml', yaml);
      
      const success = cache.load(filepath);
      expect(success).toBe(true);
      
      expect(cache.types.size).toBe(2);
      expect(cache.members.size).toBe(3);
      
      expect(cache.getType('Array')).toBeDefined();
      expect(cache.getType('String')).toBeDefined();
      
      expect(cache.getTypeMembers('Array').length).toBe(2);
      expect(cache.getTypeMembers('String').length).toBe(1);
      
      expect(cache.hasAnyData()).toBe(true);
    });

    it('should load global methods container', () => {
      const yaml = `
items:
  - uid: methods
    name: methods
    type: GlobalMethods
    children:
      - methods.printLine(String)
    summary: Global CRMScript functions.
  - uid: methods.printLine(String)
    id: printLine(String)
    parent: methods
    name: printLine
    type: Method
    syntax:
      content: 'Void {parent}.printLine(String message)'
      return: Void
`;
      const filepath = createYamlFile('test.yaml', yaml);
      
      const success = cache.load(filepath);
      expect(success).toBe(true);
      
      const methodsType = cache.getType('methods');
      expect(methodsType).toBeDefined();
      expect(methodsType!.type).toBe('GlobalMethods');
      
      const globalMethods = cache.getTypeMembers('methods');
      expect(globalMethods.length).toBe(1);
      expect(globalMethods[0].name).toBe('printLine');
    });
  });

  describe('Parameter Parsing', () => {
    it('should parse parameters from syntax content', () => {
      // No parameters
      expect(cache.parseParametersFromSyntax('Void method()')).toEqual([]);
      
      // Single parameter
      const singleParam = cache.parseParametersFromSyntax('String method(Integer count)');
      expect(singleParam).toEqual([
        { name: 'count', type: 'Integer' }
      ]);
      
      // Multiple parameters
      const multiParams = cache.parseParametersFromSyntax('Bool compare(String a, Integer b, Bool flag)');
      expect(multiParams).toEqual([
        { name: 'a', type: 'String' },
        { name: 'b', type: 'Integer' },
        { name: 'flag', type: 'Bool' }
      ]);
      
      // Complex types
      const complexParams = cache.parseParametersFromSyntax('Void setData(Map<String,Integer> data, Array values)');
      expect(complexParams).toEqual([
        { name: 'data', type: 'Map<String,Integer>' },
        { name: 'values', type: 'Array' }
      ]);
    });

    it('should handle malformed syntax gracefully', () => {
      expect(cache.parseParametersFromSyntax('')).toEqual([]);
      expect(cache.parseParametersFromSyntax('no parentheses')).toEqual([]);
      expect(cache.parseParametersFromSyntax('method()')).toEqual([]);
    });
  });

  describe('Error Handling', () => {
    it('should handle file not found', () => {
      const success = cache.load('/non/existent/file.yaml');
      expect(success).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.types.size).toBe(0);
      expect(cache.members.size).toBe(0);
    });

    it('should handle empty path', () => {
      const success = cache.load('');
      expect(success).toBe(false);
      expect(cache.loadError).toBeDefined();
      expect(cache.loadError!.message).toContain('cannot be empty');
    });

    it('should handle invalid YAML', () => {
      const filepath = createYamlFile('invalid.yaml', 'invalid: yaml: content:');
      const success = cache.load(filepath);
      expect(success).toBe(false);
      expect(cache.loadError).toBeDefined();
    });

    it('should handle missing items array', () => {
      const filepath = createYamlFile('no-items.yaml', 'someOtherField: value');
      const success = cache.load(filepath);
      expect(success).toBe(false);
      expect(cache.loadError!.message).toContain('missing or invalid "items" array');
    });

    it('should skip invalid items gracefully', () => {
      const yaml = `
items:
  - uid: ValidType
    name: ValidType
    type: Class
    children: []
  - invalidItem: withoutRequiredFields
  - uid: AnotherValidType
    name: AnotherValidType
    type: Class
    children: []
`;
      const filepath = createYamlFile('mixed.yaml', yaml);
      
      const success = cache.load(filepath);
      expect(success).toBe(true); // Should succeed overall
      expect(cache.types.size).toBe(2); // Only valid items loaded
      expect(cache.getType('ValidType')).toBeDefined();
      expect(cache.getType('AnotherValidType')).toBeDefined();
    });
  });

  describe('Cache Management', () => {
    it('should clear all data', () => {
      const yaml = `
items:
  - uid: TestType
    name: TestType
    type: Class
    children: []
`;
      const filepath = createYamlFile('test.yaml', yaml);
      cache.load(filepath);
      
      expect(cache.hasAnyData()).toBe(true);
      
      cache.clear();
      
      expect(cache.types.size).toBe(0);
      expect(cache.members.size).toBe(0);
      expect(cache.membersByType.size).toBe(0);
      expect(cache.loadError).toBeNull();
      expect(cache.lastLoadTime).toBe(0);
      expect(cache.yamlPath).toBeNull();
      expect(cache.hasAnyData()).toBe(false);
    });

    it('should track load time and path', () => {
      const yaml = 'items: []';
      const filepath = createYamlFile('test.yaml', yaml);
      
      const beforeLoad = Date.now();
      cache.load(filepath);
      const afterLoad = Date.now();
      
      expect(cache.lastLoadTime).toBeGreaterThanOrEqual(beforeLoad);
      expect(cache.lastLoadTime).toBeLessThanOrEqual(afterLoad);
      expect(cache.yamlPath).toBe(filepath);
    });
  });

  describe('Query Methods', () => {
    beforeEach(() => {
      const yaml = `
items:
  - uid: Array
    name: Array
    type: Class
    children:
      - Array.pushBack()
      - Array.length()
  - uid: methods
    name: methods
    type: GlobalMethods
    children:
      - methods.printLine(String)
  - uid: Array.pushBack()
    id: pushBack()
    parent: Array
    name: pushBack
    type: Method
  - uid: Array.length()
    id: length()
    parent: Array
    name: length
    type: Method
  - uid: methods.printLine(String)
    id: printLine(String)
    parent: methods
    name: printLine
    type: Method
`;
      const filepath = createYamlFile('test.yaml', yaml);
      cache.load(filepath);
    });

    it('should get type by UID', () => {
      const arrayType = cache.getType('Array');
      expect(arrayType).toBeDefined();
      expect(arrayType!.name).toBe('Array');
      expect(arrayType!.type).toBe('Class');
      
      expect(cache.getType('NonExistent')).toBeUndefined();
    });

    it('should get member by UID', () => {
      const pushBack = cache.getMember('Array.pushBack()');
      expect(pushBack).toBeDefined();
      expect(pushBack!.name).toBe('pushBack');
      expect(pushBack!.parent).toBe('Array');
      
      expect(cache.getMember('NonExistent')).toBeUndefined();
    });

    it('should get type members', () => {
      const arrayMembers = cache.getTypeMembers('Array');
      expect(arrayMembers.length).toBe(2);
      expect(arrayMembers.map(m => m.name)).toEqual(expect.arrayContaining(['pushBack', 'length']));
      
      const nonExistentMembers = cache.getTypeMembers('NonExistent');
      expect(nonExistentMembers.length).toBe(0);
    });

    it('should get all type UIDs', () => {
      const typeUids = cache.getTypeUids();
      expect(typeUids).toEqual(expect.arrayContaining(['Array', 'methods']));
      expect(typeUids.length).toBe(2);
    });
  });
});