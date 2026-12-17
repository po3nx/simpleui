/**
 * Anggaran ukuran bundle (FND-030, docs/00-rule-umum.md §8.1).
 *
 * JS diukur dengan plugin esbuild: entry di-bundle beserta graf impor
 * internalnya, lalu diminifikasi dan digzip. Dependency/peer framework
 * dikecualikan lewat `ignore` supaya angka mencerminkan kode paket, bukan
 * framework consumer. CSS tema diukur sebagai berkas (plugin file).
 */
export default [
  {
    name: '@simpleuijs/core',
    path: 'packages/core/dist/index.js',
    limit: '25 kB',
    gzip: true,
  },
  {
    name: '@simpleuijs/testing',
    path: 'packages/testing/dist/index.js',
    limit: '10 kB',
    gzip: true,
  },
  {
    name: '@simpleuijs/testing/adapter',
    path: 'packages/testing/dist/adapter.js',
    limit: '10 kB',
    gzip: true,

    ignore: ['vitest'],
  },
  {
    name: '@simpleuijs/theme (CSS)',
    path: 'packages/theme/dist/index.css',
    limit: '30 kB',
    gzip: true,
  },
  {
    name: '@simpleuijs/icons',
    path: 'packages/icons/dist/index.js',
    limit: '15 kB',
    gzip: true,
  },
  {
    name: '@simpleuijs/datagrid',
    path: 'packages/datagrid/dist/index.js',
    limit: '70 kB',
    gzip: true,

    ignore: ['@simpleuijs/core'],
  },
  {
    name: '@simpleuijs/pivotgrid',
    path: 'packages/pivotgrid/dist/index.js',
    limit: '50 kB',
    gzip: true,
  },
  {
    name: '@simpleuijs/charts',
    path: 'packages/charts/dist/index.js',
    limit: '90 kB',
    gzip: true,
  },
  {
    name: '@simpleuijs/react',
    path: 'packages/adapter-react/dist/index.js',
    limit: '5 kB',
    gzip: true,

    ignore: [
      'react',
      'react-dom',
      'react-dom/client',
      '@simpleuijs/datagrid',
      '@simpleuijs/pivotgrid',
    ],
  },
  {
    name: '@simpleuijs/vue',
    path: 'packages/adapter-vue/dist/index.js',
    limit: '5 kB',
    gzip: true,

    ignore: ['vue', '@simpleuijs/datagrid', '@simpleuijs/pivotgrid'],
  },
  {
    name: '@simpleuijs/angular',
    path: 'packages/adapter-angular/dist/index.js',
    limit: '5 kB',
    gzip: true,

    ignore: [
      '@angular/core',
      '@angular/platform-browser',
      '@angular/compiler',
      '@simpleuijs/datagrid',
      '@simpleuijs/pivotgrid',
      'rxjs',
      'tslib',
    ],
  },
  {
    name: '@simpleuijs/vanilla',
    path: 'packages/adapter-vanilla/dist/index.js',
    limit: '5 kB',
    gzip: true,
    ignore: ['@simpleuijs/datagrid', '@simpleuijs/pivotgrid'],
  },
];
