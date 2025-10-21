/**
 * CompletionEntry Entity (T136)
 * 
 * Represents a single completion suggestion for textDocument/completion.
 * Based on data-model.md section 4.1.
 * 
 * This is a wrapper around vscode-languageserver CompletionItem with
 * additional domain-specific logic for CRMScript completions.
 */

import {
  CompletionItem,
  CompletionItemKind,
  InsertTextFormat,
  MarkupContent,
  MarkupKind
} from 'vscode-languageserver';

/**
 * Completion item data for lazy resolution
 */
export interface CompletionItemData {
  /** Symbol ID for user-defined symbols (for lookup in symbol table) */
  symbolId?: string;
  
  /** API method ID for API methods (for lookup in API cache) */
  apiMethodId?: string;
  
  /** Document URI where symbol is defined */
  uri?: string;
  
  /** Additional metadata for resolution */
  metadata?: Record<string, unknown>;
}

/**
 * Priority tiers for completion sorting
 */
export enum CompletionPriority {
  /** Local scope symbols (highest priority) */
  Local = '0_',
  
  /** Global scope symbols (medium priority) */
  Global = '1_',
  
  /** API methods (lowest priority) */
  Api = '2_'
}

/**
 * CompletionEntry factory and utility class
 */
export class CompletionEntry {
  /**
   * Create a completion item for a local variable
   */
  static createLocalVariable(
    name: string,
    type: string | null,
    documentation?: string
  ): CompletionItem {
    return {
      label: name,
      kind: CompletionItemKind.Variable,
      detail: type || undefined,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: CompletionPriority.Local + name,
      filterText: name,
      insertText: name,
      insertTextFormat: InsertTextFormat.PlainText,
      data: {
        symbolId: name,
      } as CompletionItemData
    };
  }

  /**
   * Create a completion item for a global variable
   */
  static createGlobalVariable(
    name: string,
    type: string | null,
    documentation?: string
  ): CompletionItem {
    return {
      label: name,
      kind: CompletionItemKind.Variable,
      detail: type || undefined,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: CompletionPriority.Global + name,
      filterText: name,
      insertText: name,
      insertTextFormat: InsertTextFormat.PlainText,
      data: {
        symbolId: name,
      } as CompletionItemData
    };
  }

  /**
   * Create a completion item for a parameter
   */
  static createParameter(
    name: string,
    type: string | null,
    documentation?: string
  ): CompletionItem {
    return {
      label: name,
      kind: CompletionItemKind.Variable, // Parameters are variables
      detail: type || undefined,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: CompletionPriority.Local + name, // Parameters have local priority
      filterText: name,
      insertText: name,
      insertTextFormat: InsertTextFormat.PlainText,
      data: {
        symbolId: name,
      } as CompletionItemData
    };
  }

  /**
   * Create a completion item for a function
   */
  static createFunction(
    name: string,
    signature: string | null,
    documentation?: string,
    isLocal: boolean = false
  ): CompletionItem {
    // Create snippet with parameter placeholders if signature available
    const insertText = CompletionEntry.createFunctionSnippet(name, signature);
    const insertTextFormat = signature ? InsertTextFormat.Snippet : InsertTextFormat.PlainText;

    return {
      label: name,
      kind: CompletionItemKind.Function,
      detail: signature || undefined,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: (isLocal ? CompletionPriority.Local : CompletionPriority.Global) + name,
      filterText: name,
      insertText,
      insertTextFormat,
      data: {
        symbolId: name,
      } as CompletionItemData
    };
  }

  /**
   * Create a completion item for a struct type
   */
  static createStruct(
    name: string,
    documentation?: string,
    isLocal: boolean = false
  ): CompletionItem {
    return {
      label: name,
      kind: CompletionItemKind.Struct,
      detail: `struct ${name}`,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: (isLocal ? CompletionPriority.Local : CompletionPriority.Global) + name,
      filterText: name,
      insertText: name,
      insertTextFormat: InsertTextFormat.PlainText,
      data: {
        symbolId: name,
      } as CompletionItemData
    };
  }

  /**
   * Create a completion item for a keyword
   */
  static createKeyword(
    keyword: string,
    documentation?: string
  ): CompletionItem {
    return {
      label: keyword,
      kind: CompletionItemKind.Keyword,
      detail: `keyword`,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: CompletionPriority.Local + keyword, // Keywords have high priority
      filterText: keyword,
      insertText: keyword,
      insertTextFormat: InsertTextFormat.PlainText
    };
  }

  /**
   * Create a completion item for an API method
   */
  static createApiMethod(
    name: string,
    signature: string | null,
    documentation?: string,
    namespace?: string
  ): CompletionItem {
    const displayName = namespace ? `${namespace}.${name}` : name;
    const insertText = CompletionEntry.createFunctionSnippet(name, signature);
    const insertTextFormat = signature ? InsertTextFormat.Snippet : InsertTextFormat.PlainText;

    return {
      label: displayName,
      kind: CompletionItemKind.Method,
      detail: signature || undefined,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: CompletionPriority.Api + displayName,
      filterText: name, // Filter by method name only (not namespace)
      insertText,
      insertTextFormat,
      data: {
        apiMethodId: namespace ? `${namespace}.${name}` : name,
      } as CompletionItemData
    };
  }

  /**
   * Create a completion item for a struct member
   */
  static createStructMember(
    name: string,
    type: string | null,
    documentation?: string
  ): CompletionItem {
    return {
      label: name,
      kind: CompletionItemKind.Property,
      detail: type || undefined,
      documentation: documentation ? {
        kind: MarkupKind.Markdown,
        value: documentation
      } : undefined,
      sortText: CompletionPriority.Local + name, // Members have local priority
      filterText: name,
      insertText: name,
      insertTextFormat: InsertTextFormat.PlainText,
      data: {
        symbolId: name,
      } as CompletionItemData
    };
  }

  /**
   * Create function snippet with parameter placeholders
   * 
   * Examples:
   * - myFunc() -> "myFunc()"
   * - myFunc(String x) -> "myFunc(${1:x})"
   * - myFunc(String x, Integer y) -> "myFunc(${1:x}, ${2:y})"
   */
  private static createFunctionSnippet(name: string, signature: string | null): string {
    if (!signature) {
      return `${name}()`;
    }

    // Extract parameters from signature (simplified parser)
    // Example: "void myFunc(String x, Integer y)" -> ["String x", "Integer y"]
    const paramsMatch = signature.match(/\(([^)]*)\)/);
    if (!paramsMatch || !paramsMatch[1].trim()) {
      return `${name}()`;
    }

    const paramsList = paramsMatch[1].split(',').map(p => p.trim());
    const placeholders = paramsList
      .map((param, index) => {
        // Extract parameter name (last word)
        const parts = param.split(/\s+/);
        const paramName = parts[parts.length - 1];
        return `\${${index + 1}:${paramName}}`;
      })
      .join(', ');

    return `${name}(${placeholders})`;
  }

  /**
   * Validate completion item meets LSP requirements
   */
  static validate(item: CompletionItem): boolean {
    // Label must be non-empty
    if (!item.label || item.label.length === 0) {
      return false;
    }

    // Kind must be valid (1-25)
    if (item.kind !== undefined && (item.kind < 1 || item.kind > 25)) {
      return false;
    }

    // InsertTextFormat must match content
    if (item.insertTextFormat === InsertTextFormat.Snippet) {
      // Basic check: snippets should contain ${ or $1-style placeholders
      if (item.insertText && !/\$\{|\$[0-9]/.test(item.insertText)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Set completion item documentation (for lazy resolution)
   */
  static setDocumentation(
    item: CompletionItem,
    documentation: string | MarkupContent
  ): CompletionItem {
    if (typeof documentation === 'string') {
      item.documentation = {
        kind: MarkupKind.Markdown,
        value: documentation
      };
    } else {
      item.documentation = documentation;
    }
    return item;
  }

  /**
   * Get sortText priority prefix from completion item
   */
  static getPriorityTier(item: CompletionItem): string {
    if (!item.sortText) {
      return CompletionPriority.Global; // Default to global
    }

    if (item.sortText.startsWith(CompletionPriority.Local)) {
      return CompletionPriority.Local;
    } else if (item.sortText.startsWith(CompletionPriority.Api)) {
      return CompletionPriority.Api;
    } else {
      return CompletionPriority.Global;
    }
  }
}
