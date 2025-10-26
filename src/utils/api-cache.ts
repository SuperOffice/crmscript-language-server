/**
 * ApiReferenceCache - Manages parsed API YAML data
 * Refactored for DocFX-style YAML with type containers and IntelliSense support
 * Per data-model.md Section 5.2 and FR-016
 */

import * as fs from 'fs';
import * as yaml from 'js-yaml';

/**
 * API type definition (Class, Struct, Interface, etc.)
 */
export interface ApiType {
  uid: string;
  name: string;
  type: string; // "Class", "Struct", "Interface", "Enum", etc.
  summary?: string;
  children: string[]; // Array of member UIDs
}

/**
 * API member definition (Method, Property, Field, etc.)
 */
export interface ApiMember {
  uid: string;
  id: string;
  parent: string;
  name: string;
  type: string; // "Method", "Property", "Field", etc.
  summary?: string;
  syntax?: {
    content?: string;
    return?: string;
  };
  example?: string[];
}

/**
 * Parsed parameter information from syntax content
 */
export interface ApiParameter {
  name: string;
  type: string;
  optional?: boolean;
}

/**
 * Manages parsed API reference data from DocFX-style YAML
 * Implements graceful degradation per FR-016
 * Optimized for IntelliSense with type-based member lookup
 */
export class ApiReferenceCache {
  /**
   * All API types keyed by UID (e.g., "Array", "String")
   */
  private readonly _types: Map<string, ApiType> = new Map();

  /**
   * All API members keyed by UID (e.g., "Array.pushBack()")
   */
  private readonly _members: Map<string, ApiMember> = new Map();

  /**
   * Members grouped by parent type for fast IntelliSense lookup
   */
  private readonly _membersByType: Map<string, ApiMember[]> = new Map();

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
   * Get all API types
   */
  public get types(): ReadonlyMap<string, ApiType> {
    return this._types;
  }

  /**
   * Get all API members
   */
  public get members(): ReadonlyMap<string, ApiMember> {
    return this._members;
  }

  /**
   * Get members grouped by parent type
   */
  public get membersByType(): ReadonlyMap<string, ApiMember[]> {
    return this._membersByType;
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
   * Load API definitions from DocFX-style YAML file
   * Implements graceful degradation per FR-016
   * @param yamlPath Path to YAML file
   * @returns true if loaded successfully, false otherwise
   */
  public load(yamlPath: string): boolean {
    this._yamlPath = yamlPath;
    
    // Clear existing data
    this._types.clear();
    this._members.clear();
    this._membersByType.clear();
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

      const yamlData = data as { items?: unknown };
      
      if (!yamlData.items || !Array.isArray(yamlData.items)) {
        throw new Error('Invalid YAML: missing or invalid "items" array');
      }

      // Parse items
      for (const itemData of yamlData.items) {
        try {
          const item = this.parseItem(itemData);
          
          if (this.isTypeItem(item)) {
            // Add type container
            this._types.set(item.uid, item as ApiType);
          } else if (this.isMemberItem(item)) {
            // Add member
            const member = item as ApiMember;
            this._members.set(member.uid, member);
            
            // Group by parent type for IntelliSense
            if (!this._membersByType.has(member.parent)) {
              this._membersByType.set(member.parent, []);
            }
            this._membersByType.get(member.parent)!.push(member);
          }
        } catch (error) {
          // Skip invalid items gracefully
        }
      }

      // Success
      this._lastLoadTime = Date.now();
      return true;

    } catch (error) {
      // Graceful degradation: log error but continue with empty cache
      this._loadError = error instanceof Error ? error : new Error(String(error));
      this._types.clear();
      this._members.clear();
      this._membersByType.clear();
      return false;
    }
  }

  /**
   * Parse an item from YAML data (type or member)
   */
  private parseItem(data: unknown): ApiType | ApiMember {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid item: must be an object');
    }

    const itemData = data as Record<string, unknown>;

    // Validate required fields
    if (typeof itemData.uid !== 'string' || !itemData.uid) {
      throw new Error('Invalid item: missing or invalid "uid"');
    }
    if (typeof itemData.name !== 'string' || !itemData.name) {
      throw new Error('Invalid item: missing or invalid "name"');
    }
    if (typeof itemData.type !== 'string' || !itemData.type) {
      throw new Error('Invalid item: missing or invalid "type"');
    }

    const summary = typeof itemData.summary === 'string' ? itemData.summary : undefined;

    if (this.isTypeKind(itemData.type)) {
      // Parse as type container
      const children = Array.isArray(itemData.children) 
        ? itemData.children.filter((c): c is string => typeof c === 'string')
        : [];

      return {
        uid: itemData.uid,
        name: itemData.name,
        type: itemData.type,
        summary,
        children,
      } as ApiType;
    } else {
      // Parse as member
      const id = typeof itemData.id === 'string' ? itemData.id : itemData.uid;
      const parent = typeof itemData.parent === 'string' ? itemData.parent : '';

      // Parse syntax if present
      let syntax: { content?: string; return?: string } | undefined;
      if (itemData.syntax && typeof itemData.syntax === 'object') {
        const syntaxData = itemData.syntax as Record<string, unknown>;
        syntax = {
          content: typeof syntaxData.content === 'string' ? syntaxData.content : undefined,
          return: typeof syntaxData.return === 'string' ? syntaxData.return : undefined,
        };
      }

      // Parse examples if present
      let example: string[] | undefined;
      if (itemData.example) {
        if (Array.isArray(itemData.example)) {
          example = itemData.example.filter((e): e is string => typeof e === 'string');
        } else if (typeof itemData.example === 'string') {
          example = [itemData.example];
        }
      }

      return {
        uid: itemData.uid,
        id,
        parent,
        name: itemData.name,
        type: itemData.type,
        summary,
        syntax,
        example,
      } as ApiMember;
    }
  }

  /**
   * Check if item type is a type container
   */
  private isTypeKind(type: string): boolean {
    return ['Class', 'Struct', 'Interface', 'Enum', 'GlobalMethods'].includes(type);
  }

  /**
   * Check if parsed item is a type container
   */
  private isTypeItem(item: ApiType | ApiMember): item is ApiType {
    return this.isTypeKind(item.type);
  }

  /**
   * Check if parsed item is a member
   */
  private isMemberItem(item: ApiType | ApiMember): item is ApiMember {
    return !this.isTypeKind(item.type);
  }

  /**
   * Clear all cached data
   */
  public clear(): void {
    this._types.clear();
    this._members.clear();
    this._membersByType.clear();
    this._loadError = null;
    this._lastLoadTime = 0;
    this._yamlPath = null;
  }

  /**
   * Get type by UID (e.g., "Array", "String")
   */
  public getType(uid: string): ApiType | undefined {
    return this._types.get(uid);
  }

  /**
   * Get member by UID (e.g., "Array.pushBack()")
   */
  public getMember(uid: string): ApiMember | undefined {
    return this._members.get(uid);
  }

  /**
   * Get all members for a given type (for IntelliSense)
   */
  public getTypeMembers(typeUid: string): readonly ApiMember[] {
    return this._membersByType.get(typeUid) ?? [];
  }

  /**
   * Get all type UIDs
   */
  public getTypeUids(): string[] {
    return Array.from(this._types.keys());
  }

  /**
   * Check if cache has any data
   */
  public hasAnyData(): boolean {
    return this._types.size > 0 || this._members.size > 0;
  }

  /**
   * Parse parameters from method syntax content
   * E.g., "String {parent}.after(String pattern)" -> [{ name: "pattern", type: "String" }]
   */
  public parseParametersFromSyntax(syntaxContent?: string): ApiParameter[] {
    if (!syntaxContent) return [];

    // Look for parameters inside parentheses
    const parenMatch = syntaxContent.match(/\(([^)]*)\)/);
    if (!parenMatch || !parenMatch[1].trim()) return [];

    const paramString = parenMatch[1].trim();
    
    // Split by comma while respecting angle brackets (for generics like Map<String,Integer>)
    const params: string[] = [];
    let current = '';
    let depth = 0;
    
    for (let i = 0; i < paramString.length; i++) {
      const char = paramString[i];
      if (char === '<') {
        depth++;
      } else if (char === '>') {
        depth--;
      } else if (char === ',' && depth === 0) {
        params.push(current.trim());
        current = '';
        continue;
      }
      current += char;
    }
    if (current.trim()) {
      params.push(current.trim());
    }
    
    // Parse each parameter
    return params.map(param => {
      const trimmed = param.trim();
      const parts = trimmed.split(/\s+/);
      
      if (parts.length >= 2) {
        return {
          name: parts[parts.length - 1], // Last part is name
          type: parts.slice(0, -1).join(' '), // Everything else is type
        };
      } else {
        // Fallback for malformed parameters
        return {
          name: 'param',
          type: trimmed || 'Unknown',
        };
      }
    }).filter(p => p.name && p.type);
  }
}
