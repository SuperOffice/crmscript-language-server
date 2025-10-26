/**
 * API Cache Adapter
 * 
 * Bridges utils.ApiReferenceCache (DocFX-style YAML loader with types & members)
 * and entities.ApiReferenceCache interface (legacy query methods).
 * 
 * This adapter wraps the new type-based cache to provide the old method-based interface
 * for backward compatibility with existing handlers and IntelliSense.
 */

import { ApiReferenceCache as UtilsApiCache, ApiType, ApiMember, ApiParameter as UtilsApiParameter } from '../../utils/api-cache.js';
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
      description: '', // No description in new format
    };
  }

  /**
   * Convert utils.ApiMember to entities.ApiMethod
   */
  private convertMember(member: ApiMember): EntityApiMethod {
    // Parse parameters from syntax if available
    const parameters = this.utilsCache.parseParametersFromSyntax(member.syntax?.content)
      .map(p => this.convertParameter(p));

    return {
      name: member.name,
      namespace: member.parent || null,
      parameters,
      returnType: member.syntax?.return || null,
      description: member.summary || null,
      example: member.example?.join('\n') || null,
      deprecated: false, // Not tracked in new format
      source: this.utilsCache.yamlPath || 'api-reference.yaml',
    };
  }

  /**
   * Get all API methods (from all types)
   * Overrides EntityApiCache.getAllMethods()
   */
  override getAllMethods(): EntityApiMethod[] {
    const methods: EntityApiMethod[] = [];
    
    // Convert all members that are methods
    for (const member of this.utilsCache.members.values()) {
      if (member.type === 'Method' || member.type === 'Property') {
        methods.push(this.convertMember(member));
      }
    }
    
    return methods;
  }

  /**
   * Get method by name (supports "name" or "Type.name")
   * Overrides EntityApiCache.getMethod()
   */
  override getMethod(name: string): EntityApiMethod | undefined {
    // Try direct lookup by member UID
    const member = this.utilsCache.getMember(name);
    if (member && (member.type === 'Method' || member.type === 'Property')) {
      return this.convertMember(member);
    }

    // If name contains dot, try as Type.method format
    const dotIndex = name.indexOf('.');
    if (dotIndex > 0) {
      const typeName = name.substring(0, dotIndex);
      const methodName = name.substring(dotIndex + 1);
      
      // Search methods in type
      const typeMembers = this.utilsCache.getTypeMembers(typeName);
      const found = typeMembers.find(m => 
        m.name === methodName && (m.type === 'Method' || m.type === 'Property')
      );
      if (found) {
        return this.convertMember(found);
      }
    }

    // Try searching all members by name only
    for (const member of this.utilsCache.members.values()) {
      if (member.name === name && (member.type === 'Method' || member.type === 'Property')) {
        return this.convertMember(member);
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
      // Global methods from "methods" container
      const globalMembers = this.utilsCache.getTypeMembers('methods');
      return globalMembers
        .filter(m => m.type === 'Method' || m.type === 'Property')
        .map(m => this.convertMember(m));
    }

    // Get methods from specific type
    const typeMembers = this.utilsCache.getTypeMembers(namespace);
    return typeMembers
      .filter(m => m.type === 'Method' || m.type === 'Property')
      .map(m => this.convertMember(m));
  }

  /**
   * Get all namespace names (type names)
   * Overrides EntityApiCache.getNamespaces()
   */
  override getNamespaces(): string[] {
    return this.utilsCache.getTypeUids();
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
    return !this.utilsCache.hasAnyData();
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

  /**
   * NEW: Get type definition by name
   * For IntelliSense support
   */
  getType(uid: string): ApiType | undefined {
    return this.utilsCache.getType(uid);
  }

  /**
   * NEW: Get all members for a type (for IntelliSense dot completion)
   * For IntelliSense support
   */
  getTypeMembers(typeUid: string): readonly ApiMember[] {
    return this.utilsCache.getTypeMembers(typeUid);
  }

  /**
   * NEW: Get member by UID
   * For IntelliSense support
   */
  getMember(uid: string): ApiMember | undefined {
    return this.utilsCache.getMember(uid);
  }
}
