import { parseCRMScript } from '../src/parser/parser';
import * as fs from 'fs';

const code = fs.readFileSync('test-for-loop.crmscript', 'utf8');
const { cst, errors, tokens } = parseCRMScript(code);

console.log('Errors:', errors);
console.log('Token count:', tokens.length);

function dumpCST(node: any, indent = 0): void {
  if (!node) return;
  const spaces = ' '.repeat(indent);
  if (node.name) {
    console.log(`${spaces}Node: ${node.name}`);
    if (node.children) {
      const childKeys = Object.keys(node.children);
      console.log(`${spaces}  children keys: [${childKeys.join(', ')}]`);
      for (const key of childKeys) {
        const children = node.children[key];
        if (Array.isArray(children)) {
          for (const child of children) {
            dumpCST(child, indent + 4);
          }
        }
      }
    }
  } else {
    // Token
    if (node.tokenType && node.image) {
      console.log(`${spaces}Token: ${node.tokenType.name} = "${node.image}"`);
    }
  }
}

console.log('\n=== CST Structure ===');
dumpCST(cst);
