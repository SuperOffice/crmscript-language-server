/**
 * Unit tests for Config utility
 * Tests configuration validation, merging, and change detection per data-model.md Section 6.1
 */

import {
  ServerConfig,
  ConfigError,
  defaultConfig,
  validateConfig,
  mergeConfig,
  ConfigManager,
} from '../../src/utils/config';

describe('Config Validation', () => {
  describe('validateConfig', () => {
    it('should accept valid maxOpenDocuments', () => {
      expect(() => validateConfig({ maxOpenDocuments: 50 })).not.toThrow();
      expect(() => validateConfig({ maxOpenDocuments: 100 })).not.toThrow();
      expect(() => validateConfig({ maxOpenDocuments: 1000 })).not.toThrow();
    });

    it('should reject invalid maxOpenDocuments', () => {
      expect(() => validateConfig({ maxOpenDocuments: 0 })).toThrow(ConfigError);
      expect(() => validateConfig({ maxOpenDocuments: -1 })).toThrow(ConfigError);
      expect(() => validateConfig({ maxOpenDocuments: 1001 })).toThrow(ConfigError);
    });

    it('should accept valid memoryLimitMB', () => {
      expect(() => validateConfig({ memoryLimitMB: 200 })).not.toThrow();
      expect(() => validateConfig({ memoryLimitMB: 500 })).not.toThrow();
      expect(() => validateConfig({ memoryLimitMB: 2000 })).not.toThrow();
    });

    it('should reject invalid memoryLimitMB', () => {
      expect(() => validateConfig({ memoryLimitMB: 199 })).toThrow(ConfigError);
      expect(() => validateConfig({ memoryLimitMB: 2001 })).toThrow(ConfigError);
    });

    it('should accept valid debounceDelayMs', () => {
      expect(() => validateConfig({ debounceDelayMs: 10 })).not.toThrow();
      expect(() => validateConfig({ debounceDelayMs: 40 })).not.toThrow();
      expect(() => validateConfig({ debounceDelayMs: 500 })).not.toThrow();
    });

    it('should reject invalid debounceDelayMs', () => {
      expect(() => validateConfig({ debounceDelayMs: 9 })).toThrow(ConfigError);
      expect(() => validateConfig({ debounceDelayMs: 501 })).toThrow(ConfigError);
    });

    it('should accept valid loggingLevel', () => {
      expect(() => validateConfig({ loggingLevel: 'error' })).not.toThrow();
      expect(() => validateConfig({ loggingLevel: 'warn' })).not.toThrow();
      expect(() => validateConfig({ loggingLevel: 'info' })).not.toThrow();
      expect(() => validateConfig({ loggingLevel: 'debug' })).not.toThrow();
    });

    it('should reject invalid loggingLevel', () => {
      expect(() => validateConfig({ loggingLevel: 'invalid' as any })).toThrow(ConfigError);
      expect(() => validateConfig({ loggingLevel: 'trace' as any })).toThrow(ConfigError);
    });
  });

  describe('mergeConfig', () => {
    it('should use default values for missing fields', () => {
      const result = mergeConfig({});

      expect(result).toEqual(defaultConfig);
    });

    it('should override defaults with provided values', () => {
      const result = mergeConfig({
        maxOpenDocuments: 50,
        loggingLevel: 'debug',
      });

      expect(result.maxOpenDocuments).toBe(50);
      expect(result.loggingLevel).toBe('debug');
      expect(result.memoryLimitMB).toBe(defaultConfig.memoryLimitMB);
    });

    it('should validate merged configuration', () => {
      expect(() => mergeConfig({ maxOpenDocuments: 2000 })).toThrow(ConfigError);
    });
  });

  describe('defaultConfig', () => {
    it('should have expected default values', () => {
      expect(defaultConfig.apiYamlPath).toBe('assets/api-reference.yaml');
      expect(defaultConfig.diagnosticsEnabled).toBe(true);
      expect(defaultConfig.loggingLevel).toBe('info');
      expect(defaultConfig.maxOpenDocuments).toBe(100);
      expect(defaultConfig.memoryLimitMB).toBe(500);
      expect(defaultConfig.debounceDelayMs).toBe(40);
    });
  });
});

describe('ConfigManager', () => {
  let manager: ConfigManager;

  beforeEach(() => {
    manager = new ConfigManager();
  });

  describe('Initialization', () => {
    it('should initialize with defaults', () => {
      const config = manager.getConfig();
      expect(config).toEqual(defaultConfig);
    });

    it('should initialize with partial config', () => {
      const customManager = new ConfigManager({
        maxOpenDocuments: 200,
        loggingLevel: 'error',
      });

      const config = customManager.getConfig();
      expect(config.maxOpenDocuments).toBe(200);
      expect(config.loggingLevel).toBe('error');
      expect(config.memoryLimitMB).toBe(defaultConfig.memoryLimitMB);
    });
  });

  describe('getConfig', () => {
    it('should return a copy of configuration', () => {
      const config1 = manager.getConfig();
      const config2 = manager.getConfig();

      expect(config1).toEqual(config2);
      expect(config1).not.toBe(config2); // Different objects
    });
  });

  describe('updateConfig', () => {
    it('should update configuration values', () => {
      manager.updateConfig({ maxOpenDocuments: 150 });

      const config = manager.getConfig();
      expect(config.maxOpenDocuments).toBe(150);
    });

    it('should return changed keys', () => {
      const changes = manager.updateConfig({
        maxOpenDocuments: 75,
        loggingLevel: 'warn',
      });

      expect(changes).toContain('maxOpenDocuments');
      expect(changes).toContain('loggingLevel');
      expect(changes).toHaveLength(2);
    });

    it('should return empty array when nothing changes', () => {
      const changes = manager.updateConfig({
        maxOpenDocuments: defaultConfig.maxOpenDocuments,
      });

      expect(changes).toHaveLength(0);
    });

    it('should validate new configuration', () => {
      expect(() => manager.updateConfig({ maxOpenDocuments: 5000 })).toThrow(ConfigError);
    });
  });

  describe('get/set', () => {
    it('should get specific config value', () => {
      const value = manager.get('maxOpenDocuments');
      expect(value).toBe(defaultConfig.maxOpenDocuments);
    });

    it('should set specific config value', () => {
      manager.set('maxOpenDocuments', 250);
      expect(manager.get('maxOpenDocuments')).toBe(250);
    });

    it('should validate when setting value', () => {
      expect(() => manager.set('maxOpenDocuments', 3000)).toThrow(ConfigError);
    });
  });

  describe('Change Detection', () => {
    it('should detect apiYamlPath change', () => {
      const changes = manager.updateConfig({ apiYamlPath: '/path/to/api.yaml' });
      expect(changes).toContain('apiYamlPath');
    });

    it('should detect diagnosticsEnabled change', () => {
      const changes = manager.updateConfig({ diagnosticsEnabled: false });
      expect(changes).toContain('diagnosticsEnabled');
    });

    it('should detect multiple changes', () => {
      const changes = manager.updateConfig({
        memoryLimitMB: 1000,
        debounceDelayMs: 100,
        diagnosticsEnabled: false,
      });

      expect(changes).toContain('memoryLimitMB');
      expect(changes).toContain('debounceDelayMs');
      expect(changes).toContain('diagnosticsEnabled');
      expect(changes).toHaveLength(3);
    });
  });
});
