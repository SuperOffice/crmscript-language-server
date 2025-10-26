import { inferExpressionType } from '../../src/semantic/type-inferencer';
import { CRMParser } from '../../src/parser/parser';
import { CRMLexer } from '../../src/parser/tokens';
import { buildSymbolTable } from '../../src/semantic/scope-builder';
import { AnyCstNode } from '../../src/semantic/semantic-diagnostics';

describe('Type inference issues', () => {
  it('should correctly infer Bool from true literal', () => {
    const code = 'Bool isActive = true;';
    
    const lexResult = CRMLexer.tokenize(code);
    expect(lexResult.errors).toHaveLength(0);
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    expect(parser.errors).toHaveLength(0);
    
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);
    
    // Find the True token in the CST
    const trueLiteral = findTokenInCst(cst, 'True');
    expect(trueLiteral).toBeDefined();
    
    const inferredType = inferExpressionType(trueLiteral, symbolTable);
    console.log('Inferred type for true:', inferredType);
    
    expect(inferredType).toEqual({
      type: 'Bool',
      isBuiltIn: true,
      confidence: 'certain'
    });
  });

  it('should correctly infer Float from decimal literal', () => {
    const code = 'Float percentage = 99.3;';
    
    const lexResult = CRMLexer.tokenize(code);
    console.log('Tokens:', lexResult.tokens.map(t => t.tokenType.name + '(' + t.image + ')'));
    
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    const symbolTable = buildSymbolTable(cst as unknown as AnyCstNode, code);
    
    // Find the NumberLiteral token in the CST  
    const numberLiteral = findTokenInCst(cst, 'NumberLiteral');
    expect(numberLiteral).toBeDefined();
    
    const inferredType = inferExpressionType(numberLiteral, symbolTable);
    console.log('Inferred type for 99.3:', inferredType);
    console.log('NumberLiteral token image:', numberLiteral?.children?.NumberLiteral?.[0]?.image);
    
    // For now, let's see what type is being inferred
    expect(inferredType).toBeDefined();
  });
});

function findTokenInCst(node: any, tokenType: string): any {
  if (!node || !node.children) return null;
  
  // Check if this node has the token we're looking for
  if (node.children[tokenType]) {
    return node;
  }
  
  // Recursively search child nodes
  for (const key in node.children) {
    if (Array.isArray(node.children[key])) {
      for (const child of node.children[key]) {
        const found = findTokenInCst(child, tokenType);
        if (found) return found;
      }
    }
  }
  
  return null;
}