/**
 * Unit tests for DocumentCache
 * Tests LRU eviction logic per data-model.md Section 8.1
 */

import { DocumentCache } from '../../src/utils/document-cache';

describe('DocumentCache', () => {
  let cache: DocumentCache<string>;

  beforeEach(() => {
    cache = new DocumentCache<string>(3); // Small cache for testing
  });

  describe('Basic Operations', () => {
    it('should store and retrieve values', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
    });

    it('should return undefined for missing keys', () => {
      expect(cache.get('nonexistent')).toBeUndefined();
    });

    it('should check key existence', () => {
      cache.set('key1', 'value1');
      expect(cache.has('key1')).toBe(true);
      expect(cache.has('key2')).toBe(false);
    });

    it('should delete keys', () => {
      cache.set('key1', 'value1');
      expect(cache.delete('key1')).toBe(true);
      expect(cache.has('key1')).toBe(false);
      expect(cache.delete('key1')).toBe(false);
    });

    it('should clear all entries', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.clear();
      expect(cache.size()).toBe(0);
    });

    it('should track cache size', () => {
      expect(cache.size()).toBe(0);
      cache.set('key1', 'value1');
      expect(cache.size()).toBe(1);
      cache.set('key2', 'value2');
      expect(cache.size()).toBe(2);
    });

    it('should update existing values', () => {
      cache.set('key1', 'value1');
      cache.set('key1', 'value2');
      expect(cache.get('key1')).toBe('value2');
      expect(cache.size()).toBe(1);
    });
  });

  describe('LRU Eviction', () => {
    it('should evict least recently used entry when full', async () => {
      cache.set('key1', 'value1');
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key2', 'value2');
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key3', 'value3');
      
      // Cache is now full (size 3)
      expect(cache.size()).toBe(3);
      
      // Adding 4th item should evict key1 (oldest)
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key4', 'value4');
      
      expect(cache.size()).toBe(3);
      expect(cache.has('key1')).toBe(false);
      expect(cache.has('key2')).toBe(true);
      expect(cache.has('key3')).toBe(true);
      expect(cache.has('key4')).toBe(true);
    });

    it('should update access time on get', async () => {
      cache.set('key1', 'value1');
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key2', 'value2');
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key3', 'value3');
      
      // Access key1 to make it most recent
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.get('key1');
      
      // Add 4th item - should evict key2 (now oldest)
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key4', 'value4');
      
      expect(cache.has('key1')).toBe(true);
      expect(cache.has('key2')).toBe(false);
      expect(cache.has('key3')).toBe(true);
      expect(cache.has('key4')).toBe(true);
    });

    it('should update access time on set of existing key', async () => {
      cache.set('key1', 'value1');
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key2', 'value2');
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key3', 'value3');
      
      // Update key1 to make it most recent
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key1', 'updated1');
      
      // Add 4th item - should evict key2 (now oldest)
      await new Promise(resolve => setTimeout(resolve, 5));
      cache.set('key4', 'value4');
      
      expect(cache.has('key1')).toBe(true);
      expect(cache.get('key1')).toBe('updated1');
      expect(cache.has('key2')).toBe(false);
      expect(cache.has('key3')).toBe(true);
      expect(cache.has('key4')).toBe(true);
    });

    it('should handle max size of 100', () => {
      const largeCache = new DocumentCache<number>(100);
      
      // Fill cache to capacity
      for (let i = 0; i < 100; i++) {
        largeCache.set(`key${i}`, i);
      }
      
      expect(largeCache.size()).toBe(100);
      
      // Add one more - should evict key0
      largeCache.set('key100', 100);
      
      expect(largeCache.size()).toBe(100);
      expect(largeCache.has('key0')).toBe(false);
      expect(largeCache.has('key100')).toBe(true);
    });

    it('should evict multiple entries as needed', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.set('key3', 'value3');
      
      // Add two more items
      cache.set('key4', 'value4');
      cache.set('key5', 'value5');
      
      // Should have evicted key1 and key2
      expect(cache.has('key1')).toBe(false);
      expect(cache.has('key2')).toBe(false);
      expect(cache.has('key3')).toBe(true);
      expect(cache.has('key4')).toBe(true);
      expect(cache.has('key5')).toBe(true);
    });
  });

  describe('Utility Methods', () => {
    it('should return all keys', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      
      const keys = cache.keys();
      expect(keys).toContain('key1');
      expect(keys).toContain('key2');
      expect(keys).toHaveLength(2);
    });

    it('should return all values', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      
      const values = cache.values();
      expect(values).toContain('value1');
      expect(values).toContain('value2');
      expect(values).toHaveLength(2);
    });

    it('should provide cache statistics', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      
      const stats = cache.getStats();
      expect(stats.size).toBe(2);
      expect(stats.maxSize).toBe(3);
      expect(stats.oldestAccessTime).toBeDefined();
      expect(stats.newestAccessTime).toBeDefined();
      expect(stats.newestAccessTime).toBeGreaterThanOrEqual(stats.oldestAccessTime!);
    });

    it('should handle empty cache stats', () => {
      const stats = cache.getStats();
      expect(stats.size).toBe(0);
      expect(stats.maxSize).toBe(3);
      expect(stats.oldestAccessTime).toBeNull();
      expect(stats.newestAccessTime).toBeNull();
    });
  });

  describe('Validation', () => {
    it('should reject invalid maxSize', () => {
      expect(() => new DocumentCache(0)).toThrow();
      expect(() => new DocumentCache(-1)).toThrow();
    });

    it('should accept valid maxSize', () => {
      expect(() => new DocumentCache(1)).not.toThrow();
      expect(() => new DocumentCache(100)).not.toThrow();
      expect(() => new DocumentCache(1000)).not.toThrow();
    });
  });

  describe('Type Safety', () => {
    it('should work with different value types', () => {
      const numberCache = new DocumentCache<number>(5);
      numberCache.set('key1', 42);
      expect(numberCache.get('key1')).toBe(42);

      const objectCache = new DocumentCache<{ name: string }>(5);
      objectCache.set('key1', { name: 'test' });
      expect(objectCache.get('key1')).toEqual({ name: 'test' });
    });
  });
});
