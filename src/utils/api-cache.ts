/**
 * ApiReferenceCache - Manages parsed API YAML data
 * Per data-model.md Section 5.2 and FR-016
 */

import * as fs from 'fs';
import * as yaml from 'js-yaml';
import { logger } from './logger.js';

/**
 * API method definition from YAML
 */
export interface ApiMethod {
  name: string;
  namespace: string;
  description: string;
  parameters: ApiParameter[];
  returnType: string;
}

/**
 * API method parameter
 */
export interface ApiParameter {
  name: string;
  type: string;
  description: string;
  optional?: boolean;
}

/**
 * Manages parsed API reference data from YAML
 * Implements graceful degradation per FR-016
 */
export class ApiReferenceCache {
  /**
   * All API methods keyed by name
   */
  private readonly _methods: Map<string, ApiMethod> = new Map();

  /**
   * Methods grouped by namespace
   */
  private readonly _namespaces: Map<string, ApiMethod[]> = new Map();

  /**
   * Last load error (if YAML parse failed)
   */
  private _loadError: Error | null = null;

  /**
   * Timestamp of last successful load
   */
  private _lastLoadTime: number = 0;

  /**
   * Current YAML file path (from config)
   */
  private _yamlPath: string | null = null;

  /**
   * Get all API methods
   */
  public get methods(): ReadonlyMap<string, ApiMethod> {
    return this._methods;
  }

  /**
   * Get methods grouped by namespace
   */
  public get namespaces(): ReadonlyMap<string, ApiMethod[]> {
    return this._namespaces;
  }

  /**
   * Get last load error (null if successful)
   */
  public get loadError(): Error | null {
    return this._loadError;
  }

  /**
   * Get last load time (0 if never loaded)
   */
  public get lastLoadTime(): number {
    return this._lastLoadTime;
  }

  /**
   * Get current YAML path
   */
  public get yamlPath(): string | null {
    return this._yamlPath;
  }

  /**
   * Load API definitions from YAML file
   * Implements graceful degradation per FR-016
   * @param yamlPath Path to YAML file
   * @returns true if loaded successfully, false otherwise
   */
  public load(yamlPath: string): boolean {
    this._yamlPath = yamlPath;
    
    // Clear existing data
    this._methods.clear();
    this._namespaces.clear();
    this._loadError = null;

    try {
      // Validate path is not empty
      if (!yamlPath || yamlPath.trim() === '') {
        throw new Error('YAML path cannot be empty');
      }

      // Read file
      const content = fs.readFileSync(yamlPath, 'utf8');
      
      // Parse YAML
      const data = yaml.load(content) as unknown;
      
      // Validate structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid YAML: root must be an object');
      }

      const yamlData = data as { methods?: unknown };
      
      if (!yamlData.methods || !Array.isArray(yamlData.methods)) {
        throw new Error('Invalid YAML: missing or invalid "methods" array');
      }

      // Parse methods
      for (const methodData of yamlData.methods) {
        const method = this.parseMethod(methodData);
        
        // Add to methods map
        this._methods.set(method.name, method);
        
        // Add to namespace map
        if (!this._namespaces.has(method.namespace)) {
          this._namespaces.set(method.namespace, []);
        }
        this._namespaces.get(method.namespace)!.push(method);
      }

      // Success
      this._lastLoadTime = Date.now();
      return true;

    } catch (error) {
      // Graceful degradation: log error but continue with empty cache
      this._loadError = error instanceof Error ? error : new Error(String(error));
      this._methods.clear();
      this._namespaces.clear();
      return false;
    }
  }

  /**
   * Parse a method from YAML data
   */
  private parseMethod(data: unknown): ApiMethod {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid method: must be an object');
    }

    const methodData = data as Record<string, unknown>;

    // Validate required fields
    if (typeof methodData.name !== 'string' || !methodData.name) {
      throw new Error('Invalid method: missing or invalid "name"');
    }
    if (typeof methodData.namespace !== 'string' || !methodData.namespace) {
      throw new Error('Invalid method: missing or invalid "namespace"');
    }
    if (typeof methodData.description !== 'string') {
      throw new Error('Invalid method: missing or invalid "description"');
    }
    if (typeof methodData.returnType !== 'string') {
      throw new Error('Invalid method: missing or invalid "returnType"');
    }

    // Parse parameters (optional)
    const parameters: ApiParameter[] = [];
    if (methodData.parameters) {
      if (!Array.isArray(methodData.parameters)) {
        throw new Error('Invalid method: "parameters" must be an array');
      }
      for (const paramData of methodData.parameters) {
        try {
          parameters.push(this.parseParameter(paramData));
        } catch (err) {
          // Skip invalid parameters but continue processing the method
          const errorMessage = err instanceof Error ? err.message : String(err);
          logger.debug(`Skipping invalid parameter in method ${methodData.name}: ${errorMessage}`);
        }
      }
    }

    return {
      name: methodData.name,
      namespace: methodData.namespace,
      description: methodData.description,
      returnType: methodData.returnType,
      parameters,
    };
  }

  /**
   * Parse a parameter from YAML data
   */
  private parseParameter(data: unknown): ApiParameter {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid parameter: must be an object');
    }

    const paramData = data as Record<string, unknown>;

    // Validate required fields
    if (typeof paramData.name !== 'string' || !paramData.name) {
      throw new Error('Invalid parameter: missing or invalid "name"');
    }
    if (typeof paramData.type !== 'string' || !paramData.type) {
      throw new Error('Invalid parameter: missing or invalid "type"');
    }
    if (typeof paramData.description !== 'string') {
      throw new Error('Invalid parameter: missing or invalid "description"');
    }

    return {
      name: paramData.name,
      type: paramData.type,
      description: paramData.description,
      optional: typeof paramData.optional === 'boolean' ? paramData.optional : false,
    };
  }

  /**
   * Clear all cached data
   */
  public clear(): void {
    this._methods.clear();
    this._namespaces.clear();
    this._loadError = null;
    this._lastLoadTime = 0;
    this._yamlPath = null;
  }

  /**
   * Get method by name
   */
  public getMethod(name: string): ApiMethod | undefined {
    return this._methods.get(name);
  }

  /**
   * Get all methods in a namespace
   */
  public getNamespaceMethods(namespace: string): readonly ApiMethod[] {
    return this._namespaces.get(namespace) ?? [];
  }

  /**
   * Get all namespace names
   */
  public getNamespaces(): string[] {
    return Array.from(this._namespaces.keys());
  }

  /**
   * Check if cache has any methods
   */
  public hasAnyMethods(): boolean {
    return this._methods.size > 0;
  }
}
