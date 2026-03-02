#!/usr/bin/env node
const url = process.env.VITE_API_URL
  ? `${process.env.VITE_API_URL}/health`
  : 'http://localhost:3000/health';

const MAX_ATTEMPTS = 30;
const INTERVAL_MS = 1000;

process.stdout.write(`Waiting for backend at ${url}`);

for (let i = 1; i <= MAX_ATTEMPTS; i++) {
  try {
    const res = await fetch(url);
    if (res.ok) {
      process.stdout.write(' ready.\n');
      process.exit(0);
    }
  } catch {
    // not up yet
  }
  process.stdout.write('.');
  await new Promise((r) => setTimeout(r, INTERVAL_MS));
}

process.stdout.write('\n');
console.error(`Backend did not become ready after ${MAX_ATTEMPTS}s. Starting anyway.`);
// exit 0 so Vite still starts — developer may want to debug
process.exit(0);
