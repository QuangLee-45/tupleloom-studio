import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const destDir = path.join(root, 'public', 'wasm');

fs.mkdirSync(destDir, { recursive: true });

const files = [
  ['node_modules/sql.js/dist/sql-wasm.wasm', 'sql-wasm.wasm'],
  ['node_modules/@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm', 'duckdb-mvp.wasm'],
  ['node_modules/@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js', 'duckdb-browser-mvp.worker.js'],
  ['node_modules/@duckdb/duckdb-wasm/dist/duckdb-eh.wasm', 'duckdb-eh.wasm'],
  ['node_modules/@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js', 'duckdb-browser-eh.worker.js'],
];

for (const [srcRel, destName] of files) {
  const src = path.join(root, srcRel);
  const dest = path.join(destDir, destName);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
  }
}

console.log('[postinstall] Copied SQLite & DuckDB WASM assets into public/wasm/');
