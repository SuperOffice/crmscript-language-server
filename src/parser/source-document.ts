/**
 * SourceDocument entity
 * Implements data-model.md Section 1.1
 * Represents an opened CRMScript document managed by the language server
 */

import { Token } from './token';
import { CstNode, AstNode, SymbolTable, Diagnostic, ParseError } from './type-stubs';

export interface SourceDocumentData {
  uri: string;
  version: number;
  content: string;
  languageId: string;
}

export class SourceDocument {
  // Required fields from LSP textDocument/didOpen
  public readonly uri: string;
  public version: number;
  public content: string;
  public readonly languageId: string;

  // Position mapping
  public lineStarts: number[];

  // Cached parse artifacts (null until computed)
  public tokens: Token[] | null = null;
  public cst: CstNode | null = null;
  public ast: AstNode | null = null;
  public symbolTable: SymbolTable | null = null;

  // Diagnostics and errors
  public diagnostics: Diagnostic[] = [];
  public parseError: ParseError | null = null;

  // LRU cache tracking
  public lastAccessTime: number;

  constructor(data: SourceDocumentData) {
    // Validate URI
    if (!data.uri || data.uri.trim().length === 0) {
      throw new Error('SourceDocument uri must be non-empty');
    }
    if (!this.isValidUri(data.uri)) {
      throw new Error(`SourceDocument uri must be valid URI format: ${data.uri}`);
    }

    // Validate version
    if (data.version < 0 || !Number.isInteger(data.version)) {
      throw new Error('SourceDocument version must be non-negative integer');
    }

    // Validate content (allow empty but must be string)
    if (typeof data.content !== 'string') {
      throw new Error('SourceDocument content must be a string');
    }

    // Validate languageId
    if (data.languageId !== 'crmscript') {
      throw new Error(`SourceDocument languageId must be "crmscript", got "${data.languageId}"`);
    }

    this.uri = data.uri;
    this.version = data.version;
    this.content = data.content;
    this.languageId = data.languageId;

    // Compute line starts (first line always starts at offset 0)
    this.lineStarts = this.computeLineStarts(data.content);

    // Initialize LRU timestamp
    this.lastAccessTime = Date.now();
  }

  /**
   * Update document content (on textDocument/didChange)
   * Increments version and invalidates caches
   */
  public updateContent(newContent: string, newVersion: number): void {
    if (newVersion <= this.version) {
      throw new Error(
        `SourceDocument version must be monotonically increasing: ${this.version} -> ${newVersion}`
      );
    }

    this.content = newContent;
    this.version = newVersion;
    this.lineStarts = this.computeLineStarts(newContent);

    // Invalidate all caches (incremental updates can be optimized later)
    this.tokens = null;
    this.cst = null;
    this.ast = null;
    this.symbolTable = null;
    this.diagnostics = [];
    this.parseError = null;

    // Update access time
    this.lastAccessTime = Date.now();
  }

  /**
   * Update last access time (for LRU eviction tracking)
   */
  public touch(): void {
    this.lastAccessTime = Date.now();
  }

  /**
   * Get line and column from byte offset (0-indexed offset -> 1-indexed line/column)
   */
  public getPosition(offset: number): { line: number; column: number } {
    if (offset < 0 || offset > this.content.length) {
      throw new Error(`Offset ${offset} out of range [0, ${this.content.length}]`);
    }

    // Find line number (binary search for efficiency)
    let line = 0;
    for (let i = this.lineStarts.length - 1; i >= 0; i--) {
      if (offset >= this.lineStarts[i]) {
        line = i;
        break;
      }
    }

    const column = offset - this.lineStarts[line];

    // LSP uses 1-indexed lines and columns
    return { line: line + 1, column: column + 1 };
  }

  /**
   * Get byte offset from line and column (1-indexed line/column -> 0-indexed offset)
   */
  public getOffset(line: number, column: number): number {
    // LSP uses 1-indexed, convert to 0-indexed
    const lineIndex = line - 1;
    const columnIndex = column - 1;

    if (lineIndex < 0 || lineIndex >= this.lineStarts.length) {
      throw new Error(`Line ${line} out of range [1, ${this.lineStarts.length}]`);
    }

    const lineStart = this.lineStarts[lineIndex];
    const offset = lineStart + columnIndex;

    // Validate column is within line bounds
    const lineEnd =
      lineIndex < this.lineStarts.length - 1
        ? this.lineStarts[lineIndex + 1]
        : this.content.length;

    if (offset > lineEnd) {
      throw new Error(
        `Column ${column} out of range for line ${line} (max ${lineEnd - lineStart + 1})`
      );
    }

    return offset;
  }

  /**
   * Get text content for a range
   */
  public getText(startOffset: number, endOffset: number): string {
    if (startOffset < 0 || endOffset > this.content.length || startOffset > endOffset) {
      throw new Error(
        `Invalid range [${startOffset}, ${endOffset}] for document length ${this.content.length}`
      );
    }
    return this.content.substring(startOffset, endOffset);
  }

  /**
   * Get line count
   */
  public getLineCount(): number {
    return this.lineStarts.length;
  }

  /**
   * Compute byte offsets of each line start
   * Line 0 always starts at offset 0
   */
  private computeLineStarts(content: string): number[] {
    const starts: number[] = [0]; // First line always starts at 0

    for (let i = 0; i < content.length; i++) {
      if (content[i] === '\n') {
        starts.push(i + 1); // Next line starts after \n
      }
    }

    return starts;
  }

  /**
   * Validate URI format (file:// or untitled://)
   */
  private isValidUri(uri: string): boolean {
    // Accept file:// and untitled:// schemes
    return uri.startsWith('file://') || uri.startsWith('untitled://');
  }
}
