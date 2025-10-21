import { Range } from 'vscode-languageserver/node';
import { SymbolTable, SymbolInfo } from './symbols';

/**
 * Resolve a symbol by name in the current scope chain
 * @param table - Symbol table to search
 * @param name - Symbol name to resolve
 * @returns Symbol info if found, undefined otherwise
 */
export function resolveSymbol(table: SymbolTable, name: string): SymbolInfo | undefined {
  return table.resolve(name);
}

/**
 * Check if a symbol is defined in the current scope chain
 * @param table - Symbol table to search
 * @param name - Symbol name to check
 * @returns True if symbol is defined, false otherwise
 */
export function isDefinedInScope(table: SymbolTable, name: string): boolean {
  return !!table.resolve(name);
}

/**
 * Add a reference location to a symbol's references array
 * This is called when a symbol is referenced (used) in the code
 * @param symbol - Symbol to add reference to
 * @param range - Location of the reference
 */
export function addReference(symbol: SymbolInfo, range: Range): void {
  symbol.references.push(range);
}

/**
 * Resolve a symbol and add a reference location
 * This is a convenience function that combines resolveSymbol and addReference
 * @param table - Symbol table to search
 * @param name - Symbol name to resolve
 * @param range - Location of the reference
 * @returns Symbol info if found, undefined otherwise
 */
export function resolveAndTrackReference(
  table: SymbolTable,
  name: string,
  range: Range
): SymbolInfo | undefined {
  const symbol = resolveSymbol(table, name);
  if (symbol) {
    addReference(symbol, range);
  }
  return symbol;
}

/**
 * Get all references to a symbol
 * @param symbol - Symbol to get references for
 * @returns Array of reference locations
 */
export function getReferences(symbol: SymbolInfo): Range[] {
  return symbol.references;
}

/**
 * Clear all references from a symbol
 * This is useful when rebuilding the symbol table
 * @param symbol - Symbol to clear references from
 */
export function clearReferences(symbol: SymbolInfo): void {
  symbol.references = [];
}
