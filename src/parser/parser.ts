import { CstParser, IToken } from 'chevrotain';
import { 
  allTokens, Identifier, Return, If, Else, While, For, Foreach, Struct, In, 
  LParen, RParen, LCurly, RCurly, Semi, Comma, Assign, NumberLiteral, StringLiteral, 
  Dot, Hash, Include, True, False, Not, Plus, Minus, Mult, Div, Mod,
  EqEq, NotEq, Gt, Gte, Lt, Lte, PlusAssign, MinusAssign, MultAssign, DivAssign,
  Increment, Decrement, LBracket, RBracket
} from './tokens.js';

class CRMParser extends CstParser {
  constructor() {
    super(allTokens, { recoveryEnabled: true });
    this.performSelfAnalysis();
  }

  public program = this.RULE('program', () => {
    this.MANY(() => {
      this.SUBRULE(this.statement);
    });
  });

  private statement = this.RULE('statement', () => {
    this.OR([
      { ALT: () => this.SUBRULE(this.returnStmt) },
      { ALT: () => this.SUBRULE(this.structDefinition) },
      // Function definition: type identifier(...) - needs lookahead for (
      // But type can have array brackets: Integer[] foo(...)
      { ALT: () => this.SUBRULE(this.functionDefinition), GATE: () => {
        // Pattern: Identifier (name) Identifier (LBracket RBracket)* LParen
        // Check if we have two identifiers OR type with brackets before the lparen
        if (this.LA(1).tokenType !== Identifier) return false;
        let idx = 2;
        // Skip array dimension brackets
        while (this.LA(idx).tokenType === LBracket) {
          idx++; // skip [
          if (this.LA(idx).tokenType === NumberLiteral) idx++; // skip optional size
          if (this.LA(idx).tokenType !== RBracket) return false;
          idx++; // skip ]
        }
        // Now should be identifier for variable/function name
        if (this.LA(idx).tokenType !== Identifier) return false;
        idx++;
        // Next should be LParen for function
        return this.LA(idx).tokenType === LParen;
      }},
      // Variable declaration: type identifier ... - needs two identifiers or type with brackets
      { ALT: () => this.SUBRULE(this.variableDeclaration), GATE: () => {
        if (this.LA(1).tokenType !== Identifier) return false;
        let idx = 2;
        // Skip array dimension brackets
        while (this.LA(idx).tokenType === LBracket) {
          idx++; // [
          if (this.LA(idx).tokenType === NumberLiteral) idx++; // optional size
          if (this.LA(idx).tokenType !== RBracket) return false;
          idx++; // ]
        }
        // Next should be identifier (variable name)
        return this.LA(idx).tokenType === Identifier;
      }},
      { ALT: () => this.SUBRULE(this.flowControl) },
      { ALT: () => this.SUBRULE(this.preCompileStatement) },
      { ALT: () => this.SUBRULE(this.includeStatement) },
      { ALT: () => { 
        this.SUBRULE(this.returnable);
        this.CONSUME1(Semi);
      } },
      { ALT: () => this.CONSUME2(Semi) }
    ]);
  });

  private returnStmt = this.RULE('returnStmt', () => {
    this.CONSUME(Return);
    this.OPTION(() => this.SUBRULE(this.returnable));
    this.CONSUME(Semi);
  });

  private preCompileStatement = this.RULE('preCompileStatement', () => {
    this.CONSUME(Hash);
    // Accept keywords like 'include' or identifiers for directive names
    this.OR([
      { ALT: () => this.CONSUME(Include) },
      { ALT: () => this.CONSUME(Identifier) }
    ]);
    this.CONSUME(LParen);
    this.OPTION(() => this.CONSUME(StringLiteral)); // Accept string literal directly (like #include("file"))
    this.CONSUME(RParen);
    this.CONSUME(Semi);
  });

  private includeStatement = this.RULE('includeStatement', () => {
    this.CONSUME(Include);
    this.CONSUME(StringLiteral);
    this.CONSUME(Semi);
  });

  private functionDefinition = this.RULE('functionDefinition', () => {
    this.SUBRULE(this.type);
    this.CONSUME(Identifier);
    this.CONSUME(LParen);
    this.OPTION(() => this.SUBRULE(this.parametersDefinition));
    this.CONSUME(RParen);
    this.SUBRULE(this.block);
  });

  private parametersDefinition = this.RULE('parametersDefinition', () => {
    this.SUBRULE(this.singleParameterDef);
    this.MANY(() => {
      this.CONSUME(Comma);
      this.SUBRULE2(this.singleParameterDef);
    });
  });

  private singleParameterDef = this.RULE('singleParameterDef', () => {
    this.SUBRULE(this.type);
    this.CONSUME(Identifier);
  });

  private variableDeclaration = this.RULE('variableDeclaration', () => {
    this.SUBRULE(this.type);
    this.CONSUME(Identifier);
    this.OPTION(() => {
      this.CONSUME(Assign);
      this.SUBRULE(this.returnable);
    });
    this.CONSUME(Semi);
  });

  private type = this.RULE('type', () => {
    this.CONSUME(Identifier); // ejscript type name
    this.MANY(() => this.SUBRULE(this.arrayDimension));
  });

  private arrayDimension = this.RULE('arrayDimension', () => {
    this.CONSUME(LBracket);
    this.OPTION(() => this.CONSUME(NumberLiteral));
    this.CONSUME(RBracket);
  });

  private flowControl = this.RULE('flowControl', () => {
    this.OR([
      { ALT: () => this.SUBRULE(this.ifStmt) },
      { ALT: () => this.SUBRULE(this.whileStmt) },
      { ALT: () => this.SUBRULE(this.forStmt) },
      { ALT: () => this.SUBRULE(this.foreachStmt) }
    ]);
  });

  private ifStmt = this.RULE('ifStmt', () => {
    this.CONSUME(If);
    this.CONSUME(LParen);
    this.SUBRULE(this.returnable);
    this.CONSUME(RParen);
    this.SUBRULE(this.block);
    this.OPTION(() => {
      this.CONSUME(Else);
      this.SUBRULE2(this.block);
    });
  });

  private whileStmt = this.RULE('whileStmt', () => {
    this.CONSUME(While);
    this.CONSUME(LParen);
    this.SUBRULE(this.returnable);
    this.CONSUME(RParen);
    this.SUBRULE(this.block);
  });

  private forStmt = this.RULE('forStmt', () => {
    this.CONSUME(For);
    this.CONSUME(LParen);
    // Initialization: optional statement (assignment or variable declaration) OR expression
    this.OPTION(() => {
      this.OR([
        // Variable declaration: type identifier ... - needs two identifiers or type with brackets
        { ALT: () => this.SUBRULE(this.variableDeclaration), GATE: () => {
          if (this.LA(1).tokenType !== Identifier) return false;
          let idx = 2;
          // Skip array dimension brackets
          while (this.LA(idx).tokenType === LBracket) {
            idx++; // [
            if (this.LA(idx).tokenType === NumberLiteral) idx++; // optional size
            if (this.LA(idx).tokenType !== RBracket) return false;
            idx++; // ]
          }
          // Next should be identifier (variable name)
          return this.LA(idx).tokenType === Identifier;
        }},
        { ALT: () => this.SUBRULE(this.returnable) }
      ]);
    });
    this.CONSUME(Semi);
    this.SUBRULE2(this.returnable);
    this.CONSUME2(Semi);
    this.OPTION2(() => this.SUBRULE3(this.returnable));
    this.CONSUME(RParen);
    this.SUBRULE(this.block);
  });

  private foreachStmt = this.RULE('foreachStmt', () => {
    this.CONSUME(Foreach);
    this.CONSUME(LParen);
    // <type> <identifier> 'in' <variable reference>
    this.SUBRULE(this.type);
    this.CONSUME(Identifier);
    this.CONSUME(In);
    this.CONSUME2(Identifier); // variable reference
    this.CONSUME(RParen);
    this.SUBRULE(this.block);
  });

  private structDefinition = this.RULE('structDefinition', () => {
    this.CONSUME(Struct);
    // Optional struct name: allow 'struct Point { ... }' as well as anonymous struct
    this.OPTION(() => this.CONSUME(Identifier));
    this.CONSUME(LCurly);
    this.MANY(() => {
      this.OR([
        // Function definition in struct: type identifier(...) 
        { ALT: () => this.SUBRULE(this.functionDefinition), GATE: () => {
          if (this.LA(1).tokenType !== Identifier) return false;
          let idx = 2;
          // Skip array brackets
          while (this.LA(idx).tokenType === LBracket) {
            idx++;
            if (this.LA(idx).tokenType === NumberLiteral) idx++;
            if (this.LA(idx).tokenType !== RBracket) return false;
            idx++;
          }
          if (this.LA(idx).tokenType !== Identifier) return false;
          idx++;
          return this.LA(idx).tokenType === LParen;
        }},
        // Variable declaration in struct: type identifier ...
        { ALT: () => this.SUBRULE(this.variableDeclaration) }
      ]);
    });
    this.CONSUME(RCurly);
    this.CONSUME1(Semi);
  });

  private block = this.RULE('block', () => {
    this.OR([
      { ALT: () => this.SUBRULE(this.statement) },
      { ALT: () => {
        this.CONSUME(LCurly);
        this.MANY(() => this.SUBRULE2(this.statement));
        this.CONSUME(RCurly);
      } }
    ]);
  });

  // Returnable: assignment | function call | variable reference | literal | expression with operators
  private returnable = this.RULE('returnable', () => {
    this.SUBRULE(this.logicalOrExpression);
  });

  // Operator precedence from low to high
  private logicalOrExpression = this.RULE('logicalOrExpression', () => {
    this.SUBRULE(this.logicalAndExpression);
    // CRMScript may not have || && but handle comparisons
  });

  private logicalAndExpression = this.RULE('logicalAndExpression', () => {
    this.SUBRULE(this.equalityExpression);
  });

  private equalityExpression = this.RULE('equalityExpression', () => {
    this.SUBRULE(this.relationalExpression);
    this.MANY(() => {
      this.OR([
        { ALT: () => this.CONSUME(EqEq) },
        { ALT: () => this.CONSUME(NotEq) }
      ]);
      this.SUBRULE2(this.relationalExpression);
    });
  });

  private relationalExpression = this.RULE('relationalExpression', () => {
    this.SUBRULE(this.additiveExpression);
    this.MANY(() => {
      this.OR([
        { ALT: () => this.CONSUME(Gt) },
        { ALT: () => this.CONSUME(Gte) },
        { ALT: () => this.CONSUME(Lt) },
        { ALT: () => this.CONSUME(Lte) }
      ]);
      this.SUBRULE2(this.additiveExpression);
    });
  });

  private additiveExpression = this.RULE('additiveExpression', () => {
    this.SUBRULE(this.multiplicativeExpression);
    this.MANY(() => {
      this.OR([
        { ALT: () => this.CONSUME(Plus) },
        { ALT: () => this.CONSUME(Minus) }
      ]);
      this.SUBRULE2(this.multiplicativeExpression);
    });
  });

  private multiplicativeExpression = this.RULE('multiplicativeExpression', () => {
    this.SUBRULE(this.unaryExpression);
    this.MANY(() => {
      this.OR([
        { ALT: () => this.CONSUME(Mult) },
        { ALT: () => this.CONSUME(Div) },
        { ALT: () => this.CONSUME(Mod) }
      ]);
      this.SUBRULE2(this.unaryExpression);
    });
  });

  private unaryExpression = this.RULE('unaryExpression', () => {
    this.OR([
      { ALT: () => {
        this.CONSUME(Not);
        this.SUBRULE(this.unaryExpression);
      } },
      { ALT: () => this.SUBRULE(this.primaryExpression) }
    ]);
  });

  private primaryExpression = this.RULE('primaryExpression', () => {
    this.OR([
      { ALT: () => this.CONSUME(StringLiteral) },
      { ALT: () => this.CONSUME(NumberLiteral) },
      { ALT: () => this.CONSUME(True) },
      { ALT: () => this.CONSUME(False) },
      { ALT: () => {
        this.CONSUME(LParen);
        this.SUBRULE(this.returnable);
        this.CONSUME(RParen);
      } },
      { ALT: () => this.SUBRULE(this.variableOrFunctionCall) }
    ]);
    // Postfix: dot statement, array access, postfix operators
    this.MANY(() => {
      this.OR2([
        { ALT: () => this.SUBRULE(this.dotStatement) },
        { ALT: () => {
          this.CONSUME(LBracket);
          this.SUBRULE2(this.returnable);
          this.CONSUME(RBracket);
        } },
        { ALT: () => this.CONSUME(Increment) },
        { ALT: () => this.CONSUME(Decrement) }
      ]);
    });
  });

  private variableOrFunctionCall = this.RULE('variableOrFunctionCall', () => {
    this.CONSUME(Identifier);
    this.OPTION(() => {
      // Check if followed by assignment operators
      this.OR([
        { ALT: () => {
          this.CONSUME(Assign);
          this.SUBRULE(this.returnable);
        } },
        { ALT: () => {
          this.CONSUME(PlusAssign);
          this.SUBRULE2(this.returnable);
        } },
        { ALT: () => {
          this.CONSUME(MinusAssign);
          this.SUBRULE3(this.returnable);
        } },
        { ALT: () => {
          this.CONSUME(MultAssign);
          this.SUBRULE4(this.returnable);
        } },
        { ALT: () => {
          this.CONSUME(DivAssign);
          this.SUBRULE5(this.returnable);
        } },
        { ALT: () => {
          // Function call
          this.CONSUME(LParen);
          this.OPTION2(() => this.SUBRULE(this.parameters));
          this.CONSUME(RParen);
        } }
      ]);
    });
  });

  private dotStatement = this.RULE('dotStatement', () => {
    this.CONSUME(Dot);
    this.SUBRULE(this.variableOrFunctionCall);
  });

  private parameters = this.RULE('parameters', () => {
    this.SUBRULE(this.returnable);
    this.MANY(() => {
      this.CONSUME(Comma);
      this.SUBRULE2(this.returnable);
    });
  });
}

// Export the class for testing and direct instantiation
export { CRMParser };

export const parserInstance = new CRMParser();
export const parse = (tokens: IToken[]) => {
  parserInstance.input = tokens;
  return parserInstance.program();
};
