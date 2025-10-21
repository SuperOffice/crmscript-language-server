/**
 * textDocument/didOpen handler
 * Handles document open events and initiates diagnostics computation
 */

import { TextDocument } from 'vscode-languageserver-textdocument';
import { Connection, Diagnostic } from 'vscode-languageserver/node.js';
import { logger } from '../../utils/logger.js';
import { MemoryMonitor } from '../../utils/memory-monitor.js';
import { IncrementalParser } from '../incremental-parser.js';

/**
 * Handle textDocument/didOpen events
 */
export function createDidOpenHandler(
  connection: Connection,
  memoryMonitor: MemoryMonitor,
  incrementalParser: IncrementalParser,
  buildDiagnostics: (document: TextDocument, changedRange?: { startLine: number; endLine: number }) => Diagnostic[],
  computeTokenCount: (document: TextDocument) => number,
  pendingRequests: Map<string, string>
) {
  return (event: { document: TextDocument }): void => {
    const { document } = event;
    const requestId = logger.generateRequestId();
    
    // Cancel/finish any previous pending request for this document
    const prev = pendingRequests.get(document.uri);
    if (prev) {
      logger.endTiming(prev, 'didOpen/canceled', { uri: document.uri });
      pendingRequests.delete(document.uri);
    }

    logger.info('Document opened', {
      operation: 'didOpen',
      documentUri: document.uri,
      version: document.version,
      requestId,
    });

    logger.startTiming(requestId);
    pendingRequests.set(document.uri, requestId);

    // Check memory before caching
    memoryMonitor.checkMemory();
    
    // Schedule diagnostics with debounce
    incrementalParser.scheduleDiagnostics(
      document,
      buildDiagnostics,
      (uri, diagnostics) => {
        connection.sendDiagnostics({ uri, diagnostics });
        const id = pendingRequests.get(uri);
        if (id) {
          logger.endTiming(id, 'didOpen', { uri, tokenCount: computeTokenCount(document) });
          pendingRequests.delete(uri);
        }
      }
    );
  };
}
