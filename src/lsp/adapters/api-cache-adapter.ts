/**
 * API Cache Adapter
 * 
 * Bridges utils.ApiReferenceCache (YAML loader with .methods Map)
 * and entities.ApiReferenceCache interface (query methods).
 * 
 * This adapter resolves the conflict between two incompatible implementations:
 * - src/utils/api-cache.ts: YAML loader with Map<string, ApiMethod>
 * - src/lsp/entities/api-method.ts: Query interface with getAllMethods()
 * 
 * Handlers expect entities.ApiReferenceCache interface.
 * Server has utils.ApiReferenceCache instance.
 * Adapter wraps utils instance to provide entities interface.
 */

import { ApiReferenceCache as UtilsApiCache, ApiMethod as UtilsApiMethod, ApiParameter as UtilsApiParameter } from '../../utils/api-cache.js';
import { ApiReferenceCache as EntityApiCache, ApiMethod as EntityApiMethod, ApiParameter as EntityApiParameter } from '../entities/api-method.js';

/**
 * Adapter for API reference cache
 * Wraps utils.ApiReferenceCache to provide entities.ApiReferenceCache interface
 */
export class ApiCacheAdapter extends EntityApiCache {
  /**
   * Wrapped utils cache instance
   */
  private readonly utilsCache: UtilsApiCache;

  /**
   * Create adapter wrapping utils cache
   */
  constructor(utilsCache: UtilsApiCache) {
    super(); // Initialize parent class
    this.utilsCache = utilsCache;
  }

  /**
   * Convert utils.ApiParameter to entities.ApiParameter
   */
  private convertParameter(param: UtilsApiParameter): EntityApiParameter {
    return {
      name: param.name,
      type: param.type,
      required: !param.optional, // Convert optional to required
      description: param.description || null,
    };
  }

  /**
   * Convert utils.ApiMethod to entities.ApiMethod
   */
  private convertMethod(method: UtilsApiMethod): EntityApiMethod {
    return {
      name: method.name,
      namespace: method.namespace || null,
      parameters: method.parameters.map(p => this.convertParameter(p)),
      returnType: method.returnType || null,
      description: method.description || null,
      example: null, // Utils cache doesn't store examples
      deprecated: false, // Utils cache doesn't track deprecation
      source: this.utilsCache.yamlPath || 'api-reference.yaml',
    };
  }

  /**
   * Get all API methods
   * Overrides EntityApiCache.getAllMethods()
   */
  override getAllMethods(): EntityApiMethod[] {
    return Array.from(this.utilsCache.methods.values())
      .map(method => this.convertMethod(method));
  }

  /**
   * Get method by name (supports "name" or "namespace.name")
   * Overrides EntityApiCache.getMethod()
   */
  override getMethod(name: string): EntityApiMethod | undefined {
    // Try direct lookup
    const method = this.utilsCache.getMethod(name);
    if (method) {
      return this.convertMethod(method);
    }

    // If name contains dot, try splitting into namespace.name
    const dotIndex = name.indexOf('.');
    if (dotIndex > 0) {
      const namespace = name.substring(0, dotIndex);
      const methodName = name.substring(dotIndex + 1);
      
      // Search methods in namespace
      const namespaceMethods = this.utilsCache.getNamespaceMethods(namespace);
      const found = namespaceMethods.find(m => m.name === methodName);
      if (found) {
        return this.convertMethod(found);
      }
    }

    return undefined;
  }

  /**
   * Get all methods in namespace (or null for global)
   * Overrides EntityApiCache.getMethodsInNamespace()
   */
  override getMethodsInNamespace(namespace: string | null): EntityApiMethod[] {
    if (namespace === null) {
      // Global methods have empty namespace in utils cache
      return this.getAllMethods()
        .filter(method => !method.namespace);
    }

    return this.utilsCache.getNamespaceMethods(namespace)
      .map(method => this.convertMethod(method));
  }

  /**
   * Get all namespace names
   * Overrides EntityApiCache.getNamespaces()
   */
  override getNamespaces(): string[] {
    return this.utilsCache.getNamespaces();
  }

  /**
   * Search methods by partial name
   * Overrides EntityApiCache.searchMethods()
   */
  override searchMethods(query: string): EntityApiMethod[] {
    const lowerQuery = query.toLowerCase();
    
    return this.getAllMethods()
      .filter(method => 
        method.name.toLowerCase().includes(lowerQuery) ||
        (method.namespace && method.namespace.toLowerCase().includes(lowerQuery))
      );
  }

  /**
   * Check if cache has any methods
   * Overrides EntityApiCache.isEmpty()
   */
  override isEmpty(): boolean {
    return !this.utilsCache.hasAnyMethods();
  }

  /**
   * Get load error
   * Overrides EntityApiCache.getError()
   */
  override getError(): Error | null {
    return this.utilsCache.loadError;
  }

  /**
   * Get last load time
   * Overrides EntityApiCache.getLastLoadTime()
   */
  override getLastLoadTime(): number {
    return this.utilsCache.lastLoadTime;
  }

  /**
   * Get YAML path
   * Overrides EntityApiCache.getYamlPath()
   */
  override getYamlPath(): string | null {
    return this.utilsCache.yamlPath;
  }

  /**
   * Clear cache (delegates to utils cache)
   * Overrides EntityApiCache.clear()
   */
  override clear(): void {
    super.clear(); // Clear parent state
    this.utilsCache.clear(); // Clear utils cache
  }

  /**
   * Load is not supported - the utils cache handles loading
   * Overrides EntityApiCache.load()
   */
  override load(_methods: EntityApiMethod[], _yamlPath: string): void {
    throw new Error('ApiCacheAdapter.load() is not supported - use the wrapped utils cache to load YAML data');
  }

  /**
   * setError is not supported - the utils cache handles errors
   * Overrides EntityApiCache.setError()
   */
  override setError(_error: Error): void {
    throw new Error('ApiCacheAdapter.setError() is not supported - errors are managed by the wrapped utils cache');
  }
}
