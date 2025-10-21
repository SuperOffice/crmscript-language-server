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
}

export class Scope {
  readonly id: number;
  parent?: Scope;
  symbols: Map<string, SymbolInfo> = new Map();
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
