/**
 * workspace/didChangeConfiguration handler
 * Handles configuration change events and reloads API cache if needed
 */

import { logger } from '../../utils/logger.js';
import { ConfigManager } from '../../utils/config.js';
import { ApiReferenceCache } from '../../utils/api-cache.js';

/**
 * Handle workspace/didChangeConfiguration events
 */
export function createDidChangeConfigurationHandler(
  config: ConfigManager,
  apiCache: ApiReferenceCache
) {
  return async (): Promise<void> => {
    logger.info('Configuration changed', {
      operation: 'didChangeConfiguration',
    });

    // Reload API cache if path changed
    const apiPath = config.get('apiYamlPath');
    if (apiPath && apiPath.trim() !== '') {
      const success = apiCache.load(apiPath);
      if (success) {
        logger.info('API reference reloaded', {
          operation: 'apiCache',
          methodCount: apiCache.methods.size,
        });
      } else {
        logger.error('API reference reload failed', {
          operation: 'apiCache',
          error: apiCache.loadError?.message,
        });
      }
    } else {
      // Clear cache if path removed
      apiCache.clear();
    }
  };
}
