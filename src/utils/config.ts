/**
 * Server configuration management for CRMScript Language Server
 * Implements data-model.md Section 6.1: ServerConfig entity
 */

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

export interface ServerConfig {
  /** Path to API definitions YAML (default: "" = none) */
  apiYamlPath: string;
  
  /** Enable/disable diagnostics (default: true) */
  diagnosticsEnabled: boolean;
  
  /** Logging verbosity (default: "info") */
  loggingLevel: LogLevel;
  
  /** LRU cache limit for open documents (default: 100) */
  maxOpenDocuments: number;
  
  /** Process memory soft limit in MB (default: 500) */
  memoryLimitMB: number;
  
  /** Parse debounce delay in ms (default: 40) */
  debounceDelayMs: number;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/**
 * Default configuration values
 */
export const defaultConfig: ServerConfig = {
  apiYamlPath: 'assets/api-reference.yaml',
  diagnosticsEnabled: true,
  loggingLevel: 'info',
  maxOpenDocuments: 100,
  memoryLimitMB: 500,
  debounceDelayMs: 40,
};

/**
 * Validate configuration values
 * Implements validation rules from data-model.md Section 6.1
 */
export function validateConfig(config: Partial<ServerConfig>): void {
  if (config.maxOpenDocuments !== undefined) {
    if (config.maxOpenDocuments <= 0 || config.maxOpenDocuments > 1000) {
      throw new ConfigError('maxOpenDocuments must be >0 and ≤1000');
    }
  }

  if (config.memoryLimitMB !== undefined) {
    if (config.memoryLimitMB < 200 || config.memoryLimitMB > 2000) {
      throw new ConfigError('memoryLimitMB must be ≥200 and ≤2000');
    }
  }

  if (config.debounceDelayMs !== undefined) {
    if (config.debounceDelayMs < 10 || config.debounceDelayMs > 500) {
      throw new ConfigError('debounceDelayMs must be ≥10 and ≤500');
    }
  }

  if (config.loggingLevel !== undefined) {
    const validLevels: LogLevel[] = ['error', 'warn', 'info', 'debug'];
    if (!validLevels.includes(config.loggingLevel)) {
      throw new ConfigError(`loggingLevel must be one of: ${validLevels.join(', ')}`);
    }
  }
}

/**
 * Merge partial configuration with defaults
 */
export function mergeConfig(partial: Partial<ServerConfig>): ServerConfig {
  validateConfig(partial);
  return {
    ...defaultConfig,
    ...partial,
  };
}

/**
 * Configuration manager with change detection
 */
export class ConfigManager {
  private config: ServerConfig;

  constructor(initialConfig: Partial<ServerConfig> = {}) {
    this.config = mergeConfig(initialConfig);
  }

  /**
   * Get current configuration
   */
  public getConfig(): Readonly<ServerConfig> {
    return { ...this.config };
  }

  /**
   * Update configuration
   * Returns list of changed keys for subsystem reinitialization
   */
  public updateConfig(newConfig: Partial<ServerConfig>): string[] {
    validateConfig(newConfig);
    
    const changedKeys: string[] = [];
    const merged = mergeConfig(newConfig);

    // Detect changes
    for (const key of Object.keys(merged) as Array<keyof ServerConfig>) {
      if (merged[key] !== this.config[key]) {
        changedKeys.push(key);
      }
    }

    this.config = merged;
    return changedKeys;
  }

  /**
   * Get a specific config value
   */
  public get<K extends keyof ServerConfig>(key: K): ServerConfig[K] {
    return this.config[key];
  }

  /**
   * Set a specific config value
   */
  public set<K extends keyof ServerConfig>(key: K, value: ServerConfig[K]): void {
    const partial = { [key]: value } as Partial<ServerConfig>;
    validateConfig(partial);
    this.config[key] = value;
  }
}

// Export singleton instance
export const configManager = new ConfigManager();
