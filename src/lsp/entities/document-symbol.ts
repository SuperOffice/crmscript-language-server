/**
 * DocumentSymbol entity - data-model.md Section 4.4
 * 
 * Represents a symbol in the document outline (hierarchical).
 * Returned by textDocument/documentSymbol handler.
 */

import { Range, SymbolKind, SymbolTag } from 'vscode-languageserver';

/**
 * DocumentSymbol entity
 */
export interface DocumentSymbol {
  /**
   * Symbol name (e.g., "myFunction", "MyStruct")
   */
  name: string;

  /**
   * Additional info (e.g., signature, type)
   */
  detail: string | null;

  /**
   * LSP symbol kind (Function=12, Variable=13, Struct=23, etc.)
   */
  kind: SymbolKind;

  /**
   * Full symbol range (entire declaration + body)
   */
  range: Range;

  /**
   * Identifier range (cursor target for outline selection)
   */
  selectionRange: Range;

  /**
   * Nested symbols (e.g., struct members, nested functions)
   */
  children: DocumentSymbol[];

  /**
   * Whether symbol is deprecated (future, tags)
   */
  deprecated: boolean;

  /**
   * Tags (e.g., Deprecated=1)
   */
  tags: SymbolTag[];
}

/**
 * Validation rules for DocumentSymbol
 */
export function validateDocumentSymbol(symbol: DocumentSymbol): string[] {
  const errors: string[] = [];

  // Name must be non-empty
  if (!symbol.name || symbol.name.trim().length === 0) {
    errors.push('DocumentSymbol.name must be non-empty');
  }

  // Kind must be valid SymbolKind (1-26)
  if (symbol.kind < 1 || symbol.kind > 26) {
    errors.push('DocumentSymbol.kind must be between 1 and 26');
  }

  // Validate range
  if (symbol.range.start.line < 0 || symbol.range.start.character < 0) {
    errors.push('DocumentSymbol.range.start must have non-negative line and character');
  }
  if (symbol.range.end.line < 0 || symbol.range.end.character < 0) {
    errors.push('DocumentSymbol.range.end must have non-negative line and character');
  }
  if (
    symbol.range.end.line < symbol.range.start.line ||
    (symbol.range.end.line === symbol.range.start.line && symbol.range.end.character < symbol.range.start.character)
  ) {
    errors.push('DocumentSymbol.range.end must be after or equal to start');
  }

  // Validate selectionRange
  if (symbol.selectionRange.start.line < 0 || symbol.selectionRange.start.character < 0) {
    errors.push('DocumentSymbol.selectionRange.start must have non-negative line and character');
  }
  if (symbol.selectionRange.end.line < 0 || symbol.selectionRange.end.character < 0) {
    errors.push('DocumentSymbol.selectionRange.end must have non-negative line and character');
  }
  if (
    symbol.selectionRange.end.line < symbol.selectionRange.start.line ||
    (symbol.selectionRange.end.line === symbol.selectionRange.start.line &&
      symbol.selectionRange.end.character < symbol.selectionRange.start.character)
  ) {
    errors.push('DocumentSymbol.selectionRange.end must be after or equal to start');
  }

  // selectionRange must be within range
  const selWithinRange =
    symbol.selectionRange.start.line >= symbol.range.start.line &&
    symbol.selectionRange.end.line <= symbol.range.end.line &&
    (symbol.selectionRange.start.line > symbol.range.start.line ||
      symbol.selectionRange.start.character >= symbol.range.start.character) &&
    (symbol.selectionRange.end.line < symbol.range.end.line ||
      symbol.selectionRange.end.character <= symbol.range.end.character);

  if (!selWithinRange) {
    errors.push('DocumentSymbol.selectionRange must be within range');
  }

  // Validate children recursively
  if (symbol.children && symbol.children.length > 0) {
    symbol.children.forEach((child, idx) => {
      const childErrors = validateDocumentSymbol(child);
      childErrors.forEach((err) => {
        errors.push(`DocumentSymbol.children[${idx}]: ${err}`);
      });
    });
  }

  return errors;
}

/**
 * Create a DocumentSymbol with default values
 */
export function createDocumentSymbol(
  name: string,
  kind: SymbolKind,
  range: Range,
  selectionRange: Range,
  detail: string | null = null,
  children: DocumentSymbol[] = []
): DocumentSymbol {
  return {
    name,
    detail,
    kind,
    range,
    selectionRange,
    children,
    deprecated: false,
    tags: [],
  };
}

/**
 * Check if a symbol kind should have children
 * (e.g., structs have members, functions may have nested functions)
 */
export function canHaveChildren(kind: SymbolKind): boolean {
  return (
    kind === SymbolKind.Struct || // 23
    kind === SymbolKind.Class || // 5
    kind === SymbolKind.Module || // 2
    kind === SymbolKind.Namespace || // 3
    kind === SymbolKind.Function || // 12
    kind === SymbolKind.Method // 6
  );
}
