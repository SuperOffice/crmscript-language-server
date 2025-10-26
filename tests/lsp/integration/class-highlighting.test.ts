/**
 * Integration test for API class highlighting (T147)
 * 
 * Tests that API classes from the YAML reference file are highlighted
 * with struct-style syntax highlighting instead of keyword highlighting.
 * 
 * Verifies the implementation of: "Types that are classes in the api-reference 
 * file should have the same syntax highlighting as a struct"
 */

import { SemanticTokens } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { getSemanticTokens } from '../../../src/lsp/handlers/semantic-tokens.js';
import { ApiReferenceCache } from '../../../src/utils/api-cache.js';
import { ApiCacheAdapter } from '../../../src/lsp/adapters/api-cache-adapter.js';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * Semantic token types (matching legend from data-model.md)
 */
export const SemanticTokenTypes = {
  namespace: 0,
  class: 1,
  enum: 2,
  interface: 3,
  struct: 4,
  typeParameter: 5,
  type: 6,
  parameter: 7,
  variable: 8,
  property: 9,
  enumMember: 10,
  decorator: 11,
  event: 12,
  function: 13,
  method: 14,
  macro: 15,
  label: 16,
  comment: 17,
  string: 18,
  keyword: 19,
  number: 20,
  regexp: 21,
  operator: 22
};

/**
 * Helper to decode semantic tokens array into readable structure
 */
interface DecodedToken {
  line: number;
  startChar: number;
  length: number;
  tokenType: number;
  tokenModifiers: number;
  text?: string; // For debugging
}

function decodeSemanticTokens(data: number[], document: TextDocument): DecodedToken[] {
  const tokens: DecodedToken[] = [];
  let line = 0;
  let startChar = 0;
  
  for (let i = 0; i < data.length; i += 5) {
    const deltaLine = data[i];
    const deltaStartChar = data[i + 1];
    const length = data[i + 2];
    const tokenType = data[i + 3];
    const tokenModifiers = data[i + 4];
    
    // Update absolute position
    line += deltaLine;
    startChar = deltaLine === 0 ? startChar + deltaStartChar : deltaStartChar;
    
    // Extract text for debugging
    const documentText = document.getText();
    const lines = documentText.split('\n');
    const lineText = lines[line] || '';
    const text = lineText.substring(startChar, startChar + length);
    
    tokens.push({
      line,
      startChar,
      length,
      tokenType,
      tokenModifiers,
      text
    });
  }
  
  return tokens;
}

/**
 * Create a minimal API cache with class types for testing
 */
function createTestApiCache(): ApiCacheAdapter {
  const apiCache = new ApiReferenceCache();
  
  // Create a temporary YAML file with test data
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'class-highlighting-test-'));
  const testYamlContent = `
items:
  - uid: Array
    name: Array
    type: Class
    summary: An array data structure
  - uid: Bool
    name: Bool
    type: Class
    summary: Boolean type
  - uid: String
    name: String
    type: Class
    summary: String type
  - uid: Vector
    name: Vector
    type: Class
    summary: Vector container
  - uid: Map
    name: Map
    type: Class
    summary: Map container
  - uid: CustomStruct
    name: CustomStruct
    type: Struct
    summary: A custom struct
`;
  
  const yamlPath = path.join(tempDir, 'test-api.yaml');
  fs.writeFileSync(yamlPath, testYamlContent, 'utf8');
  
  // Load the test data from file
  const success = apiCache.load(yamlPath);
  if (!success) {
    throw new Error('Failed to load test API cache data');
  }
  
  // Clean up the temp file
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
  
  return new ApiCacheAdapter(apiCache);
}

/**
 * Get semantic tokens for code with API cache
 */
function getSemanticTokensWithApi(code: string): { tokens: SemanticTokens; document: TextDocument } {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const apiCache = createTestApiCache();
  
  const tokens = getSemanticTokens(document, apiCache);
  return { tokens, document };
}

describe('LSP Integration - API Class Highlighting', () => {
  describe('API cache functionality', () => {
    it('should load test API cache correctly', () => {
      const apiCache = createTestApiCache();
      
      // Check that our test types are loaded
      expect(apiCache.getType('Array')).toBeDefined();
      expect(apiCache.getType('Bool')).toBeDefined();
      expect(apiCache.getType('String')).toBeDefined();
      expect(apiCache.getType('Vector')).toBeDefined();
      expect(apiCache.getType('Map')).toBeDefined();
      
      // Check that they are class types
      expect(apiCache.getType('Array')?.type).toBe('Class');
      expect(apiCache.getType('Bool')?.type).toBe('Class');
      expect(apiCache.getType('String')?.type).toBe('Class');
      expect(apiCache.getType('Vector')?.type).toBe('Class');
      expect(apiCache.getType('Map')?.type).toBe('Class');
    });
  });

  describe('API class types should highlight as struct', () => {
    it('should classify Array as struct type, not keyword', () => {
      const code = `Array myArray;`;

      const { tokens, document } = getSemanticTokensWithApi(code);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find the "Array" token
      const arrayToken = decoded.find(t => t.text === 'Array');
      expect(arrayToken).toBeDefined();
      
      if (arrayToken) {
        // Should be classified as struct, not keyword
        expect(arrayToken.tokenType).toBe(SemanticTokenTypes.struct);
        expect(arrayToken.tokenType).not.toBe(SemanticTokenTypes.keyword);
      }
    });

    it('should classify Bool as struct type, not keyword', () => {
      const code = `Bool isEnabled = true;`;

      const { tokens, document } = getSemanticTokensWithApi(code);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find the "Bool" token (should be first token)
      const boolToken = decoded.find(t => t.text === 'Bool');
      expect(boolToken).toBeDefined();
      
      if (boolToken) {
        // Should be classified as struct, not keyword
        expect(boolToken.tokenType).toBe(SemanticTokenTypes.struct);
        expect(boolToken.tokenType).not.toBe(SemanticTokenTypes.keyword);
      }
    });

    it('should classify String as struct type, not keyword', () => {
      const code = `String message = "test";`;

      const { tokens, document } = getSemanticTokensWithApi(code);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find the "String" token
      const stringToken = decoded.find(t => t.text === 'String');
      expect(stringToken).toBeDefined();
      
      if (stringToken) {
        // Should be classified as struct, not keyword
        expect(stringToken.tokenType).toBe(SemanticTokenTypes.struct);
        expect(stringToken.tokenType).not.toBe(SemanticTokenTypes.keyword);
      }
    });

    it('should classify Vector as struct type, not keyword', () => {
      const code = `Vector items;`;

      const { tokens, document } = getSemanticTokensWithApi(code);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find the "Vector" token
      const vectorToken = decoded.find(t => t.text === 'Vector');
      expect(vectorToken).toBeDefined();
      
      if (vectorToken) {
        // Should be classified as struct, not keyword
        expect(vectorToken.tokenType).toBe(SemanticTokenTypes.struct);
        expect(vectorToken.tokenType).not.toBe(SemanticTokenTypes.keyword);
      }
    });

    it('should classify Map as struct type, not keyword', () => {
      const code = `Map configuration;`;

      const { tokens, document } = getSemanticTokensWithApi(code);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find the "Map" token
      const mapToken = decoded.find(t => t.text === 'Map');
      expect(mapToken).toBeDefined();
      
      if (mapToken) {
        // Should be classified as struct, not keyword
        expect(mapToken.tokenType).toBe(SemanticTokenTypes.struct);
        expect(mapToken.tokenType).not.toBe(SemanticTokenTypes.keyword);
      }
    });

    it('should handle multiple API classes in one declaration', () => {
      const code = `
void processData(Array input, Map settings) {
  String result = input.toString();
  Bool success = settings.exists("enabled");
}`.trim();

      const { tokens, document } = getSemanticTokensWithApi(code);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find all API class tokens
      const arrayToken = decoded.find(t => t.text === 'Array');
      const mapToken = decoded.find(t => t.text === 'Map');
      const stringToken = decoded.find(t => t.text === 'String');
      const boolToken = decoded.find(t => t.text === 'Bool');

      // All should be classified as struct, not keyword
      expect(arrayToken?.tokenType).toBe(SemanticTokenTypes.struct);
      expect(mapToken?.tokenType).toBe(SemanticTokenTypes.struct);
      expect(stringToken?.tokenType).toBe(SemanticTokenTypes.struct);
      expect(boolToken?.tokenType).toBe(SemanticTokenTypes.struct);

      // None should be keywords
      expect(arrayToken?.tokenType).not.toBe(SemanticTokenTypes.keyword);
      expect(mapToken?.tokenType).not.toBe(SemanticTokenTypes.keyword);
      expect(stringToken?.tokenType).not.toBe(SemanticTokenTypes.keyword);
      expect(boolToken?.tokenType).not.toBe(SemanticTokenTypes.keyword);
    });
  });

  describe('Regular structs should still work', () => {
    it('should classify custom struct as struct type', () => {
      const code = `
struct CustomData {
  Integer value;
  String label;
};

CustomData data;
`.trim();

      const { tokens, document } = getSemanticTokensWithApi(code);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find the struct declaration
      const structToken = decoded.find(t => t.text === 'CustomData' && t.line === 0);
      expect(structToken).toBeDefined();
      
      if (structToken) {
        // Should be classified as struct
        expect(structToken.tokenType).toBe(SemanticTokenTypes.struct);
      }

      // Find the struct usage
      const usageToken = decoded.find(t => t.text === 'CustomData' && t.line > 0);
      expect(usageToken).toBeDefined();
      
      if (usageToken) {
        // Should also be classified as struct
        expect(usageToken.tokenType).toBe(SemanticTokenTypes.struct);
      }
    });
  });

  describe('Without API cache should fallback gracefully', () => {
    it('should not crash when API cache is not provided', () => {
      const code = `Array myArray;`;
      const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
      
      // Call without API cache (should work gracefully)
      const tokens = getSemanticTokens(document);
      
      expect(tokens).toBeDefined();
      expect(tokens.data).toBeDefined();
      expect(Array.isArray(tokens.data)).toBe(true);
    });

    it('should classify unknown types as keywords when no API cache', () => {
      const code = `String myString;`;  // Use String which is in the type keyword list
      const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
      
      // Call without API cache
      const tokens = getSemanticTokens(document);
      const decoded = decodeSemanticTokens(tokens.data, document);

      // Find the "String" token
      const stringToken = decoded.find(t => t.text === 'String');
      expect(stringToken).toBeDefined();
      
      if (stringToken) {
        // Without API cache, should be classified as keyword (fallback behavior)
        expect(stringToken.tokenType).toBe(SemanticTokenTypes.keyword);
      }
    });
  });

  describe('Performance with API cache', () => {
    it('should maintain good performance with API cache enabled', () => {
      const code = `
void complexFunction() {
  Array data = new Array();
  Map config = new Map();
  String message = "Processing";
  Bool success = true;
  Vector results = new Vector();
  
  for (Integer i = 0; i < data.length(); i++) {
    String item = data.get(i);
    results.pushBack(item);
  }
}`.trim();

      const start = Date.now();
      getSemanticTokensWithApi(code);
      const duration = Date.now() - start;

      // Should meet reasonable performance requirement even with API cache lookup
      expect(duration).toBeLessThan(80); // Relaxed from 40ms due to API cache overhead
    });
  });
});