/**
 * textDocument/didClose handler
 * Handles document close events, clears cache, and cancels pending diagnostics
 */

import { TextDocument } from 'vscode-languageserver-textdocument';
import { logger } from '../../utils/logger.js';
import { DocumentCache } from '../../utils/document-cache.js';
import { SourceDocument } from '../../parser/source-document.js';
import { IncrementalParser } from '../incremental-parser.js';

/**
 * Handle textDocument/didClose events
 */
export function createDidCloseHandler(
  documentCache: DocumentCache<SourceDocument>,
  incrementalParser: IncrementalParser,
  pendingRequests: Map<string, string>
) {
  return (event: { document: TextDocument }): void => {
    const { document } = event;
    
    // Finish any pending timing for this document
    const prev = pendingRequests.get(document.uri);
    if (prev) {
      logger.endTiming(prev, 'didClose/canceled', { uri: document.uri });
      pendingRequests.delete(document.uri);
    }

    logger.info('Document closed', {
      operation: 'didClose',
      documentUri: document.uri,
    });

    // Evict from cache
    documentCache.delete(document.uri);
    
    // Cancel any scheduled diagnostics
    incrementalParser.cancel(document.uri);
  };
}
