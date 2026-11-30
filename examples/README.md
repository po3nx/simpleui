# Playground

Aplikasi contoh untuk membuktikan adapter bekerja di aplikasi Vite nyata.
Setiap playground me-mount bridge, memperbarui daftar, lalu unmount/remount.

| Playground                               | Bridge                | Paket                 |
| ---------------------------------------- | --------------------- | --------------------- |
| [playground-react](playground-react)     | `createReactBridge`   | `@simpleuijs/react`   |
| [playground-vue](playground-vue)         | `createVueBridge`     | `@simpleuijs/vue`     |
| [playground-angular](playground-angular) | `createAngularBridge` | `@simpleuijs/angular` |
| [playground-vanilla](playground-vanilla) | `createVanillaBridge` | `@simpleuijs/vanilla` |

```bash
pnpm --filter @simpleuijs/playground-react dev
pnpm build            # semua playground ikut dibangun
pnpm test:e2e         # E2E memeriksa mount/update/unmount
```
