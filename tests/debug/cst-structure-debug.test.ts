import { CRMParser } from '../../src/parser/parser';
import { CRMLexer } from '../../src/parser/tokens';

describe('CST structure debug', () => {
  it('should show CST structure for Bool assignment', () => {
    const code = 'Bool isActive = true;';
    
    const lexResult = CRMLexer.tokenize(code);
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    // Log the full CST structure to understand how it's organized
    console.log('Full CST:', JSON.stringify(cst, null, 2));
  });

  it('should show CST structure for Float assignment', () => {
    const code = 'Float percentage = 99.3;';
    
    const lexResult = CRMLexer.tokenize(code);
    const parser = new CRMParser();
    parser.input = lexResult.tokens;
    const cst = parser.program();
    
    // Log the full CST structure to understand how it's organized
    console.log('Full CST:', JSON.stringify(cst, null, 2));
  });
});