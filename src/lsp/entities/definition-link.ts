/**
 * DefinitionLink entity - data-model.md Section 4.3
 * 
 * Represents a go-to-definition target.
 * Returned by textDocument/definition handler.
 */

import { Range } from 'vscode-languageserver';

/**
 * DefinitionLink entity
 */
export interface DefinitionLink {
  /**
   * Target document URI (same document for MVP, cross-file in future)
   */
  targetUri: string;

  /**
   * Full declaration range (entire declaration statement)
   */
  targetRange: Range;

  /**
   * Identifier range (cursor target)
   */
  targetSelectionRange: Range;

  /**
   * Source identifier range (where user triggered)
   * Null if not provided
   */
  originSelectionRange: Range | null;
}

/**
 * Validation rules for DefinitionLink
 */
export function validateDefinitionLink(link: DefinitionLink): string[] {
  const errors: string[] = [];

  // targetUri must be valid URI
  if (!link.targetUri || link.targetUri.trim().length === 0) {
    errors.push('DefinitionLink.targetUri must be non-empty');
  }

  // Validate targetRange
  if (link.targetRange.start.line < 0 || link.targetRange.start.character < 0) {
    errors.push('DefinitionLink.targetRange.start must have non-negative line and character');
  }
  if (link.targetRange.end.line < 0 || link.targetRange.end.character < 0) {
    errors.push('DefinitionLink.targetRange.end must have non-negative line and character');
  }
  if (
    link.targetRange.end.line < link.targetRange.start.line ||
    (link.targetRange.end.line === link.targetRange.start.line &&
      link.targetRange.end.character < link.targetRange.start.character)
  ) {
    errors.push('DefinitionLink.targetRange.end must be after or equal to start');
  }

  // Validate targetSelectionRange
  if (link.targetSelectionRange.start.line < 0 || link.targetSelectionRange.start.character < 0) {
    errors.push('DefinitionLink.targetSelectionRange.start must have non-negative line and character');
  }
  if (link.targetSelectionRange.end.line < 0 || link.targetSelectionRange.end.character < 0) {
    errors.push('DefinitionLink.targetSelectionRange.end must have non-negative line and character');
  }
  if (
    link.targetSelectionRange.end.line < link.targetSelectionRange.start.line ||
    (link.targetSelectionRange.end.line === link.targetSelectionRange.start.line &&
      link.targetSelectionRange.end.character < link.targetSelectionRange.start.character)
  ) {
    errors.push('DefinitionLink.targetSelectionRange.end must be after or equal to start');
  }

  // targetSelectionRange must be within targetRange
  const selWithinRange =
    link.targetSelectionRange.start.line >= link.targetRange.start.line &&
    link.targetSelectionRange.end.line <= link.targetRange.end.line &&
    (link.targetSelectionRange.start.line > link.targetRange.start.line ||
      link.targetSelectionRange.start.character >= link.targetRange.start.character) &&
    (link.targetSelectionRange.end.line < link.targetRange.end.line ||
      link.targetSelectionRange.end.character <= link.targetRange.end.character);

  if (!selWithinRange) {
    errors.push('DefinitionLink.targetSelectionRange must be within targetRange');
  }

  // Validate originSelectionRange if provided
  if (link.originSelectionRange !== null) {
    if (link.originSelectionRange.start.line < 0 || link.originSelectionRange.start.character < 0) {
      errors.push('DefinitionLink.originSelectionRange.start must have non-negative line and character');
    }
    if (link.originSelectionRange.end.line < 0 || link.originSelectionRange.end.character < 0) {
      errors.push('DefinitionLink.originSelectionRange.end must have non-negative line and character');
    }
    if (
      link.originSelectionRange.end.line < link.originSelectionRange.start.line ||
      (link.originSelectionRange.end.line === link.originSelectionRange.start.line &&
        link.originSelectionRange.end.character < link.originSelectionRange.start.character)
    ) {
      errors.push('DefinitionLink.originSelectionRange.end must be after or equal to start');
    }
  }

  return errors;
}

/**
 * Create a DefinitionLink from symbol information
 */
export function createDefinitionLink(
  targetUri: string,
  targetRange: Range,
  targetSelectionRange: Range,
  originSelectionRange: Range | null = null
): DefinitionLink {
  return {
    targetUri,
    targetRange,
    targetSelectionRange,
    originSelectionRange,
  };
}
