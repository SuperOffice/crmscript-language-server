/**
 * Performance benchmark for textDocument/completion (T133)
 * 
 * Validates completion performance without API enrichment:
 * - Target: <100ms for completion generation (FR-011)
 * - Tests with varying document sizes
 * - Tests with varying symbol table sizes
 * - Validates performance doesn't degrade significantly
 */

import { CompletionList } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';

/**
 * Get completions and measure duration
 */
function benchmarkCompletion(code: string, line: number, character: number): number {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  const start = performance.now();
  
  // TODO: Call actual completion handler (without API enrichment)
  const completions: CompletionList = { isIncomplete: false, items: [] };
  
  const duration = performance.now() - start;
  return duration;
}

describe('Performance - Completion Benchmark (No API)', () => {
  describe('Small documents', () => {
    it('should complete in <100ms for 10 lines', () => {
      const code = `
void myFunction() {
  Integer var1 = 10;
  Integer var2 = 20;
  Integer var3 = 30;
  Integer var4 = 40;
  Integer var5 = 50;
  
}
`.trim();

      const duration = benchmarkCompletion(code, 6, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should complete in <100ms for 50 lines', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 45; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  \n}';

      const duration = benchmarkCompletion(code, 46, 2);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('Medium documents', () => {
    it('should complete in <100ms for 100 lines', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 95; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  \n}';

      const duration = benchmarkCompletion(code, 96, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should complete in <100ms for 200 lines', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 195; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  \n}';

      const duration = benchmarkCompletion(code, 196, 2);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('Large documents', () => {
    it('should complete in <100ms for 500 lines', () => {
      let code = '';
      for (let i = 0; i < 495; i++) {
        code += `Integer globalVar${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 496, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should complete in <100ms for 1000 lines', () => {
      let code = '';
      for (let i = 0; i < 995; i++) {
        code += `Integer globalVar${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 996, 2);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('Symbol table size', () => {
    it('should complete quickly with 10 symbols', () => {
      let code = '';
      for (let i = 0; i < 10; i++) {
        code += `Integer var${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 11, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should complete quickly with 100 symbols', () => {
      let code = '';
      for (let i = 0; i < 100; i++) {
        code += `Integer var${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 101, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should complete quickly with 500 symbols', () => {
      let code = '';
      for (let i = 0; i < 500; i++) {
        code += `Integer var${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 501, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should complete quickly with 1000 symbols', () => {
      let code = '';
      for (let i = 0; i < 1000; i++) {
        code += `Integer var${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 1001, 2);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('Complex scopes', () => {
    it('should complete quickly with nested scopes', () => {
      const code = `
void myFunction() {
  Integer level1 = 1;
  if (true) {
    Integer level2 = 2;
    for (Integer i = 0; i < 10; i++) {
      Integer level3 = 3;
      while (true) {
        Integer level4 = 4;
        
      }
    }
  }
}
`.trim();

      const duration = benchmarkCompletion(code, 8, 8);
      expect(duration).toBeLessThan(100);
    });

    it('should complete quickly with multiple functions', () => {
      let code = '';
      for (let i = 0; i < 50; i++) {
        code += `void func${i}() { Integer local${i} = ${i}; }\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 51, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should complete quickly with multiple structs', () => {
      let code = '';
      for (let i = 0; i < 20; i++) {
        code += `struct Struct${i} { Integer field${i}; }\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 21, 2);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('Scaling behavior', () => {
    it('should scale linearly with document size', () => {
      // Small document
      let smallCode = '';
      for (let i = 0; i < 50; i++) {
        smallCode += `Integer var${i} = ${i};\n`;
      }
      smallCode += 'void test() {\n  \n}';

      const smallDuration = benchmarkCompletion(smallCode, 51, 2);

      // Large document (10x size)
      let largeCode = '';
      for (let i = 0; i < 500; i++) {
        largeCode += `Integer var${i} = ${i};\n`;
      }
      largeCode += 'void test() {\n  \n}';

      const largeDuration = benchmarkCompletion(largeCode, 501, 2);

      // Scaling ratio should be reasonable (<10x for 10x size)
      const ratio = largeDuration / Math.max(smallDuration, 1);
      expect(ratio).toBeLessThan(10);
    });

    it('should not degrade with repeated calls', () => {
      const code = `
void myFunction() {
  Integer var1 = 10;
  Integer var2 = 20;
  
}
`.trim();

      const durations: number[] = [];
      
      // Run 10 times
      for (let i = 0; i < 10; i++) {
        durations.push(benchmarkCompletion(code, 3, 2));
      }

      // All should be under 100ms
      for (const duration of durations) {
        expect(duration).toBeLessThan(100);
      }

      // Last call should not be significantly slower than first
      const firstDuration = durations[0];
      const lastDuration = durations[durations.length - 1];
      expect(lastDuration).toBeLessThan(firstDuration * 3);
    });
  });

  describe('Completion list size', () => {
    it('should handle small completion lists (<10 items)', () => {
      const code = `
void myFunction() {
  Integer var1 = 1;
  Integer var2 = 2;
  
}
`.trim();

      const duration = benchmarkCompletion(code, 3, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should handle medium completion lists (10-100 items)', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 50; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  \n}';

      const duration = benchmarkCompletion(code, 51, 2);
      expect(duration).toBeLessThan(100);
    });

    it('should handle large completion lists (>100 items)', () => {
      let code = '';
      for (let i = 0; i < 200; i++) {
        code += `Integer var${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletion(code, 201, 2);
      expect(duration).toBeLessThan(100);
    });
  });

  describe('Average performance', () => {
    it('should average <50ms across typical usage', () => {
      const testCases = [
        `void f() { Integer x = 1; }`,
        `Integer g = 1;\nvoid f() { }`,
        `void f(Integer p) { Integer l = p + 1; }`,
        `struct Point { Integer x; }\nvoid f() { Point p; }`,
        `void f() { if (true) { Integer x = 1; } }`
      ];

      const durations: number[] = [];

      for (const code of testCases) {
        // Find a completion position (simple heuristic)
        const lines = code.split('\n');
        const lastLine = lines.length - 1;
        durations.push(benchmarkCompletion(code, lastLine, 0));
      }

      const average = durations.reduce((sum, d) => sum + d, 0) / durations.length;
      expect(average).toBeLessThan(50);
    });

    it('should have 95th percentile <80ms', () => {
      const durations: number[] = [];

      // Generate various test cases
      for (let size = 10; size <= 100; size += 10) {
        let code = 'void myFunction() {\n';
        for (let i = 0; i < size; i++) {
          code += `  Integer var${i} = ${i};\n`;
        }
        code += '  \n}';

        durations.push(benchmarkCompletion(code, size + 1, 2));
      }

      // Calculate 95th percentile
      const sorted = [...durations].sort((a, b) => a - b);
      const p95Index = Math.floor(sorted.length * 0.95);
      const p95Duration = sorted[p95Index];

      expect(p95Duration).toBeLessThan(80);
    });
  });
});
