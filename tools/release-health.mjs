#!/usr/bin/env node
/**
 * Release health check (DG-090): versi npm, dist-tag latest, CDN, dan issue
 * terbuka. Jalankan manual selama periode monitoring pasca-rilis.
 */
/* global fetch */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(import.meta.dirname, '..');
const packages = [];
for (const entry of readdirSync(path.join(ROOT, 'packages'), {
  withFileTypes: true,
})) {
  if (!entry.isDirectory()) continue;
  const manifest = JSON.parse(
    readFileSync(
      path.join(ROOT, 'packages', entry.name, 'package.json'),
      'utf8',
    ),
  );
  if (!manifest.private) packages.push(manifest);
}

const failures = [];
const rows = [];
for (const manifest of packages) {
  const url = `https://registry.npmjs.org/${manifest.name.replaceAll('/', '%2f')}`;
  const response = await fetch(url);
  if (!response.ok) {
    failures.push(`${manifest.name}: registry HTTP ${response.status}`);
    rows.push([manifest.name, manifest.version, 'missing']);
    continue;
  }
  const metadata = await response.json();
  const latest = metadata['dist-tags']?.latest;
  const ok = latest === manifest.version;
  if (!ok)
    failures.push(
      `${manifest.name}: latest=${latest}, repo=${manifest.version}`,
    );
  rows.push([manifest.name, manifest.version, latest ?? '-']);
}

const version = packages.find(
  (pkg) => pkg.name === '@simpleuijs/core',
)?.version;
const cdn = [
  `https://unpkg.com/@simpleuijs/vanilla@${version}/dist/simpleui-vanilla.umd.js`,
  `https://unpkg.com/@simpleuijs/datagrid@${version}/dist/styles.css`,
  `https://cdn.jsdelivr.net/npm/@simpleuijs/vanilla@${version}/dist/simpleui-vanilla.umd.js`,
  `https://cdn.jsdelivr.net/npm/@simpleuijs/theme@${version}/dist/index.css`,
  `https://cdn.jsdelivr.net/npm/@simpleuijs/datagrid@${version}/dist/styles.min.css`,
];
for (const url of cdn) {
  const response = await fetch(url);
  if (!response.ok) failures.push(`CDN ${url}: HTTP ${response.status}`);
}

let issues = 'n/a';
try {
  const response = await fetch(
    'https://api.github.com/search/issues?q=repo:po3nx/simpleui+is:issue+is:open&per_page=1',
  );
  if (response.ok) {
    const data = await response.json();
    issues = String(data.total_count ?? 'n/a');
  }
} catch {
  // Monitoring tidak gagal hanya karena GitHub API rate limit.
}

console.log('Paket | Repo | npm latest');
for (const [name, repo, latest] of rows)
  console.log(`${name} | ${repo} | ${latest}`);
console.log(
  `CDN URLs: ${cdn.length - failures.filter((f) => f.startsWith('CDN')).length}/${cdn.length} OK`,
);
console.log(`Issue terbuka: ${issues}`);
console.log(`Versi monitoring: ${version}`);

if (failures.length > 0) {
  console.error('\nTemuan:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('\nRelease health OK.');
