/**
 * Document cache with LRU eviction
 * Implements data-model.md Section 8.1: DocumentCache
 * Supports max 100 documents per SC-006
 */

export interface CacheEntry<T> {
  key: string;
  value: T;
  lastAccessTime: number;
}

export class DocumentCache<T> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private maxSize: number;

  constructor(maxSize: number = 100) {
    if (maxSize <= 0) {
      throw new Error('Cache maxSize must be > 0');
    }
    this.maxSize = maxSize;
  }

  /**
   * Get value from cache, updates last access time
   */
  public get(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (entry) {
      entry.lastAccessTime = Date.now();
      return entry.value;
    }
    return undefined;
  }

  /**
   * Set value in cache, evicts LRU if at capacity
   */
  public set(key: string, value: T): void {
    // If key exists, update it
    if (this.cache.has(key)) {
      const entry = this.cache.get(key)!;
      entry.value = value;
      entry.lastAccessTime = Date.now();
      return;
    }

    // If at capacity, evict LRU
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    // Add new entry
    this.cache.set(key, {
      key,
      value,
      lastAccessTime: Date.now(),
    });
  }

  /**
   * Check if key exists in cache
   */
  public has(key: string): boolean {
    return this.cache.has(key);
  }

  /**
   * Remove specific key from cache
   */
  public delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all entries from cache
   */
  public clear(): void {
    this.cache.clear();
  }

  /**
   * Get current cache size
   */
  public size(): number {
    return this.cache.size;
  }

  /**
   * Get all keys in cache
   */
  public keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get all values in cache
   */
  public values(): T[] {
    return Array.from(this.cache.values()).map((entry) => entry.value);
  }

  /**
   * Evict least recently used entry
   */
  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessTime < oldestTime) {
        oldestTime = entry.lastAccessTime;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  /**
   * Get cache statistics
   */
  public getStats(): {
    size: number;
    maxSize: number;
    oldestAccessTime: number | null;
    newestAccessTime: number | null;
  } {
    let oldestTime: number | null = null;
    let newestTime: number | null = null;

    for (const entry of this.cache.values()) {
      if (oldestTime === null || entry.lastAccessTime < oldestTime) {
        oldestTime = entry.lastAccessTime;
      }
      if (newestTime === null || entry.lastAccessTime > newestTime) {
        newestTime = entry.lastAccessTime;
      }
    }

    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      oldestAccessTime: oldestTime,
      newestAccessTime: newestTime,
    };
  }
}
