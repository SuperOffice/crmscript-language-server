import * as path from 'path';
import { workspace, ExtensionContext } from 'vscode';
import {
  LanguageClient,
  LanguageClientOptions,
  ServerOptions,
  TransportKind
} from 'vscode-languageclient/node';

let client: LanguageClient;

export function activate(context: ExtensionContext) {
  // Path to the language server module (relative to extension root)
  const serverModule = context.asAbsolutePath(
    path.join('..', 'dist', 'src', 'lsp', 'server.js')
  );

  // Working directory should be the language server root (one level up from extension)
  const serverWorkingDir = context.asAbsolutePath('..');

  // Debug options for the server (enable debugging on port 6009)
  const debugOptions = { execArgv: ['--nolazy', '--inspect=6009'] };

  // Server options: how to run the language server
  const serverOptions: ServerOptions = {
    run: { 
      module: serverModule, 
      transport: TransportKind.ipc,
      options: { cwd: serverWorkingDir }
    },
    debug: {
      module: serverModule,
      transport: TransportKind.ipc,
      options: { ...debugOptions, cwd: serverWorkingDir }
    }
  };

  // Client options: document selector and synchronization settings
  const clientOptions: LanguageClientOptions = {
    // Register for CRMScript documents
    documentSelector: [{ scheme: 'file', language: 'crmscript' }],
    
    // Synchronize file events and configuration
    synchronize: {
      // Notify server about file changes to .crmscript and .crm files
      fileEvents: workspace.createFileSystemWatcher('**/*.{crmscript,crm}'),
      // Synchronize the 'crmscript' configuration section
      configurationSection: 'crmscript'
    }
  };

  // Create and start the language client
  client = new LanguageClient(
    'crmscriptLanguageServer',
    'CRMScript Language Server',
    serverOptions,
    clientOptions
  );

  // Start the client (also starts the server)
  client.start();
}

export function deactivate(): Thenable<void> | undefined {
  if (!client) {
    return undefined;
  }
  return client.stop();
}
