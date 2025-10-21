/**
 * SemanticToken Entity (T137)
 * 
 * Represents semantic highlighting information (delta-encoded).
 * Based on data-model.md section 4.5.
 * 
 * Provides utilities for encoding/decoding semantic tokens according
 * to LSP specification (delta-compressed integer arrays).
 */

import { SemanticTokens, SemanticTokensLegend } from 'vscode-languageserver';

/**
 * Semantic token types (indices into legend)
 * Based on LSP standard token types plus CRMScript-specific additions
 */
export enum SemanticTokenType {
  Namespace = 0,
  Class = 1,
  Enum = 2,
  Interface = 3,
  Struct = 4,
  TypeParameter = 5,
  Type = 6,
  Parameter = 7,
  Variable = 8,
  Property = 9,
  EnumMember = 10,
  Decorator = 11,
  Event = 12,
  Function = 13,
  Method = 14,
  Macro = 15,
  Label = 16,
  Comment = 17,
  String = 18,
  Keyword = 19,
  Number = 20,
  Regexp = 21,
  Operator = 22
}

/**
 * Semantic token modifiers (bitmask)
 * Based on LSP standard modifiers
 */
export enum SemanticTokenModifier {
  Declaration = 1 << 0,    // bit 0 (1)
  Definition = 1 << 1,     // bit 1 (2)
  Readonly = 1 << 2,       // bit 2 (4)
  Static = 1 << 3,         // bit 3 (8)
  Deprecated = 1 << 4,     // bit 4 (16)
  Abstract = 1 << 5,       // bit 5 (32)
  Async = 1 << 6,          // bit 6 (64)
  Modification = 1 << 7,   // bit 7 (128)
  Documentation = 1 << 8,  // bit 8 (256)
  DefaultLibrary = 1 << 9  // bit 9 (512)
}

/**
 * Token information before encoding
 */
export interface TokenInfo {
  /** Absolute line number (0-indexed) */
  line: number;
  
  /** Absolute start character (0-indexed) */
  startChar: number;
  
  /** Token length in characters */
  length: number;
  
  /** Token type (index into legend) */
  tokenType: SemanticTokenType;
  
  /** Token modifiers (bitmask) */
  tokenModifiers: number;
}

/**
 * SemanticToken encoder/decoder and utility class
 */
export class SemanticTokenEncoder {
  /**
   * Get the semantic tokens legend for server capabilities
   */
  static getLegend(): SemanticTokensLegend {
    return {
      tokenTypes: [
        'namespace', 'class', 'enum', 'interface', 'struct',
        'typeParameter', 'type', 'parameter', 'variable',
        'property', 'enumMember', 'decorator', 'event',
        'function', 'method', 'macro', 'label',
        'comment', 'string', 'keyword', 'number',
        'regexp', 'operator'
      ],
      tokenModifiers: [
        'declaration', 'definition', 'readonly', 'static',
        'deprecated', 'abstract', 'async', 'modification',
        'documentation', 'defaultLibrary'
      ]
    };
  }

  /**
   * Encode tokens as delta-compressed integer array
   * 
   * Format: [deltaLine, deltaStartChar, length, tokenType, tokenModifiers] repeated
   * 
   * Example:
   * - Token 1 at L1:C0, len=8 -> [1, 0, 8, 20, 0]
   * - Token 2 at L1:C9, len=6 -> [0, 9, 6, 13, 1]
   */
  static encode(tokens: TokenInfo[]): SemanticTokens {
    if (tokens.length === 0) {
      return { data: [] };
    }

    // Sort tokens by line then startChar (required for delta encoding)
    const sortedTokens = [...tokens].sort((a, b) => {
      if (a.line !== b.line) {
        return a.line - b.line;
      }
      return a.startChar - b.startChar;
    });

    const data: number[] = [];
    let prevLine = 0;
    let prevStartChar = 0;

    for (const token of sortedTokens) {
      // Validate token
      if (!SemanticTokenEncoder.validateToken(token)) {
        continue; // Skip invalid tokens
      }

      // Calculate deltas
      const deltaLine = token.line - prevLine;
      const deltaStartChar = deltaLine === 0 
        ? token.startChar - prevStartChar 
        : token.startChar;

      // Append encoded token
      data.push(
        deltaLine,
        deltaStartChar,
        token.length,
        token.tokenType,
        token.tokenModifiers
      );

      // Update previous position
      prevLine = token.line;
      prevStartChar = token.startChar;
    }

    return { data };
  }

  /**
   * Decode delta-compressed tokens back to absolute positions
   * (Useful for testing and debugging)
   */
  static decode(semanticTokens: SemanticTokens): TokenInfo[] {
    const { data } = semanticTokens;
    if (data.length === 0) {
      return [];
    }

    const tokens: TokenInfo[] = [];
    let line = 0;
    let startChar = 0;

    for (let i = 0; i < data.length; i += 5) {
      const deltaLine = data[i];
      const deltaStartChar = data[i + 1];
      const length = data[i + 2];
      const tokenType = data[i + 3];
      const tokenModifiers = data[i + 4];

      // Calculate absolute position
      line += deltaLine;
      startChar = deltaLine === 0 ? startChar + deltaStartChar : deltaStartChar;

      tokens.push({
        line,
        startChar,
        length,
        tokenType,
        tokenModifiers
      });
    }

    return tokens;
  }

  /**
   * Validate token information
   */
  static validateToken(token: TokenInfo): boolean {
    // Line and startChar must be non-negative
    if (token.line < 0 || token.startChar < 0) {
      return false;
    }

    // Length must be positive
    if (token.length <= 0) {
      return false;
    }

    // Token type must be valid index (0-22)
    if (token.tokenType < 0 || token.tokenType > 22) {
      return false;
    }

    // Token modifiers must be valid bitmask (0-1023)
    if (token.tokenModifiers < 0 || token.tokenModifiers > 1023) {
      return false;
    }

    return true;
  }

  /**
   * Create token with modifiers set
   */
  static createToken(
    line: number,
    startChar: number,
    length: number,
    tokenType: SemanticTokenType,
    ...modifiers: SemanticTokenModifier[]
  ): TokenInfo {
    let tokenModifiers = 0;
    for (const modifier of modifiers) {
      tokenModifiers |= modifier;
    }

    return {
      line,
      startChar,
      length,
      tokenType,
      tokenModifiers
    };
  }

  /**
   * Check if token has a specific modifier
   */
  static hasModifier(token: TokenInfo, modifier: SemanticTokenModifier): boolean {
    return (token.tokenModifiers & modifier) !== 0;
  }

  /**
   * Add modifier to token
   */
  static addModifier(token: TokenInfo, modifier: SemanticTokenModifier): TokenInfo {
    return {
      ...token,
      tokenModifiers: token.tokenModifiers | modifier
    };
  }

  /**
   * Remove modifier from token
   */
  static removeModifier(token: TokenInfo, modifier: SemanticTokenModifier): TokenInfo {
    return {
      ...token,
      tokenModifiers: token.tokenModifiers & ~modifier
    };
  }

  /**
   * Get all modifiers from token
   */
  static getModifiers(token: TokenInfo): SemanticTokenModifier[] {
    const modifiers: SemanticTokenModifier[] = [];
    
    if (token.tokenModifiers & SemanticTokenModifier.Declaration) {
      modifiers.push(SemanticTokenModifier.Declaration);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Definition) {
      modifiers.push(SemanticTokenModifier.Definition);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Readonly) {
      modifiers.push(SemanticTokenModifier.Readonly);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Static) {
      modifiers.push(SemanticTokenModifier.Static);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Deprecated) {
      modifiers.push(SemanticTokenModifier.Deprecated);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Abstract) {
      modifiers.push(SemanticTokenModifier.Abstract);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Async) {
      modifiers.push(SemanticTokenModifier.Async);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Modification) {
      modifiers.push(SemanticTokenModifier.Modification);
    }
    if (token.tokenModifiers & SemanticTokenModifier.Documentation) {
      modifiers.push(SemanticTokenModifier.Documentation);
    }
    if (token.tokenModifiers & SemanticTokenModifier.DefaultLibrary) {
      modifiers.push(SemanticTokenModifier.DefaultLibrary);
    }

    return modifiers;
  }

  /**
   * Validate encoded semantic tokens data
   */
  static validateEncoded(semanticTokens: SemanticTokens): boolean {
    const { data } = semanticTokens;

    // Data must be divisible by 5
    if (data.length % 5 !== 0) {
      return false;
    }

    let prevLine = 0;
    let prevStartChar = 0;

    for (let i = 0; i < data.length; i += 5) {
      const deltaLine = data[i];
      const deltaStartChar = data[i + 1];
      const length = data[i + 2];
      const tokenType = data[i + 3];
      const tokenModifiers = data[i + 4];

      // Deltas must be non-negative
      if (deltaLine < 0 || deltaStartChar < 0) {
        return false;
      }

      // Length must be positive
      if (length <= 0) {
        return false;
      }

      // Token type must be valid
      if (tokenType < 0 || tokenType > 22) {
        return false;
      }

      // Token modifiers must be valid bitmask
      if (tokenModifiers < 0 || tokenModifiers > 1023) {
        return false;
      }

      // Update position for next iteration (for validation continuity)
      prevLine += deltaLine;
      prevStartChar = deltaLine === 0 ? prevStartChar + deltaStartChar : deltaStartChar;
    }

    return true;
  }
}
