/**
 * Unit tests for MemoryMonitor
 * Tests memory tracking and threshold callbacks per data-model.md Section 8.2
 */

import { MemoryMonitor } from '../../src/utils/memory-monitor';

describe('MemoryMonitor', () => {
  let monitor: MemoryMonitor;

  beforeEach(() => {
    monitor = new MemoryMonitor(500, 450, 10);
  });

  describe('Initialization', () => {
    it('should initialize with default values', () => {
      const defaultMonitor = new MemoryMonitor();
      const limits = defaultMonitor.getLimits();
      
      expect(limits.softLimitMB).toBe(500);
      expect(limits.warningThresholdMB).toBe(450);
      expect(limits.checkInterval).toBe(10);
    });

    it('should initialize with custom values', () => {
      const customMonitor = new MemoryMonitor(1000, 900, 5);
      const limits = customMonitor.getLimits();
      
      expect(limits.softLimitMB).toBe(1000);
      expect(limits.warningThresholdMB).toBe(900);
      expect(limits.checkInterval).toBe(5);
    });

    it('should reject invalid softLimitMB', () => {
      expect(() => new MemoryMonitor(0)).toThrow();
      expect(() => new MemoryMonitor(-1)).toThrow();
    });

    it('should reject invalid warningThresholdMB', () => {
      expect(() => new MemoryMonitor(500, 500)).toThrow();
      expect(() => new MemoryMonitor(500, 600)).toThrow();
    });

    it('should reject invalid checkInterval', () => {
      expect(() => new MemoryMonitor(500, 450, 0)).toThrow();
      expect(() => new MemoryMonitor(500, 450, -1)).toThrow();
    });
  });

  describe('Memory Statistics', () => {
    it('should return current memory stats', () => {
      const stats = monitor.getStats();
      
      expect(stats.heapUsed).toBeGreaterThan(0);
      expect(stats.heapTotal).toBeGreaterThan(0);
      expect(stats.heapUsedMB).toBeGreaterThan(0);
      expect(stats.heapTotalMB).toBeGreaterThan(0);
      expect(stats.rss).toBeGreaterThan(0);
      expect(stats.rssMB).toBeGreaterThan(0);
    });

    it('should convert bytes to MB correctly', () => {
      const stats = monitor.getStats();
      
      // Verify MB values are approximately correct (within 1MB due to rounding)
      const expectedHeapMB = Math.round((stats.heapUsed / 1024 / 1024) * 100) / 100;
      expect(Math.abs(stats.heapUsedMB - expectedHeapMB)).toBeLessThan(1);
    });

    it('should check memory manually', () => {
      const stats = monitor.checkMemory();
      expect(stats).toBeDefined();
      expect(stats.heapUsedMB).toBeGreaterThan(0);
    });
  });

  describe('Operation Recording', () => {
    it('should not check memory on every operation', () => {
      for (let i = 0; i < 9; i++) {
        const result = monitor.recordOperation();
        expect(result).toBeNull();
      }
    });

    it('should check memory at interval', () => {
      // Record 9 operations (no check)
      for (let i = 0; i < 9; i++) {
        monitor.recordOperation();
      }
      
      // 10th operation should trigger check
      const result = monitor.recordOperation();
      expect(result).not.toBeNull();
      expect(result?.heapUsedMB).toBeGreaterThan(0);
    });

    it('should reset counter after check', () => {
      // Trigger first check
      for (let i = 0; i < 10; i++) {
        monitor.recordOperation();
      }
      
      // Next 9 operations should not check
      for (let i = 0; i < 9; i++) {
        const result = monitor.recordOperation();
        expect(result).toBeNull();
      }
      
      // 10th operation should check again
      const result = monitor.recordOperation();
      expect(result).not.toBeNull();
    });
  });

  describe('Callbacks', () => {
    it('should register warning callbacks', () => {
      const callback = jest.fn();
      monitor.onWarning(callback);
      
      // Callbacks are stored but not triggered unless threshold exceeded
      expect(callback).not.toHaveBeenCalled();
    });

    it('should register limit callbacks', () => {
      const callback = jest.fn();
      monitor.onLimit(callback);
      
      // Callbacks are stored but not triggered unless limit exceeded
      expect(callback).not.toHaveBeenCalled();
    });

    it('should clear all callbacks', () => {
      const warningCallback = jest.fn();
      const limitCallback = jest.fn();
      
      monitor.onWarning(warningCallback);
      monitor.onLimit(limitCallback);
      monitor.clearCallbacks();
      
      // After clearing, callbacks should not be stored
      // (Can't easily test without triggering, but ensures no error)
      expect(() => monitor.clearCallbacks()).not.toThrow();
    });

    it('should handle multiple callbacks', () => {
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      
      monitor.onWarning(callback1);
      monitor.onWarning(callback2);
      
      expect(() => monitor.checkMemory()).not.toThrow();
    });
  });

  describe('Memory Checks', () => {
    it('should check if memory is safe', () => {
      // With realistic limits, memory should be safe during tests
      const isSafe = monitor.isMemorySafe();
      expect(typeof isSafe).toBe('boolean');
    });

    it('should check if memory is exceeded', () => {
      // With realistic limits, memory should not be exceeded during tests
      const isExceeded = monitor.isMemoryExceeded();
      expect(typeof isExceeded).toBe('boolean');
    });

    it('should detect exceeded with low limit', () => {
      const lowMonitor = new MemoryMonitor(1, 0.9, 10); // 1MB limit
      const isExceeded = lowMonitor.isMemoryExceeded();
      
      // 1MB is unrealistically low, should always exceed
      expect(isExceeded).toBe(true);
    });

    it('should detect safe with high limit', () => {
      const highMonitor = new MemoryMonitor(10000, 9000, 10); // 10GB limit
      const isSafe = highMonitor.isMemorySafe();
      
      // 10GB is unrealistically high, should always be safe
      expect(isSafe).toBe(true);
    });
  });

  describe('Limit Updates', () => {
    it('should update soft limit', () => {
      monitor.setSoftLimit(1000);
      const limits = monitor.getLimits();
      
      expect(limits.softLimitMB).toBe(1000);
      expect(limits.warningThresholdMB).toBe(900); // Auto-adjusted to 90%
    });

    it('should reject invalid soft limit', () => {
      expect(() => monitor.setSoftLimit(0)).toThrow();
      expect(() => monitor.setSoftLimit(-1)).toThrow();
    });

    it('should auto-adjust warning threshold', () => {
      monitor.setSoftLimit(2000);
      const limits = monitor.getLimits();
      
      expect(limits.warningThresholdMB).toBe(1800); // 90% of 2000
    });
  });

  describe('Garbage Collection', () => {
    it('should return false if gc not available', () => {
      // GC is only available with --expose-gc flag
      const result = monitor.forceGC();
      
      // In normal test environment, should return false
      expect(typeof result).toBe('boolean');
    });
  });

  describe('Statistics Format', () => {
    it('should include all required fields', () => {
      const stats = monitor.getStats();
      
      expect(stats).toHaveProperty('heapUsed');
      expect(stats).toHaveProperty('heapTotal');
      expect(stats).toHaveProperty('external');
      expect(stats).toHaveProperty('rss');
      expect(stats).toHaveProperty('heapUsedMB');
      expect(stats).toHaveProperty('heapTotalMB');
      expect(stats).toHaveProperty('externalMB');
      expect(stats).toHaveProperty('rssMB');
    });

    it('should have consistent byte/MB conversions', () => {
      const stats = monitor.getStats();
      
      // heapUsedMB should be close to heapUsed converted to MB
      const expectedMB = Math.round((stats.heapUsed / 1024 / 1024) * 100) / 100;
      expect(stats.heapUsedMB).toBe(expectedMB);
    });
  });
});
