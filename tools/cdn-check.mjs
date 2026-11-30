#!/usr/bin/env node
/* global fetch */
/**
 * Verifikasi artefak CDN setelah publish (DG-089).
 * Memakai versi dari package.json; jalankan setelah `npm publish` sukses.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const version = JSON.parse(
  readFileSync(path.join(ROOT, 'packages/core/package.json'), 'utf8'),
).version;
const urls = [
  `https://unpkg.com/@simpleuijs/vanilla@${version}/dist/simpleui-vanilla.umd.js`,
  `https://unpkg.com/@simpleuijs/datagrid@${version}/dist/styles.css`,
  `https://cdn.jsdelivr.net/npm/@simpleuijs/vanilla@${version}/dist/simpleui-vanilla.umd.js`,
  `https://cdn.jsdelivr.net/npm/@simpleuijs/theme@${version}/dist/index.css`,
  // jsDelivr mengekspos CSS sebagai berkas .min.css; styles.css mentah 404.
  `https://cdn.jsdelivr.net/npm/@simpleuijs/datagrid@${version}/dist/styles.min.css`,
];

async function check(url) {
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const body = await response.text();
  if (body.length === 0) throw new Error(`${url}: body kosong`);
  if (url.endsWith('.js') && !body.includes('SimpleUI')) {
    throw new Error(`${url}: global SimpleUI tidak ditemukan`);
  }
  console.log(`OK ${url}`);
}

for (const url of urls) await check(url);
console.log(`CDN OK untuk ${version}`);
