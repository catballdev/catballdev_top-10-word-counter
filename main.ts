#!/usr/bin/env node
// Fast top-10 word counter for make.fun competition
// Reads /input/<id>.in and writes /output/<id>.out

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`Fast Top-10 Word Counter
Reads text from /input/<id>.in and writes the 10 most frequent words to /output/<id>.out.
Environment overrides: MAKEFUN_INPUT_DIR, MAKEFUN_OUTPUT_DIR
Usage: node main.ts [--help|-h]`);
  process.exit(0);
}

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Find the single .in file in input directory
const fs = require('node:fs');
const path = require('node:path');

const inputFiles = fs.readdirSync(inputDir).filter((f: string) => f.endsWith('.in'));
if (inputFiles.length !== 1) {
  console.error(`Expected exactly 1 .in file, found ${inputFiles.length}`);
  process.exit(1);
}

const inputFile = inputFiles[0];
const inputPath = path.join(inputDir, inputFile);
const buffer = fs.readFileSync(inputPath);

// Count words in a single pass using a Map with string keys
// A word is a maximal run of ASCII letters A-Z/a-z
// Bytes 65-90 (A-Z) and 97-122 (a-z) are letters, everything else is a separator
// Lowercase by in-place modification of buffer

const counts = new Map<string, number>();
let wordStart = -1;

const len = buffer.length;
for (let i = 0; i < len; i++) {
  const b = buffer[i];
  if (b >= 65 && b <= 90) {
    buffer[i] = b + 32;  // lowercase A-Z in place
    if (wordStart === -1) wordStart = i;
  } else if (b >= 97 && b <= 122) {
    if (wordStart === -1) wordStart = i;
  } else {
    if (wordStart !== -1) {
      const word = buffer.toString('latin1', wordStart, i);
      const n = counts.get(word);
      counts.set(word, n ? n + 1 : 1);
      wordStart = -1;
    }
  }
}

if (wordStart !== -1) {
  const word = buffer.toString('latin1', wordStart, len);
  const n = counts.get(word);
  counts.set(word, n ? n + 1 : 1);
}

// Take top 10 using a min-heap of size 10
// Heap keeps the 10 strongest: lowest count (or equal count with largest word) at root to evict

interface Entry { w: string; c: number; }
const heap: Entry[] = [];

function heapSwap(i: number, j: number) {
  const t = heap[i];
  heap[i] = heap[j];
  heap[j] = t;
}

function heapSiftDown(i: number) {
  while (true) {
    let smallest = i;
    const l = (i << 1) + 1;
    const r = (i << 1) + 2;
    if (l < heap.length) {
      const a = heap[l];
      const b = heap[smallest];
      if (a.c < b.c || (a.c === b.c && a.w > b.w)) smallest = l;
    }
    if (r < heap.length) {
      const a = heap[r];
      const b = heap[smallest];
      if (a.c < b.c || (a.c === b.c && a.w > b.w)) smallest = r;
    }
    if (smallest !== i) {
      heapSwap(i, smallest);
      i = smallest;
    } else break;
  }
}

function heapPush(e: Entry) {
  heap.push(e);
  let i = heap.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    const a = heap[i];
    const b = heap[p];
    if (a.c < b.c || (a.c === b.c && a.w > b.w)) {
      heapSwap(i, p);
      i = p;
    } else break;
  }
}

const root = 0;

for (const [w, c] of counts) {
  const e: Entry = { w, c };
  if (heap.length < 10) {
    heapPush(e);
  } else if (c > heap[root].c || (c === heap[root].c && w < heap[root].w)) {
    heap[root] = e;
    heapSiftDown(root);
  }
}

// Sort the 10 survivors: count DESC, word ASC
const result = heap;
for (let i = 0; i < result.length; i++) {
  for (let j = i + 1; j < result.length; j++) {
    const a = result[i];
    const b = result[j];
    if (b.c > a.c || (b.c === a.c && b.w < a.w)) {
      result[i] = b;
      result[j] = a;
    }
  }
}

// Write output
const outputFile = inputFile.replace(/\.in$/, '.out');
const outputPath = path.join(outputDir, outputFile);

try {
  fs.mkdirSync(outputDir, { recursive: true });
} catch {}

// Build output string efficiently
let output = '';
for (const e of result) {
  output += e.w + ' ' + e.c + '\n';
}
fs.writeFileSync(outputPath, output);