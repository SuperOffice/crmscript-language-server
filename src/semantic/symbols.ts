import { Range } from 'vscode-languageserver/node';

export interface SymbolInfo {
  name: string;
  type?: string;
  kind: 'variable' | 'function' | 'struct' | 'parameter' | 'structMember';
  scopeId: number;
  // Location information
  range?: Range; // Source range of the declaration
  selectionRange?: Range; // Range of just the identifier
  // Reference tracking for go-to-definition and find-all-references
  references: Range[]; // All reference locations
  // Additional information
  detail?: string; // Function signature, struct member list, etc.
  documentation?: string; // Doc comment or API YAML description
  // Byte offsets in source for declaration (used by completion visibility)
  declarationStart?: number;
  declarationEnd?: number;
  // For struct members, track which struct they belong to
  parentStruct?: string;
}

export class Scope {
  readonly id: number;
  parent?: Scope;
  symbols: Map<string, SymbolInfo> = new Map();
  // Optional byte offsets for this scope (start and end in source)
  startOffset?: number;
  endOffset?: number;
  // Indicate if the end offset was inferred (e.g. missing '}' so we set EOF)
  endOffsetInferred?: boolean;
  constructor(id: number, parent?: Scope) {
    this.id = id;
    this.parent = parent;
  }
  define(sym: SymbolInfo): boolean {
    if (this.symbols.has(sym.name)) return false;
    this.symbols.set(sym.name, sym);
    return true;
  }
  resolve(name: string): SymbolInfo | undefined {
    if (this.symbols.has(name)) return this.symbols.get(name);
    return this.parent?.resolve(name);
  }
}

export class SymbolTable {
  private current: Scope;
  private nextId = 0;
  private scopes: Map<number, Scope> = new Map();
  constructor() {
    this.current = new Scope(this.nextId++);
    this.scopes.set(this.current.id, this.current);
  }
  /**
   * Set range (byte offsets) for a specific scope.
   */
  setScopeRange(id: number, start: number, end: number): void {
    const s = this.scopes.get(id);
    if (s) {
      s.startOffset = start;
      s.endOffset = end;
    }
  }

  getScopeEndInferred(id: number): boolean {
    const s = this.scopes.get(id);
    return !!s?.endOffsetInferred;
  }

  /**
   * Find the innermost scope that contains the given offset.
   * Returns undefined if none matched (defaults to global scope elsewhere).
   */
  findScopeByOffset(offset: number): number | undefined {
    // Prefer scopes that fully contain the offset (start and end set)
    let best: Scope | undefined;
    let bestDepth = -1;

    for (const scope of this.scopes.values()) {
      if (scope.startOffset === undefined || scope.endOffset === undefined) continue;
      if (scope.startOffset <= offset && offset <= scope.endOffset) {
        // compute depth
        let depth = 0;
        let p: Scope | undefined = scope.parent;
        while (p) { depth++; p = p.parent; }
        if (depth > bestDepth) {
          best = scope;
          bestDepth = depth;
        }
      }
    }

    if (best) return best.id;

    // If no scope fully contains the offset, fall back to the innermost scope
    // whose startOffset is <= offset and whose end offset is missing or
    // inferred. This prevents selecting closed inner scopes (like loop
    // bodies) when the cursor is outside them.
    best = undefined;
    bestDepth = -1;
    for (const scope of this.scopes.values()) {
      if (scope.startOffset === undefined) continue;
      if (scope.startOffset <= offset && (scope.endOffset === undefined || scope.endOffsetInferred)) {
        let depth = 0;
        let p: Scope | undefined = scope.parent;
        while (p) { depth++; p = p.parent; }
        if (depth > bestDepth) {
          best = scope;
          bestDepth = depth;
        }
      }
    }

    return best?.id;
  }
  pushScope(): number {
    const s = new Scope(this.nextId++, this.current);
    this.scopes.set(s.id, s);
    this.current = s;
    return s.id;
  }
  popScope(): void {
    if (this.current.parent) this.current = this.current.parent;
  }
  define(name: string, kind: SymbolInfo['kind'], type?: string): { ok: boolean; info: SymbolInfo } {
    const info: SymbolInfo = {
      name,
      kind,
      type,
      scopeId: this.current.id,
      references: [], // Initialize empty references array
    };
    return { ok: this.current.define(info), info };
  }
  resolve(name: string): SymbolInfo | undefined {
    return this.current.resolve(name);
  }
  // Helpers for external scope control and inspection
  getCurrentScopeId(): number {
    return this.current.id;
  }
  getScopeById(id: number): Scope | undefined {
    return this.scopes.get(id);
  }
  setCurrentScopeById(id: number): void {
    const s = this.scopes.get(id);
    if (s) this.current = s;
  }
}
