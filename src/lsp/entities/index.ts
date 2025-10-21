/**
 * LSP Entities Module
 * 
 * Exports all LSP entity classes and types for use in handlers.
 */

export {
  CompletionEntry,
  CompletionPriority,
  CompletionItemData
} from './completion-entry';

export {
  SemanticTokenEncoder,
  SemanticTokenType,
  SemanticTokenModifier,
  TokenInfo
} from './semantic-token';

export {
  ApiMethod,
  ApiParameter,
  ApiReferenceCache
} from './api-method';
