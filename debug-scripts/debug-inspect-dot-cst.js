const { parse } = require('../dist/src/parser/parser.js');
const { CRMLexer } = require('../dist/src/parser/tokens.js');

function inspectDotAssignment() {
  const content = `emp.age = 25;`;
  console.log('Parsing:', content);
  
  const lexResult = CRMLexer.tokenize(content);
  console.log('Tokens:', lexResult.tokens.map(t => `${t.tokenType.name}(${t.image})`));
  
  const cst = parse(lexResult.tokens);
  console.log('CST:', JSON.stringify(cst, null, 2));
}

inspectDotAssignment();