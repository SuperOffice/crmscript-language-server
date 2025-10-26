import { createToken, Lexer } from 'chevrotain';

// Comments (must come before operators to avoid conflict with //)
export const BlockComment = createToken({ name: 'BlockComment', pattern: /\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//, line_breaks: true, group: 'comments' });
export const LineComment = createToken({ name: 'LineComment', pattern: /\/\/[^\r\n]*/, line_breaks: false, group: 'comments' });

// Basic tokens derived from grammar definitions.
export const WhiteSpace = createToken({ name: 'WhiteSpace', pattern: /[ \t\r\n]+/, group: Lexer.SKIPPED });
export const Include = createToken({ name: 'Include', pattern: /include\b/ });
export const Struct = createToken({ name: 'Struct', pattern: /struct\b/ });
export const In = createToken({ name: 'In', pattern: /in\b/ });
export const Foreach = createToken({ name: 'Foreach', pattern: /foreach\b/ });
export const For = createToken({ name: 'For', pattern: /for\b/ });
export const While = createToken({ name: 'While', pattern: /while\b/ });
export const If = createToken({ name: 'If', pattern: /if\b/ });
export const Else = createToken({ name: 'Else', pattern: /else\b/ });
export const Return = createToken({ name: 'Return', pattern: /return\b/ });
export const True = createToken({ name: 'True', pattern: /true\b/ });
export const False = createToken({ name: 'False', pattern: /false\b/ });
export const Hash = createToken({ name: 'Hash', pattern: /#/ });
export const Break = createToken({ name: 'Break', pattern: /break\b/ });
export const Continue = createToken({ name: 'Continue', pattern: /continue\b/ });

// Logical operators
export const LogicalAnd = createToken({ name: 'LogicalAnd', pattern: /&&/ });
export const LogicalOr = createToken({ name: 'LogicalOr', pattern: /\|\|/ });

// Operators
export const PlusAssign = createToken({ name: 'PlusAssign', pattern: /\+=/ });
export const MinusAssign = createToken({ name: 'MinusAssign', pattern: /-=/ });
export const MultAssign = createToken({ name: 'MultAssign', pattern: /\*=/ });
export const DivAssign = createToken({ name: 'DivAssign', pattern: /\/=/ });
export const EqEq = createToken({ name: 'EqEq', pattern: /==/ });
export const NotEq = createToken({ name: 'NotEq', pattern: /!=/ });
export const Gte = createToken({ name: 'Gte', pattern: />=/ });
export const Lte = createToken({ name: 'Lte', pattern: /<=/ });
export const Plus = createToken({ name: 'Plus', pattern: /\+/ });
export const Minus = createToken({ name: 'Minus', pattern: /-/ });
export const Mult = createToken({ name: 'Mult', pattern: /\*/ });
export const Div = createToken({ name: 'Div', pattern: /\// });
export const Mod = createToken({ name: 'Mod', pattern: /%/ });
export const Gt = createToken({ name: 'Gt', pattern: />/ });
export const Lt = createToken({ name: 'Lt', pattern: /</ });
export const Assign = createToken({ name: 'Assign', pattern: /=/ });
export const Not = createToken({ name: 'Not', pattern: /!/ });
export const Increment = createToken({ name: 'Increment', pattern: /\+\+/ });
export const Decrement = createToken({ name: 'Decrement', pattern: /--/ });

// Delimiters
export const LParen = createToken({ name: 'LParen', pattern: /\(/ });
export const RParen = createToken({ name: 'RParen', pattern: /\)/ });
export const LCurly = createToken({ name: 'LCurly', pattern: /\{/ });
export const RCurly = createToken({ name: 'RCurly', pattern: /\}/ });
export const LBracket = createToken({ name: 'LBracket', pattern: /\[/ });
export const RBracket = createToken({ name: 'RBracket', pattern: /\]/ });
export const Dot = createToken({ name: 'Dot', pattern: /\./ });
export const Comma = createToken({ name: 'Comma', pattern: /,/ });
export const Semi = createToken({ name: 'Semi', pattern: /;/ });
export const StringLiteral = createToken({ name: 'StringLiteral', pattern: /("[^"]*"|'[^']*')/ });
export const NumberLiteral = createToken({ name: 'NumberLiteral', pattern: /[0-9]+(\.[0-9]*)?/ });

export const Identifier = createToken({ name: 'Identifier', pattern: /[A-Za-z_][A-Za-z0-9_]*/ });

// Order matters: longer patterns first, whitespace skipped
export const allTokens = [
  WhiteSpace,
  // comments must come before operators (before Div)
  BlockComment,
  LineComment,
  // keywords
  Include, Struct, In, Foreach, For, While, If, Else, Return, Break, Continue, True, False, Hash,
  // postfix operators must appear before plus/minus
  Increment, Decrement,
  // compound operators and logical operators
  PlusAssign, MinusAssign, MultAssign, DivAssign,
  EqEq, NotEq, Gte, Lte,
  LogicalAnd, LogicalOr,
  Plus, Minus, Mult, Div, Mod,
  Gt, Lt,
  Not,
  Assign,
  // delimiters
  LParen, RParen, LCurly, RCurly,
  LBracket, RBracket, Dot, Comma, Semi,
  StringLiteral, NumberLiteral,
  Identifier
];

export const CRMLexer = new Lexer(allTokens);
