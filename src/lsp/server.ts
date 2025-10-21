/**
 * CRMScript Language Server
 * Implements LSP 3.17 protocol per contracts/lsp-protocol.md
 */

import {
  createConnection,
  TextDocuments,
  ProposedFeatures,
  InitializeParams,
  InitializeResult,
  TextDocumentSyncKind,
  Connection,
  CompletionItem,
  CompletionParams,
  Hover,
  Location,
  DocumentSymbol,
  Diagnostic,
  SemanticTokens,
} from 'vscode-languageserver/node.js';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { logger } from '../utils/logger.js';
import { ConfigManager } from '../utils/config.js';
import { DocumentCache } from '../utils/document-cache.js';
import { MemoryMonitor } from '../utils/memory-monitor.js';
import { ApiReferenceCache } from '../utils/api-cache.js';
// Diagnostics computation is delegated to computeDiagnostics
import { computeDiagnostics } from '../diagnostics/diagnostics.js';
import { SourceDocument } from '../parser/source-document.js';
import { IncrementalParser } from './incremental-parser.js';
// LSP handlers
import { createDidOpenHandler } from './handlers/did-open.js';
import { createDidChangeHandler } from './handlers/did-change.js';
import { createDidCloseHandler } from './handlers/did-close.js';
import { createDidChangeConfigurationHandler } from './handlers/did-change-config.js';
import { findCompletions } from './handlers/completion.js';
import { resolveCompletionItem } from './handlers/completion-resolve.js';
import { getSemanticTokens } from './handlers/semantic-tokens.js';
import { ApiCacheAdapter } from './adapters/api-cache-adapter.js';

/**
 * CRMScript Language Server
 */
export class CRMScriptLanguageServer {
  private readonly connection: Connection;
  private readonly documents: TextDocuments<TextDocument>;
  private readonly config: ConfigManager;
  private readonly documentCache: DocumentCache<SourceDocument>;
  private readonly memoryMonitor: MemoryMonitor;
  private readonly apiCache: ApiReferenceCache;
  private readonly apiCacheAdapter: ApiCacheAdapter;
  private readonly incrementalParser: IncrementalParser;
  private initialized: boolean = false;
  // Track pending request IDs per document URI so we can close timings when canceled
  private pendingRequests: Map<string, string> = new Map();

  constructor() {
    // Create LSP connection (stdio by default)
    this.connection = createConnection(ProposedFeatures.all);
    
    // Create text document manager
    this.documents = new TextDocuments(TextDocument);
    
    // Initialize utilities
    logger.setConnection(this.connection);
    this.config = new ConfigManager();
    this.documentCache = new DocumentCache<SourceDocument>();
    this.memoryMonitor = new MemoryMonitor();
    this.apiCache = new ApiReferenceCache();
    this.apiCacheAdapter = new ApiCacheAdapter(this.apiCache);
    this.incrementalParser = new IncrementalParser();
    
    // Set up event handlers
    this.setupHandlers();
    
    // Connect document manager to connection
    this.documents.listen(this.connection);
  }

  /**
   * Set up LSP protocol handlers
   */
  private setupHandlers(): void {
    // Lifecycle handlers
    this.connection.onInitialize(this.onInitialize.bind(this));
    this.connection.onInitialized(this.onInitialized.bind(this));
    this.connection.onShutdown(this.onShutdown.bind(this));
    this.connection.onExit(this.onExit.bind(this));

    // Document synchronization handlers (extracted to separate modules)
    this.documents.onDidOpen(
      createDidOpenHandler(
        this.connection,
        this.memoryMonitor,
        this.incrementalParser,
        this.buildDiagnostics.bind(this),
        this.computeTokenCount.bind(this),
        this.pendingRequests
      )
    );
    this.documents.onDidChangeContent(
      createDidChangeHandler(
        this.connection,
        this.incrementalParser,
        this.buildDiagnostics.bind(this),
        this.computeTokenCount.bind(this),
        this.pendingRequests
      )
    );
    this.documents.onDidClose(
      createDidCloseHandler(
        this.documentCache,
        this.incrementalParser,
        this.pendingRequests
      )
    );

    // Configuration handler (extracted to separate module)
    this.connection.onDidChangeConfiguration(
      createDidChangeConfigurationHandler(
        this.config,
        this.apiCache
      )
    );

    // Language feature handlers (placeholder implementations)
    this.connection.onCompletion(this.onCompletion.bind(this));
    this.connection.onCompletionResolve(this.onCompletionResolve.bind(this));
    this.connection.onHover(this.onHover.bind(this));
    this.connection.onDefinition(this.onDefinition.bind(this));
    this.connection.onDocumentSymbol(this.onDocumentSymbol.bind(this));
    this.connection.languages.semanticTokens.on(this.onSemanticTokens.bind(this));
  }

  /**
   * Initialize request handler
   * Declares server capabilities per contracts/lsp-protocol.md
   */
  private onInitialize(params: InitializeParams): InitializeResult {
    logger.info('Server initializing', {
      operation: 'initialize',
      clientName: params.clientInfo?.name,
      clientVersion: params.clientInfo?.version,
    });

    // Load initial configuration from initialization params
    if (params.initializationOptions) {
      // ConfigManager doesn't have update() - just log for now
      logger.debug('Initialization options received', params.initializationOptions);
    }

    // Declare server capabilities
    const result: InitializeResult = {
      capabilities: {
        // Text synchronization
        textDocumentSync: {
          openClose: true,
          change: TextDocumentSyncKind.Incremental,
          save: { includeText: false },
        },
        
        // Language features
        completionProvider: {
          triggerCharacters: ['.'],
          resolveProvider: true,
        },
        hoverProvider: true,
        definitionProvider: true,
        documentSymbolProvider: true,
        
        // Semantic tokens
        semanticTokensProvider: {
          legend: {
            tokenTypes: [
              'namespace', 'class', 'enum', 'interface', 'struct',
              'typeParameter', 'type', 'parameter', 'variable',
              'property', 'enumMember', 'decorator', 'event',
              'function', 'method', 'macro', 'label',
              'comment', 'string', 'keyword', 'number',
              'regexp', 'operator',
            ],
            tokenModifiers: [
              'declaration', 'definition', 'readonly', 'static',
              'deprecated', 'abstract', 'async', 'modification',
              'documentation', 'defaultLibrary',
            ],
          },
          full: true,
          range: false,
        },
      },
    };

    return result;
  }

  /**
   * Initialized notification handler
   * Called after client receives initialize response
   */
  private onInitialized(): void {
    this.initialized = true;
    
    logger.info('Server initialized', {
      operation: 'initialized',
    });

    // Load API reference cache if configured
    const apiPath = this.config.get('apiYamlPath');
    if (apiPath && apiPath.trim() !== '') {
      const success = this.apiCache.load(apiPath);
      if (success) {
        logger.info('API reference loaded', {
          operation: 'apiCache',
          methodCount: this.apiCache.methods.size,
        });
      } else {
        logger.error('API reference load failed', {
          operation: 'apiCache',
          error: this.apiCache.loadError?.message,
        });
      }
    }
  }

  /**
   * Shutdown request handler
   * Graceful cleanup before exit
   */
  private async onShutdown(): Promise<void> {
    logger.info('Server shutting down', {
      operation: 'shutdown',
    });

    // Clear caches
    this.documentCache.clear();
    this.apiCache.clear();
    
    this.initialized = false;
  }

  /**
   * Exit notification handler
   * Terminate process
   */
  private onExit(): void {
    logger.info('Server exiting', {
      operation: 'exit',
    });
    
    process.exit(0);
  }

  /**
   * Build diagnostics for a document
   */
  private buildDiagnostics(document: TextDocument, changedRange?: { startLine: number; endLine: number }): Diagnostic[] {
    const text = document.getText();
    if (changedRange) {
      logger.debug('Changed range detected for incremental parse', { operation: 'incremental-parse', changedRange });
    }
    return computeDiagnostics(text, changedRange);
  }

  /**
   * Compute an approximate token count for logging.
   * Currently a simple whitespace-based tokenization.
   */
  private computeTokenCount(document: TextDocument): number {
    const text = document.getText();
    if (!text || text.trim() === '') return 0;
    const tokens = text.trim().match(/\S+/g);
    return tokens ? tokens.length : 0;
  }

  /**
   * Completion handler
   */
  private onCompletion(params: CompletionParams): CompletionItem[] {
    const document = this.documents.get(params.textDocument.uri);
    if (!document) {
      return [];
    }
    
    // Pass API cache adapter to enable API method completions
    const completionList = findCompletions(document, params.position, this.apiCacheAdapter);
    return completionList.items;
  }

  /**
   * Completion resolve handler
   */
  private onCompletionResolve(item: CompletionItem): CompletionItem {
    // For resolution, we need access to a document for symbol lookup
    // The item.data should contain document URI if needed
    // Pass API cache adapter for API method documentation
    return resolveCompletionItem(item, undefined, this.apiCacheAdapter);
  }

  /**
   * Hover handler (placeholder)
   */
  private onHover(): Hover | null {
    // Placeholder
    return {
      contents: {
        kind: 'markdown',
        value: 'CRMScript symbol information (implementation pending)',
      },
    };
  }

  /**
   * Definition handler (placeholder)
   */
  private onDefinition(): Location | null {
    // Placeholder
    return null;
  }

  /**
   * Document symbol handler (placeholder)
   */
  private onDocumentSymbol(): DocumentSymbol[] {
    // Placeholder
    return [];
  }

  /**
   * Semantic tokens handler
   */
  private onSemanticTokens(params: { textDocument: { uri: string } }): SemanticTokens {
    const document = this.documents.get(params.textDocument.uri);
    if (!document) {
      return { data: [] };
    }
    return getSemanticTokens(document);
  }

  /**
   * Start listening on the connection
   */
  public listen(): void {
    this.connection.listen();
  }

  /**
   * Check if server is initialized
   */
  public isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Get connection for testing
   */
  public getConnection(): Connection {
    return this.connection;
  }

  /**
   * Get document cache for testing
   */
  public getDocumentCache(): DocumentCache<SourceDocument> {
    return this.documentCache;
  }

  /**
   * Get API cache for testing
   */
  public getApiCache(): ApiReferenceCache {
    return this.apiCache;
  }

  /**
   * Get config for testing
   */
  public getConfig(): ConfigManager {
    return this.config;
  }
}

/**
 * Create and start the language server
 */
export function startServer(): CRMScriptLanguageServer {
  const server = new CRMScriptLanguageServer();
  server.listen();
  return server;
}

// Start server if running as main module
if (require.main === module) {
  startServer();
}

