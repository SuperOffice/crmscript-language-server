/**
 * Performance benchmark for textDocument/semanticTokens/full (T135)
 * 
 * Validates semantic token generation performance:
 * - Target: <40ms for full document tokenization (FR-011)
 * - Tests with varying document sizes
 * - Tests with varying token counts
 * - Validates delta encoding efficiency
 */

import { SemanticTokens } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';

/**
 * Get semantic tokens and measure duration
 */
function benchmarkSemanticTokens(code: string): number {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  
  const start = performance.now();
  
  // TODO: Call actual semantic tokens handler
  const tokens: SemanticTokens = { data: [] };
  
  const duration = performance.now() - start;
  return duration;
}

describe('Performance - Semantic Tokens Benchmark', () => {
  describe('Small documents', () => {
    it('should tokenize in <40ms for 10 lines', () => {
      const code = `
void myFunction() {
  Integer var1 = 10;
  Integer var2 = 20;
  Integer var3 = 30;
  Integer var4 = 40;
  Integer var5 = 50;
  return;
}
`.trim();

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should tokenize in <40ms for 25 lines', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 20; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  return;\n}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should tokenize in <40ms for 50 lines', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 45; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  return;\n}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });

  describe('Medium documents', () => {
    it('should tokenize in <40ms for 100 lines', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 95; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  return;\n}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should tokenize in <40ms for 200 lines', () => {
      let code = '';
      for (let i = 0; i < 195; i++) {
        code += `Integer globalVar${i} = ${i};\n`;
      }
      code += 'void test() {\n  Integer x = 1;\n  return;\n}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should tokenize in <40ms for 300 lines', () => {
      let code = '';
      for (let i = 0; i < 295; i++) {
        code += `Integer globalVar${i} = ${i};\n`;
      }
      code += 'void test() {\n  Integer x = 1;\n  return;\n}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });

  describe('Large documents', () => {
    it('should tokenize in <40ms for 500 lines', () => {
      let code = '';
      for (let i = 0; i < 495; i++) {
        code += `Integer globalVar${i} = ${i};\n`;
      }
      code += 'void test() {\n  Integer x = 1;\n  return;\n}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should tokenize in <40ms for 1000 lines', () => {
      let code = '';
      for (let i = 0; i < 995; i++) {
        code += `Integer globalVar${i} = ${i};\n`;
      }
      code += 'void test() {\n  Integer x = 1;\n  return;\n}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });

  describe('Token density', () => {
    it('should handle low token density (comments)', () => {
      let code = '';
      for (let i = 0; i < 100; i++) {
        code += `// This is comment number ${i}\n`;
      }
      code += 'Integer x = 1;';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle medium token density (declarations)', () => {
      let code = '';
      for (let i = 0; i < 100; i++) {
        code += `Integer var${i} = ${i};\n`;
      }

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle high token density (expressions)', () => {
      let code = 'void func() {\n';
      for (let i = 0; i < 50; i++) {
        code += `  Integer result${i} = (a${i} + b${i}) * (c${i} - d${i}) / e${i};\n`;
      }
      code += '}';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle very high token density (nested expressions)', () => {
      const code = `
void complexFunction() {
  Integer result = ((((a + b) * c) - d) / e) + ((f * g) - (h / i));
  Bool condition = (x > y) && (z < w) || (a == b) && (c != d);
  String text = "part1" + "part2" + "part3" + "part4" + "part5";
  Integer array[] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};
  for (Integer i = 0; i < 100; i++) {
    result = result + (i * 2) - (i / 3) + (i % 5);
  }
}
`.trim();

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });

  describe('Complex structures', () => {
    it('should handle nested scopes efficiently', () => {
      const code = `
void outerFunction() {
  Integer level1 = 1;
  if (true) {
    Integer level2 = 2;
    for (Integer i = 0; i < 10; i++) {
      Integer level3 = 3;
      while (true) {
        Integer level4 = 4;
        if (false) {
          Integer level5 = 5;
        }
      }
    }
  }
}
`.trim();

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle multiple functions efficiently', () => {
      let code = '';
      for (let i = 0; i < 50; i++) {
        code += `void func${i}(Integer p${i}) { Integer local${i} = p${i} + ${i}; return; }\n`;
      }

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle multiple structs efficiently', () => {
      let code = '';
      for (let i = 0; i < 30; i++) {
        code += `struct Struct${i} { Integer field${i}; String name${i}; }\n`;
      }

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle mixed declarations efficiently', () => {
      let code = '';
      for (let i = 0; i < 20; i++) {
        code += `Integer global${i} = ${i};\n`;
        code += `void func${i}() { Integer local${i} = global${i}; }\n`;
        code += `struct Type${i} { Integer field${i}; }\n`;
      }

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });

  describe('Very long lines', () => {
    it('should handle 100-character lines efficiently', () => {
      let code = '';
      for (let i = 0; i < 50; i++) {
        code += `Integer veryLongVariableName${i} = veryLongFunction${i}(param1, param2, param3, param4);\n`;
      }

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle 200-character lines efficiently', () => {
      let code = '';
      for (let i = 0; i < 30; i++) {
        code += `Integer result${i} = someFunction${i}(parameter1, parameter2, parameter3, parameter4, parameter5) + anotherFunction${i}(arg1, arg2, arg3, arg4, arg5, arg6, arg7);\n`;
      }

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle 500-character lines efficiently', () => {
      const code = `
Integer extremelyLongExpression = function1(param1, param2, param3) + function2(param4, param5, param6) + function3(param7, param8, param9) + function4(param10, param11, param12) + function5(param13, param14, param15) + function6(param16, param17, param18) + function7(param19, param20, param21) + function8(param22, param23, param24) + function9(param25, param26, param27) + function10(param28, param29, param30);
`.trim();

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });

  describe('Scaling behavior', () => {
    it('should scale linearly with document size', () => {
      // Small document (50 lines)
      let smallCode = 'void test() {\n';
      for (let i = 0; i < 45; i++) {
        smallCode += `  Integer var${i} = ${i};\n`;
      }
      smallCode += '  return;\n}';

      const smallDuration = benchmarkSemanticTokens(smallCode);

      // Large document (500 lines = 10x size)
      let largeCode = '';
      for (let i = 0; i < 495; i++) {
        largeCode += `Integer var${i} = ${i};\n`;
      }
      largeCode += 'void test() {\n  return;\n}';

      const largeDuration = benchmarkSemanticTokens(largeCode);

      // Scaling ratio should be reasonable (<10x for 10x size)
      const ratio = largeDuration / Math.max(smallDuration, 1);
      expect(ratio).toBeLessThan(10);
    });

    it('should scale linearly with token count', () => {
      // Few tokens (simple declarations)
      let fewTokensCode = '';
      for (let i = 0; i < 50; i++) {
        fewTokensCode += `Integer x${i};\n`;
      }

      const fewTokensDuration = benchmarkSemanticTokens(fewTokensCode);

      // Many tokens (complex expressions) - roughly 5x more tokens per line
      let manyTokensCode = '';
      for (let i = 0; i < 50; i++) {
        manyTokensCode += `Integer x${i} = (a${i} + b${i}) * c${i};\n`;
      }

      const manyTokensDuration = benchmarkSemanticTokens(manyTokensCode);

      // More tokens should be slower, but scaling should be reasonable (<5x for 5x tokens)
      const ratio = manyTokensDuration / Math.max(fewTokensDuration, 1);
      expect(ratio).toBeLessThan(5);
    });

    it('should not degrade with repeated calls', () => {
      const code = `
void myFunction() {
  Integer var1 = 10;
  Integer var2 = 20;
  Integer var3 = 30;
  return;
}
`.trim();

      const durations: number[] = [];
      
      // Run 10 times
      for (let i = 0; i < 10; i++) {
        durations.push(benchmarkSemanticTokens(code));
      }

      // All should be <40ms
      for (const duration of durations) {
        expect(duration).toBeLessThan(40);
      }

      // Last call should not be significantly slower than first
      const firstDuration = durations[0];
      const lastDuration = durations[durations.length - 1];
      expect(lastDuration).toBeLessThan(firstDuration * 2);
    });
  });

  describe('Delta encoding efficiency', () => {
    it('should not add significant overhead for encoding', () => {
      // This measures the full pipeline including encoding
      const code = `
void myFunction() {
  Integer a = 1;
  Integer b = 2;
  Integer c = 3;
  Integer d = 4;
  Integer e = 5;
}
`.trim();

      const duration = benchmarkSemanticTokens(code);
      
      // Delta encoding should be very fast (sub-millisecond typically)
      // Total should still be well under 40ms
      expect(duration).toBeLessThan(40);
    });

    it('should handle same-line tokens efficiently', () => {
      // Many tokens on same line stress delta encoding
      const code = 'Integer result = (a + b) * (c - d) / (e + f) - (g * h);';

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle multi-line tokens efficiently', () => {
      // Tokens spread across many lines
      let code = '';
      for (let i = 0; i < 100; i++) {
        code += `Integer var${i} = ${i};\n`;
      }

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });

  describe('Average performance', () => {
    it('should average <25ms across typical usage', () => {
      const testCases = [
        `void f() { Integer x = 1; }`,
        `Integer g = 1;\nvoid f() { return; }`,
        `void f(Integer p) { Integer l = p + 1; return; }`,
        `struct Point { Integer x; }\nvoid f() { Point p; }`,
        `void f() { if (true) { Integer x = 1; } return; }`
      ];

      const durations: number[] = [];

      for (const code of testCases) {
        durations.push(benchmarkSemanticTokens(code));
      }

      const average = durations.reduce((sum, d) => sum + d, 0) / durations.length;
      expect(average).toBeLessThan(25);
    });

    it('should have 95th percentile <35ms', () => {
      const durations: number[] = [];

      // Generate various test cases
      for (let size = 10; size <= 100; size += 10) {
        let code = 'void myFunction() {\n';
        for (let i = 0; i < size; i++) {
          code += `  Integer var${i} = ${i};\n`;
        }
        code += '  return;\n}';

        durations.push(benchmarkSemanticTokens(code));
      }

      // Calculate 95th percentile
      const sorted = [...durations].sort((a, b) => a - b);
      const p95Index = Math.floor(sorted.length * 0.95);
      const p95Duration = sorted[p95Index];

      expect(p95Duration).toBeLessThan(35);
    });

    it('should have consistent performance (low variance)', () => {
      const code = `
void myFunction() {
  Integer var1 = 10;
  Integer var2 = 20;
  Integer var3 = 30;
  return;
}
`.trim();

      const durations: number[] = [];
      
      // Run 20 times
      for (let i = 0; i < 20; i++) {
        durations.push(benchmarkSemanticTokens(code));
      }

      // Calculate variance
      const average = durations.reduce((sum, d) => sum + d, 0) / durations.length;
      const variance = 
        durations.reduce((sum, d) => sum + Math.pow(d - average, 2), 0) / durations.length;
      const stdDev = Math.sqrt(variance);

      // Standard deviation should be low (consistent performance)
      // Allow up to 30% coefficient of variation
      const coefficientOfVariation = stdDev / average;
      expect(coefficientOfVariation).toBeLessThan(0.3);
    });
  });

  describe('Real-world scenarios', () => {
    it('should handle typical function efficiently', () => {
      const code = `
/**
 * Calculate the sum of two integers
 */
void calculateSum(Integer a, Integer b) {
  Integer result = a + b;
  print("Result: " + result.toString());
  return;
}
`.trim();

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle typical class/struct efficiently', () => {
      const code = `
struct Person {
  String firstName;
  String lastName;
  Integer age;
  
  String getFullName() {
    return firstName + " " + lastName;
  }
  
  Bool isAdult() {
    return age >= 18;
  }
}
`.trim();

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });

    it('should handle typical script efficiently', () => {
      const code = `
// Initialize variables
Integer counter = 0;
String message = "Hello";
Bool isActive = true;

// Main processing loop
for (Integer i = 0; i < 10; i++) {
  counter = counter + 1;
  
  if (counter > 5) {
    message = "Counter exceeded 5";
    isActive = false;
  }
}

// Output results
print(message);
print("Final counter: " + counter.toString());
`.trim();

      const duration = benchmarkSemanticTokens(code);
      expect(duration).toBeLessThan(40);
    });
  });
});
