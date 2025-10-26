/**
 * workspace/didChangeConfiguration handler
 * Handles configuration change events and reloads API cache if needed
 */

import { DidChangeConfigurationParams } from 'vscode-languageserver';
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
  return async (params: DidChangeConfigurationParams): Promise<void> => {
    logger.info('Configuration changed', {
      operation: 'didChangeConfiguration',
      settings: params.settings,
    });

    // Extract crmscript configuration
    const crmscriptConfig = params.settings?.crmscript || {};
    
    // Update configuration manager
    const changedKeys = config.updateConfig({
      apiYamlPath: crmscriptConfig.apiYamlPath,
      diagnosticsEnabled: crmscriptConfig.diagnostics?.enabled,
      loggingLevel: crmscriptConfig.logging?.level,
    });

    logger.info('Configuration updated', {
      operation: 'configUpdate',
      changedKeys,
    });

    // Reload API cache if path changed
    if (changedKeys.includes('apiYamlPath')) {
      const apiPath = config.get('apiYamlPath');
      if (apiPath && apiPath.trim() !== '') {
        logger.info('Loading API reference', {
          operation: 'apiCache',
          path: apiPath,
        });
        
        const success = apiCache.load(apiPath);
        if (success) {
          logger.info('API reference loaded', {
            operation: 'apiCache',
            typeCount: apiCache.types.size,
            memberCount: apiCache.members.size,
          });
        } else {
          logger.error('API reference load failed', {
            operation: 'apiCache',
            error: apiCache.loadError?.message,
            path: apiPath,
          });
        }
      } else {
        // Clear cache if path removed
        logger.info('Clearing API cache (no path configured)', {
          operation: 'apiCache',
        });
        apiCache.clear();
      }
    }
  };
}
