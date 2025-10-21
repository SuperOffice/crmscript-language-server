/**
 * Unit tests for SourceDocument
 * Tests document lifecycle and position mapping per data-model.md Section 1.1
 */

import { SourceDocument } from '../../src/parser/source-document';

describe('SourceDocument', () => {
  const validData = {
    uri: 'file:///test.crmscript',
    version: 1,
    content: 'String x = "hello";\nInteger y = 42;',
    languageId: 'crmscript',
  };

  describe('Constructor Validation', () => {
    it('should create valid document', () => {
      const doc = new SourceDocument(validData);
      expect(doc.uri).toBe(validData.uri);
      expect(doc.version).toBe(validData.version);
      expect(doc.content).toBe(validData.content);
      expect(doc.languageId).toBe(validData.languageId);
    });

    it('should reject empty URI', () => {
      expect(() => new SourceDocument({ ...validData, uri: '' })).toThrow('uri must be non-empty');
    });

    it('should reject invalid URI scheme', () => {
      expect(() => new SourceDocument({ ...validData, uri: 'http://test.com' })).toThrow(
        'uri must be valid URI format'
      );
    });

    it('should accept file:// URI', () => {
      expect(
        () => new SourceDocument({ ...validData, uri: 'file:///path/to/file.crmscript' })
      ).not.toThrow();
    });

    it('should accept untitled:// URI', () => {
      expect(
        () => new SourceDocument({ ...validData, uri: 'untitled://Untitled-1' })
      ).not.toThrow();
    });

    it('should reject negative version', () => {
      expect(() => new SourceDocument({ ...validData, version: -1 })).toThrow(
        'version must be non-negative integer'
      );
    });

    it('should reject non-integer version', () => {
      expect(() => new SourceDocument({ ...validData, version: 1.5 })).toThrow(
        'version must be non-negative integer'
      );
    });

    it('should reject non-string content', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(() => new SourceDocument({ ...validData, content: 123 as any })).toThrow(
        'content must be a string'
      );
    });

    it('should accept empty content', () => {
      expect(() => new SourceDocument({ ...validData, content: '' })).not.toThrow();
    });

    it('should reject non-crmscript languageId', () => {
      expect(() => new SourceDocument({ ...validData, languageId: 'javascript' })).toThrow(
        'languageId must be "crmscript"'
      );
    });

    it('should initialize lastAccessTime', () => {
      const before = Date.now();
      const doc = new SourceDocument(validData);
      const after = Date.now();

      expect(doc.lastAccessTime).toBeGreaterThanOrEqual(before);
      expect(doc.lastAccessTime).toBeLessThanOrEqual(after);
    });

    it('should initialize caches as null', () => {
      const doc = new SourceDocument(validData);
      expect(doc.tokens).toBeNull();
      expect(doc.cst).toBeNull();
      expect(doc.ast).toBeNull();
      expect(doc.symbolTable).toBeNull();
      expect(doc.parseError).toBeNull();
    });

    it('should initialize empty diagnostics', () => {
      const doc = new SourceDocument(validData);
      expect(doc.diagnostics).toEqual([]);
    });
  });

  describe('Line Starts Computation', () => {
    it('should compute line starts for single line', () => {
      const doc = new SourceDocument({ ...validData, content: 'hello world' });
      expect(doc.lineStarts).toEqual([0]);
    });

    it('should compute line starts for multiple lines', () => {
      const doc = new SourceDocument({ ...validData, content: 'line1\nline2\nline3' });
      expect(doc.lineStarts).toEqual([0, 6, 12]);
    });

    it('should handle empty content', () => {
      const doc = new SourceDocument({ ...validData, content: '' });
      expect(doc.lineStarts).toEqual([0]);
    });

    it('should handle content ending with newline', () => {
      const doc = new SourceDocument({ ...validData, content: 'line1\nline2\n' });
      expect(doc.lineStarts).toEqual([0, 6, 12]);
    });

    it('should handle Windows line endings (CRLF)', () => {
      const doc = new SourceDocument({ ...validData, content: 'line1\r\nline2\r\n' });
      // \r\n treated as \r followed by \n, so \n triggers new line
      expect(doc.lineStarts).toEqual([0, 7, 14]);
    });
  });

  describe('Position Mapping', () => {
    let doc: SourceDocument;

    beforeEach(() => {
      // "line1\nline2\nline3"
      // Offsets: 0-5=line1, 6-11=line2, 12-17=line3
      doc = new SourceDocument({ ...validData, content: 'line1\nline2\nline3' });
    });

    describe('getPosition', () => {
      it('should convert offset to 1-indexed line/column', () => {
        expect(doc.getPosition(0)).toEqual({ line: 1, column: 1 }); // 'l' of line1
        expect(doc.getPosition(5)).toEqual({ line: 1, column: 6 }); // '\n' of line1
        expect(doc.getPosition(6)).toEqual({ line: 2, column: 1 }); // 'l' of line2
        expect(doc.getPosition(12)).toEqual({ line: 3, column: 1 }); // 'l' of line3
      });

      it('should handle offset at end of document', () => {
        expect(doc.getPosition(doc.content.length)).toEqual({ line: 3, column: 6 });
      });

      it('should reject negative offset', () => {
        expect(() => doc.getPosition(-1)).toThrow('out of range');
      });

      it('should reject offset beyond content', () => {
        expect(() => doc.getPosition(doc.content.length + 1)).toThrow('out of range');
      });
    });

    describe('getOffset', () => {
      it('should convert 1-indexed line/column to offset', () => {
        expect(doc.getOffset(1, 1)).toBe(0); // 'l' of line1
        expect(doc.getOffset(1, 6)).toBe(5); // '\n' of line1
        expect(doc.getOffset(2, 1)).toBe(6); // 'l' of line2
        expect(doc.getOffset(3, 1)).toBe(12); // 'l' of line3
      });

      it('should reject line < 1', () => {
        expect(() => doc.getOffset(0, 1)).toThrow('out of range');
      });

      it('should reject line > line count', () => {
        expect(() => doc.getOffset(4, 1)).toThrow('out of range');
      });

      it('should reject column beyond line length', () => {
        expect(() => doc.getOffset(1, 100)).toThrow('out of range');
      });
    });

    it('should roundtrip offset -> position -> offset', () => {
      for (let offset = 0; offset <= doc.content.length; offset++) {
        const pos = doc.getPosition(offset);
        const backToOffset = doc.getOffset(pos.line, pos.column);
        expect(backToOffset).toBe(offset);
      }
    });
  });

  describe('Content Update', () => {
    let doc: SourceDocument;

    beforeEach(() => {
      doc = new SourceDocument(validData);
    });

    it('should update content and increment version', () => {
      doc.updateContent('new content', 2);
      expect(doc.content).toBe('new content');
      expect(doc.version).toBe(2);
    });

    it('should reject non-increasing version', () => {
      expect(() => doc.updateContent('new content', 1)).toThrow('monotonically increasing');
      expect(() => doc.updateContent('new content', 0)).toThrow('monotonically increasing');
    });

    it('should recompute line starts', () => {
      doc.updateContent('line1\nline2', 2);
      expect(doc.lineStarts).toEqual([0, 6]);
    });

    it('should invalidate all caches', () => {
      // Set some cache values
      doc.tokens = [];
      doc.cst = { name: 'root', children: {} };
      doc.ast = { nodeType: 'program' };
      doc.symbolTable = { symbols: new Map() };
      doc.diagnostics = [{ severity: 'error', message: 'test', range: { start: { line: 1, column: 1 }, end: { line: 1, column: 1 } } }];
      doc.parseError = { message: 'error', offset: 0, line: 1, column: 1 };

      doc.updateContent('new content', 2);

      expect(doc.tokens).toBeNull();
      expect(doc.cst).toBeNull();
      expect(doc.ast).toBeNull();
      expect(doc.symbolTable).toBeNull();
      expect(doc.diagnostics).toEqual([]);
      expect(doc.parseError).toBeNull();
    });

    it('should update lastAccessTime', async () => {
      const before = doc.lastAccessTime;
      await new Promise(resolve => setTimeout(resolve, 5));
      doc.updateContent('new content', 2);
      expect(doc.lastAccessTime).toBeGreaterThan(before);
    });
  });

  describe('Touch (LRU)', () => {
    it('should update lastAccessTime', async () => {
      const doc = new SourceDocument(validData);
      const before = doc.lastAccessTime;
      await new Promise(resolve => setTimeout(resolve, 5));
      doc.touch();
      expect(doc.lastAccessTime).toBeGreaterThan(before);
    });
  });

  describe('getText', () => {
    let doc: SourceDocument;

    beforeEach(() => {
      doc = new SourceDocument({ ...validData, content: 'hello world' });
    });

    it('should extract text range', () => {
      expect(doc.getText(0, 5)).toBe('hello');
      expect(doc.getText(6, 11)).toBe('world');
      expect(doc.getText(0, 11)).toBe('hello world');
    });

    it('should reject negative start', () => {
      expect(() => doc.getText(-1, 5)).toThrow('Invalid range');
    });

    it('should reject end beyond content', () => {
      expect(() => doc.getText(0, 100)).toThrow('Invalid range');
    });

    it('should reject start > end', () => {
      expect(() => doc.getText(5, 2)).toThrow('Invalid range');
    });

    it('should handle empty range', () => {
      expect(doc.getText(5, 5)).toBe('');
    });
  });

  describe('getLineCount', () => {
    it('should return line count for single line', () => {
      const doc = new SourceDocument({ ...validData, content: 'single line' });
      expect(doc.getLineCount()).toBe(1);
    });

    it('should return line count for multiple lines', () => {
      const doc = new SourceDocument({ ...validData, content: 'line1\nline2\nline3' });
      expect(doc.getLineCount()).toBe(3);
    });

    it('should return 1 for empty content', () => {
      const doc = new SourceDocument({ ...validData, content: '' });
      expect(doc.getLineCount()).toBe(1);
    });
  });

  describe('Document Lifecycle', () => {
    it('should support typical LSP lifecycle', async () => {
      // 1. textDocument/didOpen
      const doc = new SourceDocument({
        uri: 'file:///test.crmscript',
        version: 0,
        content: 'String x = "hello";',
        languageId: 'crmscript',
      });

      expect(doc.version).toBe(0);

      // 2. textDocument/didChange
      await new Promise(resolve => setTimeout(resolve, 5));
      doc.updateContent('String x = "world";', 1);
      expect(doc.version).toBe(1);
      expect(doc.content).toBe('String x = "world";');

      // 3. Access on LSP request (updates lastAccessTime)
      const time1 = doc.lastAccessTime;
      await new Promise(resolve => setTimeout(resolve, 5));
      doc.touch();
      expect(doc.lastAccessTime).toBeGreaterThan(time1);

      // 4. Multiple edits
      doc.updateContent('String y = "test";', 2);
      expect(doc.version).toBe(2);

      // Version must be monotonically increasing
      expect(() => doc.updateContent('invalid', 1)).toThrow();
    });
  });
});
