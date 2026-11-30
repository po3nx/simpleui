# Instalasi

```bash
pnpm add @simpleuijs/core @simpleuijs/theme
```

Prasyarat: Node.js 24+ dan pnpm 12+.

## Tema

```ts
import '@simpleuijs/theme/styles.css';
```

## Pemakaian dasar

```ts
import { createElement, Virtualizer } from '@simpleuijs/core';

const list = createElement('div', { className: 'sui-theme' });
```

Api publik stabil mengikuti semver; lihat perubahan pada catatan rilis setiap
paket.
