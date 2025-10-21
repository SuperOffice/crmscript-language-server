/**
 * HoverInfo entity - data-model.md Section 4.2
 * 
 * Represents hover information for a symbol at a given position.
 * Returned by textDocument/hover handler.
 */

import { Range } from 'vscode-languageserver';

/**
 * MarkupContent represents formatted text content
 */
export interface MarkupContent {
  kind: 'plaintext' | 'markdown';
  value: string;
}

/**
 * HoverInfo entity
 */
export interface HoverInfo {
  /**
   * Hover text (Markdown or plain text)
   */
  contents: MarkupContent | string;

  /**
   * Hover target range (symbol identifier range)
   * If null, the hover applies to the entire token at the cursor position
   */
  range: Range | null;
}

/**
 * Validation rules for HoverInfo
 */
export function validateHoverInfo(info: HoverInfo): string[] {
  const errors: string[] = [];

  // Contents must be non-empty
  if (typeof info.contents === 'string') {
    if (info.contents.trim().length === 0) {
      errors.push('HoverInfo.contents must be non-empty');
    }
  } else {
    if (info.contents.value.trim().length === 0) {
      errors.push('HoverInfo.contents.value must be non-empty');
    }
    if (info.contents.kind !== 'plaintext' && info.contents.kind !== 'markdown') {
      errors.push('HoverInfo.contents.kind must be "plaintext" or "markdown"');
    }
  }

  // Range validation (if provided)
  if (info.range !== null) {
    if (info.range.start.line < 0 || info.range.start.character < 0) {
      errors.push('HoverInfo.range.start must have non-negative line and character');
    }
    if (info.range.end.line < 0 || info.range.end.character < 0) {
      errors.push('HoverInfo.range.end must have non-negative line and character');
    }
    if (
      info.range.end.line < info.range.start.line ||
      (info.range.end.line === info.range.start.line && info.range.end.character < info.range.start.character)
    ) {
      errors.push('HoverInfo.range.end must be after or equal to range.start');
    }
  }

  return errors;
}

/**
 * Create HoverInfo from markdown content
 */
export function createMarkdownHoverInfo(content: string, range: Range | null): HoverInfo {
  return {
    contents: {
      kind: 'markdown',
      value: content,
    },
    range,
  };
}

/**
 * Create HoverInfo from plain text content
 */
export function createPlainTextHoverInfo(content: string, range: Range | null): HoverInfo {
  return {
    contents: {
      kind: 'plaintext',
      value: content,
    },
    range,
  };
}
