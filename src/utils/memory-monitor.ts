/**
 * Memory monitoring with soft limits and aggressive eviction
 * Implements data-model.md Section 8.2: MemoryMonitor
 * Soft limit: 500MB, aggressive eviction at 450MB per SC-006
 */

export interface MemoryStats {
  heapUsed: number; // Bytes
  heapTotal: number; // Bytes
  external: number; // Bytes
  rss: number; // Bytes (Resident Set Size)
  heapUsedMB: number;
  heapTotalMB: number;
  externalMB: number;
  rssMB: number;
}

export type MemoryWarningCallback = (stats: MemoryStats) => void;
export type MemoryLimitCallback = (stats: MemoryStats) => void;

export class MemoryMonitor {
  private softLimitMB: number;
  private warningThresholdMB: number;
  private checkInterval: number; // Operations between checks
  private operationCount: number = 0;
  private warningCallbacks: MemoryWarningCallback[] = [];
  private limitCallbacks: MemoryLimitCallback[] = [];

  /**
   * @param softLimitMB Soft memory limit in MB (default: 500)
   * @param warningThresholdMB Threshold for warnings (default: 450, 90% of limit)
   * @param checkInterval Check memory every N operations (default: 10)
   */
  constructor(
    softLimitMB: number = 500,
    warningThresholdMB: number = 450,
    checkInterval: number = 10
  ) {
    if (softLimitMB <= 0) {
      throw new Error('softLimitMB must be > 0');
    }
    if (warningThresholdMB >= softLimitMB) {
      throw new Error('warningThresholdMB must be < softLimitMB');
    }
    if (checkInterval <= 0) {
      throw new Error('checkInterval must be > 0');
    }

    this.softLimitMB = softLimitMB;
    this.warningThresholdMB = warningThresholdMB;
    this.checkInterval = checkInterval;
  }

  /**
   * Record an operation and check memory if interval reached
   */
  public recordOperation(): MemoryStats | null {
    this.operationCount++;

    if (this.operationCount >= this.checkInterval) {
      this.operationCount = 0;
      return this.checkMemory();
    }

    return null;
  }

  /**
   * Manually check current memory usage
   */
  public checkMemory(): MemoryStats {
    const memUsage = process.memoryUsage();
    const stats: MemoryStats = {
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      external: memUsage.external,
      rss: memUsage.rss,
      heapUsedMB: this.bytesToMB(memUsage.heapUsed),
      heapTotalMB: this.bytesToMB(memUsage.heapTotal),
      externalMB: this.bytesToMB(memUsage.external),
      rssMB: this.bytesToMB(memUsage.rss),
    };

    // Check thresholds
    if (stats.heapUsedMB >= this.softLimitMB) {
      this.triggerLimitCallbacks(stats);
    } else if (stats.heapUsedMB >= this.warningThresholdMB) {
      this.triggerWarningCallbacks(stats);
    }

    return stats;
  }

  /**
   * Register callback for memory warning (90% of limit)
   */
  public onWarning(callback: MemoryWarningCallback): void {
    this.warningCallbacks.push(callback);
  }

  /**
   * Register callback for memory limit reached
   */
  public onLimit(callback: MemoryLimitCallback): void {
    this.limitCallbacks.push(callback);
  }

  /**
   * Clear all callbacks
   */
  public clearCallbacks(): void {
    this.warningCallbacks = [];
    this.limitCallbacks = [];
  }

  /**
   * Get current memory statistics
   */
  public getStats(): MemoryStats {
    return this.checkMemory();
  }

  /**
   * Check if memory is within safe limits
   */
  public isMemorySafe(): boolean {
    const stats = this.checkMemory();
    return stats.heapUsedMB < this.warningThresholdMB;
  }

  /**
   * Check if memory has exceeded soft limit
   */
  public isMemoryExceeded(): boolean {
    const stats = this.checkMemory();
    return stats.heapUsedMB >= this.softLimitMB;
  }

  /**
   * Get current limits
   */
  public getLimits(): {
    softLimitMB: number;
    warningThresholdMB: number;
    checkInterval: number;
  } {
    return {
      softLimitMB: this.softLimitMB,
      warningThresholdMB: this.warningThresholdMB,
      checkInterval: this.checkInterval,
    };
  }

  /**
   * Update soft limit
   */
  public setSoftLimit(limitMB: number): void {
    if (limitMB <= 0) {
      throw new Error('softLimitMB must be > 0');
    }
    this.softLimitMB = limitMB;
    // Auto-adjust warning threshold to 90%
    this.warningThresholdMB = Math.floor(limitMB * 0.9);
  }

  /**
   * Force garbage collection if available
   */
  public forceGC(): boolean {
    if (global.gc) {
      global.gc();
      return true;
    }
    return false;
  }

  private bytesToMB(bytes: number): number {
    return Math.round((bytes / 1024 / 1024) * 100) / 100;
  }

  private triggerWarningCallbacks(stats: MemoryStats): void {
    for (const callback of this.warningCallbacks) {
      try {
        callback(stats);
      } catch (error) {
        // Don't let callback errors break monitoring
        console.error('Memory warning callback error:', error);
      }
    }
  }

  private triggerLimitCallbacks(stats: MemoryStats): void {
    for (const callback of this.limitCallbacks) {
      try {
        callback(stats);
      } catch (error) {
        // Don't let callback errors break monitoring
        console.error('Memory limit callback error:', error);
      }
    }
  }
}

// Export singleton instance
export const memoryMonitor = new MemoryMonitor();
