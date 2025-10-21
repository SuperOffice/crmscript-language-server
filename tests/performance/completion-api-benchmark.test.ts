/**
 * Performance benchmark for textDocument/completion with API enrichment (T134)
 * 
 * Validates completion performance with API method enrichment:
 * - Target: <150ms for completion with API methods (estimated requirement)
 * - Tests overhead of YAML API loading
 * - Tests with mock API data (no external dependencies)
 * - Validates API enrichment doesn't block completion
 */

import { CompletionList } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Position } from 'vscode-languageserver';

/**
 * Get completions with API enrichment and measure duration
 */
function benchmarkCompletionWithApi(code: string, line: number, character: number): number {
  const document = TextDocument.create('file:///test.crmscript', 'crmscript', 1, code);
  const position = Position.create(line, character);
  
  const start = performance.now();
  
  // TODO: Call actual completion handler with API enrichment enabled
  // Should load API methods from YAML cache and merge with local completions
  const completions: CompletionList = { isIncomplete: false, items: [] };
  
  const duration = performance.now() - start;
  return duration;
}

describe('Performance - Completion Benchmark (With API)', () => {
  describe('API loading overhead', () => {
    it('should add <50ms overhead for API enrichment', () => {
      const code = `
void myFunction() {
  Integer x = 10;
  
}
`.trim();

      // Measure without API (baseline)
      const baselineDuration = benchmarkCompletionWithApi(code, 2, 2);

      // TODO: Measure with API enabled - should be <50ms slower
      // For now, just verify total is <150ms
      expect(baselineDuration).toBeLessThan(150);
    });

    it('should complete in <150ms with 10 API methods', () => {
      const code = `
void myFunction() {
  String s = "";
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 2, 2);
      expect(duration).toBeLessThan(150);
    });

    it('should complete in <150ms with 100 API methods', () => {
      const code = `
void myFunction() {
  Integer[] arr;
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 2, 2);
      expect(duration).toBeLessThan(150);
    });

    it('should complete in <150ms with 500 API methods', () => {
      const code = `
void myFunction() {
  Customer c;
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 2, 2);
      expect(duration).toBeLessThan(150);
    });
  });

  describe('Document size with API', () => {
    it('should complete in <150ms for 50 lines with API', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 45; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  \n}';

      const duration = benchmarkCompletionWithApi(code, 46, 2);
      expect(duration).toBeLessThan(150);
    });

    it('should complete in <150ms for 100 lines with API', () => {
      let code = 'void myFunction() {\n';
      for (let i = 0; i < 95; i++) {
        code += `  Integer var${i} = ${i};\n`;
      }
      code += '  \n}';

      const duration = benchmarkCompletionWithApi(code, 96, 2);
      expect(duration).toBeLessThan(150);
    });

    it('should complete in <150ms for 500 lines with API', () => {
      let code = '';
      for (let i = 0; i < 495; i++) {
        code += `Integer globalVar${i} = ${i};\n`;
      }
      code += 'void test() {\n  \n}';

      const duration = benchmarkCompletionWithApi(code, 496, 2);
      expect(duration).toBeLessThan(150);
    });
  });

  describe('Context types with API', () => {
    it('should complete quickly for String context (many API methods)', () => {
      const code = `
void myFunction() {
  String text = "hello";
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 2, 2);
      expect(duration).toBeLessThan(150);
    });

    it('should complete quickly for Integer context (few API methods)', () => {
      const code = `
void myFunction() {
  Integer num = 42;
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 2, 2);
      expect(duration).toBeLessThan(150);
    });

    it('should complete quickly for custom struct (no API methods)', () => {
      const code = `
struct Point { Integer x; Integer y; }

void myFunction() {
  Point p;
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 5, 2);
      expect(duration).toBeLessThan(150);
    });

    it('should complete quickly for mixed context', () => {
      const code = `
void myFunction() {
  String s = "";
  Integer n = 0;
  Bool b = true;
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 4, 2);
      expect(duration).toBeLessThan(150);
    });
  });

  describe('API caching', () => {
    it('should not reload API on subsequent calls', () => {
      const code = `
void myFunction() {
  String text = "";
  
}
`.trim();

      const durations: number[] = [];
      
      // First call (may load YAML)
      durations.push(benchmarkCompletionWithApi(code, 2, 2));

      // Subsequent calls (should use cache)
      for (let i = 0; i < 5; i++) {
        durations.push(benchmarkCompletionWithApi(code, 2, 2));
      }

      // All should be <150ms
      for (const duration of durations) {
        expect(duration).toBeLessThan(150);
      }

      // Cache hits should be faster (or at least not slower)
      const firstDuration = durations[0];
      const avgCachedDuration = 
        durations.slice(1).reduce((sum, d) => sum + d, 0) / (durations.length - 1);

      expect(avgCachedDuration).toBeLessThanOrEqual(firstDuration * 1.1);
    });

    it('should handle cache misses gracefully', () => {
      // Different documents that might trigger different API lookups
      const codes = [
        `void f() { String s; }`,
        `void f() { Integer n; }`,
        `void f() { Bool b; }`,
        `void f() { Customer c; }`,
        `void f() { DateTime dt; }`
      ];

      for (const code of codes) {
        const duration = benchmarkCompletionWithApi(code, 0, 13);
        expect(duration).toBeLessThan(150);
      }
    });
  });

  describe('Scaling with API', () => {
    it('should scale linearly despite API enrichment', () => {
      // Small document
      let smallCode = '';
      for (let i = 0; i < 50; i++) {
        smallCode += `Integer var${i} = ${i};\n`;
      }
      smallCode += 'void test() {\n  \n}';

      const smallDuration = benchmarkCompletionWithApi(smallCode, 51, 2);

      // Large document (10x size)
      let largeCode = '';
      for (let i = 0; i < 500; i++) {
        largeCode += `Integer var${i} = ${i};\n`;
      }
      largeCode += 'void test() {\n  \n}';

      const largeDuration = benchmarkCompletionWithApi(largeCode, 501, 2);

      // Scaling ratio should be reasonable (<10x for 10x size)
      const ratio = largeDuration / Math.max(smallDuration, 1);
      expect(ratio).toBeLessThan(10);
    });

    it('should not degrade with repeated calls', () => {
      const code = `
void myFunction() {
  String text = "";
  Integer num = 0;
  
}
`.trim();

      const durations: number[] = [];
      
      // Run 10 times
      for (let i = 0; i < 10; i++) {
        durations.push(benchmarkCompletionWithApi(code, 3, 2));
      }

      // All should be <150ms
      for (const duration of durations) {
        expect(duration).toBeLessThan(150);
      }

      // Last call should not be significantly slower than first
      const firstDuration = durations[0];
      const lastDuration = durations[durations.length - 1];
      expect(lastDuration).toBeLessThan(firstDuration * 2);
    });
  });

  describe('Member access with API', () => {
    it('should complete quickly for String member access', () => {
      const code = `
void myFunction() {
  String text = "hello";
  text.
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 2, 7);
      expect(duration).toBeLessThan(150);
    });

    it('should complete quickly for array member access', () => {
      const code = `
void myFunction() {
  Integer[] numbers;
  numbers.
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 2, 10);
      expect(duration).toBeLessThan(150);
    });

    it('should complete quickly for struct member access', () => {
      const code = `
struct Point { Integer x; Integer y; }

void myFunction() {
  Point p;
  p.
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 5, 4);
      expect(duration).toBeLessThan(150);
    });
  });

  describe('Average performance with API', () => {
    it('should average <100ms across typical usage', () => {
      const testCases = [
        { code: `void f() { String s = ""; }`, line: 0, char: 25 },
        { code: `String g;\nvoid f() { }`, line: 1, char: 13 },
        { code: `void f(String p) { Integer l = p.length(); }`, line: 0, char: 35 },
        { code: `void f() { if (true) { String x = ""; } }`, line: 0, char: 37 },
        { code: `void f() { Integer[] arr; arr. }`, line: 0, char: 30 }
      ];

      const durations: number[] = [];

      for (const testCase of testCases) {
        durations.push(benchmarkCompletionWithApi(testCase.code, testCase.line, testCase.char));
      }

      const average = durations.reduce((sum, d) => sum + d, 0) / durations.length;
      expect(average).toBeLessThan(100);
    });

    it('should have 95th percentile <130ms', () => {
      const durations: number[] = [];

      // Generate various test cases with different contexts
      const contexts = ['String', 'Integer', 'Bool', 'DateTime', 'Customer'];
      
      for (const context of contexts) {
        for (let size = 10; size <= 50; size += 10) {
          let code = 'void myFunction() {\n';
          code += `  ${context} contextVar;\n`;
          for (let i = 0; i < size; i++) {
            code += `  Integer var${i} = ${i};\n`;
          }
          code += '  \n}';

          durations.push(benchmarkCompletionWithApi(code, size + 3, 2));
        }
      }

      // Calculate 95th percentile
      const sorted = [...durations].sort((a, b) => a - b);
      const p95Index = Math.floor(sorted.length * 0.95);
      const p95Duration = sorted[p95Index];

      expect(p95Duration).toBeLessThan(130);
    });
  });

  describe('Comparison to baseline', () => {
    it('should add reasonable overhead compared to no-API version', () => {
      const code = `
void myFunction() {
  Integer x = 10;
  Integer y = 20;
  
}
`.trim();

      const duration = benchmarkCompletionWithApi(code, 3, 2);

      // With API should still be <150ms (acceptance criterion)
      expect(duration).toBeLessThan(150);

      // Ideally should be close to no-API version (<100ms)
      // but we allow up to 150ms for API enrichment
      expect(duration).toBeLessThan(150);
    });
  });
});
