import { computeDiagnostics } from '../diagnostics/diagnostics';

function hrTimeMs(start: [number, number]): number {
  const diff = process.hrtime(start);
  return diff[0] * 1000 + diff[1] / 1e6;
}

function makeDocument(lines: number): string {
  const arr: string[] = [];
  for (let i = 0; i < lines; i++) arr.push(`Integer x${i} = ${i};`);
  return arr.join('\n');
}

/* eslint-disable no-console */
function runBenchmark(lines: number, changedLine: number, context: number): void {
  console.log(`\nBenchmark: ${lines} lines, changedLine=${changedLine}, contextLines=${context}`);
  const doc = makeDocument(lines);

  const t1 = process.hrtime();
  const full = computeDiagnostics(doc);
  const fullMs = hrTimeMs(t1);
  console.log(`Full diagnostics: ${full.length} diags, ${fullMs.toFixed(2)} ms`);

  const t2 = process.hrtime();
  const partial = computeDiagnostics(doc, { startLine: changedLine, endLine: changedLine }, context);
  const partialMs = hrTimeMs(t2);
  console.log(`Partial diagnostics: ${partial.length} diags, ${partialMs.toFixed(2)} ms`);

  console.log(`Speedup: ${(fullMs / partialMs).toFixed(2)}x`);
}

// Small, medium, large
runBenchmark(100, 50, 1);
runBenchmark(1000, 500, 1);
runBenchmark(10000, 5000, 1);
runBenchmark(10000, 5000, 3);

// Edit-hotspot micro-benchmark: many small edits concentrated in a small range
function editsHotspotBenchmark(lines: number, hotspotStart: number, hotspotSize: number, iterations: number): void {
  console.log(`\nHotspot Benchmark: ${lines} lines, hotspot ${hotspotStart}-${hotspotStart + hotspotSize - 1}, iterations=${iterations}`);
  const doc = makeDocument(lines);

  const tFull = process.hrtime();
  for (let i = 0; i < iterations; i++) {
    // Simulate an edit on a random line within the hotspot
    const line = hotspotStart + (i % hotspotSize);
    computeDiagnostics(doc, { startLine: line, endLine: line }, 1);
  }
  const fullMs = hrTimeMs(tFull);
  console.log(`Repeated partial diagnostics: ${fullMs.toFixed(2)} ms (${iterations} runs)`);

  const tPartial = process.hrtime();
  for (let i = 0; i < iterations; i++) {
    computeDiagnostics(doc);
  }
  const partialMs = hrTimeMs(tPartial);
  console.log(`Repeated full diagnostics: ${partialMs.toFixed(2)} ms (${iterations} runs)`);
}

editsHotspotBenchmark(10000, 5000, 10, 100);

console.log('\nBenchmark complete.');
/* eslint-enable no-console */
