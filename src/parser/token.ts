/**
 * Token entity
 * Implements data-model.md Section 1.2
 * Represents a single lexical token produced by the Chevrotain lexer
 */

import { TokenType as ChevrotainTokenType, IToken } from 'chevrotain';

/**
 * Token represents a lexical token in the source document
 * Based on Chevrotain IToken but with additional validation
 */
export class Token {
  public readonly tokenType: ChevrotainTokenType;
  public readonly image: string;
  public readonly startOffset: number;
  public readonly endOffset: number;
  public readonly startLine: number;
  public readonly startColumn: number;
  public readonly endLine: number;
  public readonly endColumn: number;

  constructor(chevrotainToken: IToken) {
    // Validate required Chevrotain token fields
    if (!chevrotainToken.tokenType) {
      throw new Error('Token must have a tokenType');
    }
    if (chevrotainToken.image === undefined) {
      throw new Error('Token must have an image');
    }
    if (chevrotainToken.startOffset === undefined || chevrotainToken.startOffset < 0) {
      throw new Error('Token startOffset must be non-negative');
    }

    // Chevrotain provides startOffset and optional endOffset
    // If endOffset not provided, compute from startOffset + image length
    const endOffset =
      chevrotainToken.endOffset !== undefined
        ? chevrotainToken.endOffset + 1 // Chevrotain uses inclusive end, we use exclusive
        : chevrotainToken.startOffset + chevrotainToken.image.length;

    // Validate offset range
    if (chevrotainToken.startOffset >= endOffset) {
      throw new Error(
        `Token startOffset (${chevrotainToken.startOffset}) must be < endOffset (${endOffset})`
      );
    }

    // Validate line/column (Chevrotain uses 1-indexed, we store as-is)
    if (!chevrotainToken.startLine || chevrotainToken.startLine < 1) {
      throw new Error('Token startLine must be >= 1');
    }
    if (!chevrotainToken.startColumn || chevrotainToken.startColumn < 1) {
      throw new Error('Token startColumn must be >= 1');
    }

    // endLine/endColumn default to startLine/startColumn if not provided
    const endLine = chevrotainToken.endLine ?? chevrotainToken.startLine;
    const endColumn = chevrotainToken.endColumn ?? chevrotainToken.startColumn;

    // Validate end position
    if (endLine < chevrotainToken.startLine) {
      throw new Error('Token endLine must be >= startLine');
    }
    if (endLine === chevrotainToken.startLine && endColumn < chevrotainToken.startColumn) {
      throw new Error('Token endColumn must be >= startColumn on same line');
    }

    this.tokenType = chevrotainToken.tokenType;
    this.image = chevrotainToken.image;
    this.startOffset = chevrotainToken.startOffset;
    this.endOffset = endOffset;
    this.startLine = chevrotainToken.startLine;
    this.startColumn = chevrotainToken.startColumn;
    this.endLine = endLine;
    this.endColumn = endColumn;
  }

  /**
   * Get token length in characters
   */
  public get length(): number {
    return this.endOffset - this.startOffset;
  }

  /**
   * Check if token spans multiple lines
   */
  public get isMultiLine(): boolean {
    return this.endLine > this.startLine;
  }

  /**
   * Get token type name (for debugging)
   */
  public get typeName(): string {
    return this.tokenType.name;
  }

  /**
   * Convert to string for debugging
   */
  public toString(): string {
    return `${this.typeName}("${this.image}") at ${this.startLine}:${this.startColumn}`;
  }
}
