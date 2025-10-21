import { SymbolTable, SymbolInfo, Scope } from '../../src/semantic/symbols';

describe('SymbolTable (FR-003)', () => {
  let symbolTable: SymbolTable;

  beforeEach(() => {
    symbolTable = new SymbolTable();
  });

  describe('Scope Management', () => {
    it('should start with global scope', () => {
      // Define a symbol to verify scope exists
      const result = symbolTable.define('test', 'variable', 'Integer');
      expect(result.ok).toBe(true);
    });

    it('should push and pop scopes', () => {
      symbolTable.define('global', 'variable', 'Integer');
      
      symbolTable.pushScope();
      const innerResult = symbolTable.define('local', 'variable', 'String');
      expect(innerResult.ok).toBe(true);
      expect(innerResult.info.scopeId).toBeGreaterThan(0);
      
      symbolTable.popScope();
      // Should still resolve global
      expect(symbolTable.resolve('global')).toBeDefined();
    });

    it('should maintain scope hierarchy', () => {
      symbolTable.define('level0', 'variable', 'Integer');
      const id0 = symbolTable.define('x', 'variable', 'Integer').info.scopeId;
      
      symbolTable.pushScope();
      const id1 = symbolTable.define('level1', 'variable', 'Integer').info.scopeId;
      
      symbolTable.pushScope();
      const id2 = symbolTable.define('level2', 'variable', 'Integer').info.scopeId;
      
      expect(id1).toBeGreaterThan(id0);
      expect(id2).toBeGreaterThan(id1);
    });
  });

  describe('Symbol Definition', () => {
    it('should define symbol in current scope', () => {
      const result = symbolTable.define('x', 'variable', 'Integer');
      expect(result.ok).toBe(true);
      expect(result.info.name).toBe('x');
      expect(result.info.kind).toBe('variable');
      expect(result.info.type).toBe('Integer');
      
      const resolved = symbolTable.resolve('x');
      expect(resolved).toBeDefined();
      expect(resolved?.name).toBe('x');
    });

    it('should allow same name in different scopes', () => {
      symbolTable.define('x', 'variable', 'Integer');
      symbolTable.pushScope();
      symbolTable.define('x', 'variable', 'String');
      
      const resolved = symbolTable.resolve('x');
      expect(resolved?.type).toBe('String'); // Inner scope shadows
    });

    it('should define multiple symbols in same scope', () => {
      symbolTable.define('x', 'variable', 'Integer');
      symbolTable.define('y', 'variable', 'String');
      
      expect(symbolTable.resolve('x')).toBeDefined();
      expect(symbolTable.resolve('y')).toBeDefined();
    });

    it('should prevent duplicate definitions in same scope', () => {
      const first = symbolTable.define('x', 'variable', 'Integer');
      expect(first.ok).toBe(true);
      
      const second = symbolTable.define('x', 'variable', 'String');
      expect(second.ok).toBe(false);
    });
  });

  describe('Symbol Resolution', () => {
    it('should resolve symbol from current scope', () => {
      symbolTable.define('local', 'variable', 'Integer');
      const resolved = symbolTable.resolve('local');
      expect(resolved).toBeDefined();
      expect(resolved?.name).toBe('local');
    });

    it('should resolve symbol from parent scope', () => {
      symbolTable.define('global', 'variable', 'String');
      symbolTable.pushScope();
      
      const resolved = symbolTable.resolve('global');
      expect(resolved).toBeDefined();
      expect(resolved?.name).toBe('global');
    });

    it('should return undefined for non-existent symbol', () => {
      const resolved = symbolTable.resolve('nonExistent');
      expect(resolved).toBeUndefined();
    });

    it('should prefer inner scope over outer when shadowing', () => {
      symbolTable.define('x', 'variable', 'Integer');
      symbolTable.pushScope();
      symbolTable.define('x', 'variable', 'Float');
      
      const resolved = symbolTable.resolve('x');
      expect(resolved?.type).toBe('Float');
    });
  });

  describe('Symbol Kinds', () => {
    it('should define function symbol', () => {
      const result = symbolTable.define('add', 'function', 'Integer');
      expect(result.ok).toBe(true);
      
      const resolved = symbolTable.resolve('add');
      expect(resolved).toBeDefined();
      expect(resolved?.kind).toBe('function');
    });

    it('should define struct symbol', () => {
      const result = symbolTable.define('Point', 'struct');
      expect(result.ok).toBe(true);
      
      const resolved = symbolTable.resolve('Point');
      expect(resolved).toBeDefined();
      expect(resolved?.kind).toBe('struct');
    });

    it('should define variable symbol', () => {
      const result = symbolTable.define('count', 'variable', 'Integer');
      expect(result.ok).toBe(true);
      
      const resolved = symbolTable.resolve('count');
      expect(resolved).toBeDefined();
      expect(resolved?.kind).toBe('variable');
    });
  });

  describe('Scope Class', () => {
    it('should create scope with parent', () => {
      const parent = new Scope(0);
      const child = new Scope(1, parent);
      expect(child.parent).toBe(parent);
    });

    it('should define and resolve in scope', () => {
      const scope = new Scope(0);
      const symbol: SymbolInfo = { name: 'test', kind: 'variable', type: 'String', scopeId: 0, references: [] };
      scope.define(symbol);
      expect(scope.resolve('test')).toBeDefined();
    });

    it('should resolve from parent scope', () => {
      const parent = new Scope(0);
      parent.define({ name: 'parent_var', kind: 'variable', type: 'Integer', scopeId: 0, references: [] });
      
      const child = new Scope(1, parent);
      expect(child.resolve('parent_var')).toBeDefined();
    });

    it('should prevent duplicate definitions', () => {
      const scope = new Scope(0);
      const symbol: SymbolInfo = { name: 'dup', kind: 'variable', type: 'Integer', scopeId: 0, references: [] };
      expect(scope.define(symbol)).toBe(true);
      expect(scope.define(symbol)).toBe(false);
    });
  });
});
