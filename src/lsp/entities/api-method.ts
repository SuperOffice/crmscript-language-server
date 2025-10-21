/**
 * ApiMethod Entity (T138)
 * 
 * Represents a CRMScript API method from YAML enrichment.
 * Based on data-model.md section 5.1.
 * 
 * Provides structure for API methods loaded from api-reference.yaml
 * and used to enrich completion/hover with API documentation.
 */

/**
 * API method parameter
 */
export interface ApiParameter {
  /** Parameter name (e.g., "subject", "toAddress") */
  name: string;
  
  /** Parameter type (e.g., "String", "Integer", "Bool") */
  type: string;
  
  /** Whether parameter is required */
  required: boolean;
  
  /** Parameter description from YAML */
  description: string | null;
}

/**
 * API method from YAML enrichment
 */
export interface ApiMethod {
  /** Method name (e.g., "sendEmail", "createTicket") */
  name: string;
  
  /** Namespace/class (e.g., "Email", "Ticket") or null for global */
  namespace: string | null;
  
  /** Parameter list */
  parameters: ApiParameter[];
  
  /** Return type (e.g., "Bool", "String", "void") or null */
  returnType: string | null;
  
  /** Method description from YAML summary field */
  description: string | null;
  
  /** Usage example from YAML example field */
  example: string | null;
  
  /** Whether method is deprecated */
  deprecated: boolean;
  
  /** Source identifier (e.g., "api-reference.yaml") */
  source: string;
}

/**
 * API reference cache manages parsed YAML data
 */
export class ApiReferenceCache {
  /** All API methods keyed by name (or namespace.name) */
  private methods: Map<string, ApiMethod>;
  
  /** Methods grouped by namespace */
  private namespaces: Map<string, ApiMethod[]>;
  
  /** Last load error (if YAML parse failed) */
  private loadError: Error | null;
  
  /** Timestamp of last successful load */
  private lastLoadTime: number;
  
  /** Current YAML file path (from config) */
  private yamlPath: string | null;

  constructor() {
    this.methods = new Map();
    this.namespaces = new Map();
    this.loadError = null;
    this.lastLoadTime = 0;
    this.yamlPath = null;
  }

  /**
   * Load API methods from parsed YAML data
   */
  load(methods: ApiMethod[], yamlPath: string): void {
    this.clear();
    this.yamlPath = yamlPath;

    for (const method of methods) {
      if (!ApiReferenceCache.validateMethod(method)) {
        continue; // Skip invalid methods
      }

      // Store by full name (namespace.name or just name)
      const key = method.namespace 
        ? `${method.namespace}.${method.name}`
        : method.name;
      
      this.methods.set(key, method);

      // Group by namespace
      const ns = method.namespace || '_global';
      if (!this.namespaces.has(ns)) {
        this.namespaces.set(ns, []);
      }
      this.namespaces.get(ns)!.push(method);
    }

    this.lastLoadTime = Date.now();
    this.loadError = null;
  }

  /**
   * Set load error (on YAML parse failure)
   */
  setError(error: Error): void {
    this.loadError = error;
    this.clear();
  }

  /**
   * Get method by name (supports "name" or "namespace.name")
   */
  getMethod(name: string): ApiMethod | undefined {
    return this.methods.get(name);
  }

  /**
   * Get all methods in namespace (or null for global)
   */
  getMethodsInNamespace(namespace: string | null): ApiMethod[] {
    const ns = namespace || '_global';
    return this.namespaces.get(ns) || [];
  }

  /**
   * Get all methods
   */
  getAllMethods(): ApiMethod[] {
    return Array.from(this.methods.values());
  }

  /**
   * Get all namespace names
   */
  getNamespaces(): string[] {
    return Array.from(this.namespaces.keys())
      .filter(ns => ns !== '_global');
  }

  /**
   * Check if cache has any methods
   */
  isEmpty(): boolean {
    return this.methods.size === 0;
  }

  /**
   * Get load error
   */
  getError(): Error | null {
    return this.loadError;
  }

  /**
   * Get last load time
   */
  getLastLoadTime(): number {
    return this.lastLoadTime;
  }

  /**
   * Get YAML path
   */
  getYamlPath(): string | null {
    return this.yamlPath;
  }

  /**
   * Clear cache
   */
  clear(): void {
    this.methods.clear();
    this.namespaces.clear();
  }

  /**
   * Search methods by partial name
   */
  searchMethods(query: string): ApiMethod[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.methods.values())
      .filter(method => 
        method.name.toLowerCase().includes(lowerQuery) ||
        (method.namespace && method.namespace.toLowerCase().includes(lowerQuery))
      );
  }

  /**
   * Validate API method structure
   */
  static validateMethod(method: ApiMethod): boolean {
    // Name must be non-empty and valid identifier
    if (!method.name || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(method.name)) {
      return false;
    }

    // Namespace must be null or valid identifier
    if (method.namespace !== null && !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(method.namespace)) {
      return false;
    }

    // Parameters must have unique names
    const paramNames = new Set<string>();
    for (const param of method.parameters) {
      if (!param.name || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(param.name)) {
        return false;
      }
      if (paramNames.has(param.name)) {
        return false; // Duplicate parameter name
      }
      paramNames.add(param.name);
    }

    // Source must be non-empty
    if (!method.source) {
      return false;
    }

    return true;
  }

  /**
   * Format method signature for display
   */
  static formatSignature(method: ApiMethod): string {
    const returnType = method.returnType || 'void';
    const params = method.parameters
      .map(p => `${p.type} ${p.name}`)
      .join(', ');
    
    const fullName = method.namespace 
      ? `${method.namespace}.${method.name}`
      : method.name;

    return `${returnType} ${fullName}(${params})`;
  }

  /**
   * Format method documentation for hover/completion
   */
  static formatDocumentation(method: ApiMethod): string {
    let doc = '';

    // Signature
    doc += `\`\`\`crmscript\n${ApiReferenceCache.formatSignature(method)}\n\`\`\`\n\n`;

    // Description
    if (method.description) {
      doc += `${method.description}\n\n`;
    }

    // Parameters
    if (method.parameters.length > 0) {
      doc += `**Parameters:**\n\n`;
      for (const param of method.parameters) {
        const required = param.required ? ' *(required)*' : ' *(optional)*';
        const description = param.description || 'No description';
        doc += `- \`${param.name}\`: ${param.type}${required} - ${description}\n`;
      }
      doc += '\n';
    }

    // Return type
    if (method.returnType && method.returnType !== 'void') {
      doc += `**Returns:** ${method.returnType}\n\n`;
    }

    // Example
    if (method.example) {
      doc += `**Example:**\n\n\`\`\`crmscript\n${method.example}\n\`\`\`\n\n`;
    }

    // Deprecated warning
    if (method.deprecated) {
      doc += `⚠️ **This method is deprecated.**\n\n`;
    }

    // Source
    doc += `*Source: ${method.source}*`;

    return doc;
  }

  /**
   * Create a simple API method (for testing)
   */
  static create(
    name: string,
    namespace: string | null = null,
    parameters: ApiParameter[] = [],
    returnType: string | null = null,
    description: string | null = null
  ): ApiMethod {
    return {
      name,
      namespace,
      parameters,
      returnType,
      description,
      example: null,
      deprecated: false,
      source: 'test'
    };
  }

  /**
   * Create a simple API parameter (for testing)
   */
  static createParameter(
    name: string,
    type: string,
    required: boolean = true,
    description: string | null = null
  ): ApiParameter {
    return {
      name,
      type,
      required,
      description
    };
  }
}
