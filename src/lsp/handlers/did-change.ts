/**
 * textDocument/didChange handler
 * Handles document change events with incremental sync and debounced diagnostics
 */

import { TextDocument } from 'vscode-languageserver-textdocument';
import { Connection, Diagnostic } from 'vscode-languageserver/node.js';
import { logger } from '../../utils/logger.js';
import { IncrementalParser } from '../incremental-parser.js';

/**
 * Handle textDocument/didChange events
 */
export function createDidChangeHandler(
  connection: Connection,
  incrementalParser: IncrementalParser,
  buildDiagnostics: (document: TextDocument, changedRange?: { startLine: number; endLine: number }) => Diagnostic[],
  computeTokenCount: (document: TextDocument) => number,
  pendingRequests: Map<string, string>
) {
  return (event: { document: TextDocument }): void => {
    const { document } = event;
    const requestId = logger.generateRequestId();
    const prev = pendingRequests.get(document.uri);
    
    if (prev) {
      logger.endTiming(prev, 'didChange/canceled', { uri: document.uri });
      pendingRequests.delete(document.uri);
    }

    logger.debug('Document changed', {
      operation: 'didChange',
      documentUri: document.uri,
      version: document.version,
      requestId,
    });

    logger.startTiming(requestId);
    pendingRequests.set(document.uri, requestId);

    // Schedule diagnostics with debounce
    incrementalParser.scheduleDiagnostics(
      document,
      buildDiagnostics,
      (uri, diagnostics) => {
        connection.sendDiagnostics({ uri, diagnostics });
        const id = pendingRequests.get(uri);
        if (id) {
          logger.endTiming(id, 'didChange', { uri, tokenCount: computeTokenCount(document) });
          pendingRequests.delete(uri);
        }
      }
    );
  };
}
