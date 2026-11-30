#!/usr/bin/env node
/**
 * API report final (DG-088).
 *
 * API Extractor belum dapat dipakai pada TypeScript 7 (FND-029 BLOCKED), jadi
 * laporan ini memindai deklarasi `.d.ts` hasil build dan mengikuti re-export
 * dari `dist/index.d.ts`. Fokus: daftar simbol publik yang stabil dan
 * deterministik untuk review rilis.
 *
 * Pemakaian:
 *   node tools/api-report.mjs            # tulis reports/api-report.md
 *   node tools/api-report.mjs --check    # gagal bila laporan basi
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(import.meta.dirname, '..');
const REPORT = path.join(ROOT, 'reports', 'api-report.md');
const IMPORT = /from\s+['"](\.[^'"]+)['"]/g;
const DECLARATION =
  /^export\s+(?:declare\s+)?(abstract\s+)?(class|function|const|let|var|enum|namespace|type|interface)\s+([A-Za-z0-9_$]+)/gm;
const RE_EXPORT =
  /^export\s+(?:type\s+)?\{([^}]+)\}(?:\s+from\s+['"]([^'"]+)['"])?/gm;

function packageDirs() {
  return readdirSync(path.join(ROOT, 'packages'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(ROOT, 'packages', entry.name))
    .filter((dir) => existsSync(path.join(dir, 'dist', 'index.d.ts')));
}

function resolveModule(from, specifier) {
  const base = path.resolve(path.dirname(from), specifier);
  for (const candidate of [base.replace(/\.js$/, '.d.ts'), `${base}.d.ts`]) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function scan(entry) {
  const symbols = new Map();
  const visited = new Set();
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop();
    if (!file || visited.has(file)) continue;
    visited.add(file);
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(DECLARATION)) {
      const kind = match[2];
      const name = match[3];
      if (!name || name.startsWith('__')) continue;
      symbols.set(name, kind);
    }
    for (const match of source.matchAll(RE_EXPORT)) {
      const specifier = match[2];
      if (specifier) {
        const resolved = resolveModule(file, specifier);
        if (resolved) queue.push(resolved);
        continue;
      }
      for (const part of (match[1] ?? '').split(',')) {
        const name = part
          .trim()
          .replace(/^type\s+/, '')
          .split(/\s+as\s+/)
          .pop();
        if (name && /^[A-Za-z0-9_$]+$/.test(name) && !symbols.has(name)) {
          symbols.set(name, 'export');
        }
      }
    }
    for (const match of source.matchAll(IMPORT)) {
      const resolved = resolveModule(file, match[1]);
      if (resolved) queue.push(resolved);
    }
  }
  return [...symbols.entries()]
    .map(([name, kind]) => ({ name, kind }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function build() {
  const packages = packageDirs().map((dir) => {
    const manifest = JSON.parse(
      readFileSync(path.join(dir, 'package.json'), 'utf8'),
    );
    return {
      name: manifest.name,
      version: manifest.version,
      symbols: scan(path.join(dir, 'dist', 'index.d.ts')),
    };
  });
  packages.sort((a, b) => a.name.localeCompare(b.name));
  const version =
    packages.find((pkg) => pkg.name === '@simpleuijs/core')?.version ?? '0.0.0';
  const lines = [
    '# SimpleUI API Report',
    '',
    `Versi: **${version}**`,
    '',
    '> Dihasilkan oleh `pnpm api:report`. API Extractor belum tersedia untuk',
    '> TypeScript 7 (FND-029), sehingga laporan memindai `.d.ts` dan re-export.',
    '> Simbol yang tercantum adalah permukaan publik yang dapat diimpor dari',
    '> `dist/index.d.ts`; detail signature ada di file `.d.ts` dan API reference.',
    '',
    '## Ringkasan',
    '',
    '| Paket | Versi | Simbol |',
    '| --- | ---: | ---: |',
    ...packages.map(
      (pkg) => `| \`${pkg.name}\` | ${pkg.version} | ${pkg.symbols.length} |`,
    ),
    '',
  ];
  for (const pkg of packages) {
    lines.push(
      `## ${pkg.name}`,
      '',
      `${pkg.symbols.length} simbol publik.`,
      '',
    );
    const byKind = new Map();
    for (const symbol of pkg.symbols) {
      const list = byKind.get(symbol.kind) ?? [];
      list.push(symbol.name);
      byKind.set(symbol.kind, list);
    }
    for (const kind of [...byKind.keys()].sort()) {
      lines.push(`### ${kind}`, '');
      lines.push(
        ...(byKind.get(kind) ?? []).map((name) => `- \`${name}\``),
        '',
      );
    }
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

const report = build();
if (process.argv.includes('--check')) {
  const current = existsSync(REPORT) ? readFileSync(REPORT, 'utf8') : '';
  if (current !== report) {
    console.error('API report basi; jalankan `pnpm api:report`.');
    process.exit(1);
  }
  console.log('API report mutakhir.');
} else {
  mkdirSync(path.dirname(REPORT), { recursive: true });
  writeFileSync(REPORT, report);
  console.log(`API report ditulis: ${path.relative(ROOT, REPORT)}`);
}
