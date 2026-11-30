#!/usr/bin/env node
/** Pastikan konstanta VERSION di source sama dengan package.json. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(import.meta.dirname, '..');
const offenders = [];
for (const entry of readdirSync(path.join(ROOT, 'packages'), {
  withFileTypes: true,
})) {
  if (!entry.isDirectory()) continue;
  const dir = path.join(ROOT, 'packages', entry.name);
  const manifest = JSON.parse(
    readFileSync(path.join(dir, 'package.json'), 'utf8'),
  );
  const sourceEntry = path.join(dir, 'src/index.ts');
  if (!existsSync(sourceEntry)) continue;
  const source = readFileSync(sourceEntry, 'utf8');
  const constants = [
    ...source.matchAll(/export const ([A-Z_]*VERSION)\s*=\s*'([^']+)'/g),
  ];
  for (const match of constants) {
    if (match[2] !== manifest.version) {
      offenders.push(
        `${manifest.name}: ${match[1]}='${match[2]}' != ${manifest.version}`,
      );
    }
  }
}
const core = readFileSync(
  path.join(ROOT, 'packages/core/src/version.ts'),
  'utf8',
);
const coreVersion = /VERSION\s*=\s*'([^']+)'/.exec(core)?.[1];
const coreManifest = JSON.parse(
  readFileSync(path.join(ROOT, 'packages/core/package.json'), 'utf8'),
).version;
if (coreVersion !== coreManifest) {
  offenders.push(
    `@simpleuijs/core: VERSION='${coreVersion}' != ${coreManifest}`,
  );
}
if (offenders.length > 0) {
  console.error(offenders.join('\n'));
  process.exit(1);
}
console.log('Konstanta VERSION sinkron dengan package.json.');
