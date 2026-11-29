import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '.');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === 'styles' ? [] : sources(full);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')
      ? [full]
      : [];
  });
}

describe('security — static hygiene', () => {
  it('tidak memakai innerHTML/eval/document.write di source', () => {
    const dangerous =
      /\.(?:inner|outer)HTML\s*=|insertAdjacentHTML\s*\(|\beval\s*\(|new Function|document\.write\s*\(/;
    const offenders: string[] = [];
    for (const file of sources(ROOT)) {
      if (dangerous.test(readFileSync(file, 'utf8'))) {
        offenders.push(path.relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});
