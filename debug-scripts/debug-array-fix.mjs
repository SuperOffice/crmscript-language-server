// Quick test to verify array type extraction fix
import { CRMParser } from '../dist/parser/parser.js';
import { CRMLexer } from '../dist/parser/tokens.js';
import { ScopeBuilder } from './dist/semantic/scope-builder.js';

// Test string array declaration
const code = 'String[] strings;';
console.log('Testing code:', code);

const lexResult = CRMLexer.tokenize(code);
console.log('Lex errors:', lexResult.errors);

const parser = new CRMParser();
parser.input = lexResult.tokens;
const cst = parser.program();
console.log('Parse errors:', parser.errors);

const scopeBuilder = new ScopeBuilder();
const symbolTable = scopeBuilder.buildScope(cst);

// Check what type was extracted for 'strings' variable
const stringsSymbol = symbolTable.lookup('strings');
console.log('Symbol for "strings":', stringsSymbol);
console.log('Type extracted:', stringsSymbol?.type);