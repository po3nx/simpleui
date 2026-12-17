import aksesibilitas from '../content/aksesibilitas.md?raw';
import cdn from '../content/cdn.md?raw';
import contoh from '../content/contoh.md?raw';
import datagridA11y from '../content/datagrid-a11y.md?raw';
import datagridApi from '../content/datagrid-api.md?raw';
import datagrid from '../content/datagrid.md?raw';
import instalasi from '../content/instalasi.md?raw';
import monitoring from '../content/monitoring.md?raw';
import pengantar from '../content/pengantar.md?raw';
import pivotgrid from '../content/pivotgrid.md?raw';
import rilis from '../content/rilis.md?raw';
import tema from '../content/tema.md?raw';
import upgrade from '../content/upgrade.md?raw';

export interface DocPage {
  readonly slug: string;
  readonly title: string;
  readonly markdown: string;
}

export interface NavSection {
  readonly title: string;
  readonly pages: readonly DocPage[];
}

/** Struktur navigasi situs; satu sumber untuk sidebar dan router. */
export const NAV_SECTIONS: readonly NavSection[] = [
  {
    title: 'Mulai',
    pages: [
      { slug: 'pengantar', title: 'Pengantar', markdown: pengantar },
      { slug: 'instalasi', title: 'Instalasi', markdown: instalasi },
      { slug: 'upgrade', title: 'Upgrade & Kompatibilitas', markdown: upgrade },
      { slug: 'cdn', title: 'CDN & Script Tag', markdown: cdn },
    ],
  },
  {
    title: 'DataGrid',
    pages: [
      { slug: 'datagrid', title: 'DataGrid', markdown: datagrid },
      { slug: 'datagrid-api', title: 'API Reference', markdown: datagridApi },
      {
        slug: 'datagrid-a11y',
        title: 'Aksesibilitas DataGrid',
        markdown: datagridA11y,
      },
    ],
  },
  {
    title: 'PivotGrid',
    pages: [{ slug: 'pivotgrid', title: 'PivotGrid', markdown: pivotgrid }],
  },
  {
    title: 'Rilis',
    pages: [
      { slug: 'rilis', title: 'Panduan Rilis npm', markdown: rilis },
      {
        slug: 'monitoring',
        title: 'Monitoring & Triage',
        markdown: monitoring,
      },
    ],
  },
  {
    title: 'Panduan',
    pages: [
      { slug: 'tema', title: 'Tema & Token', markdown: tema },
      {
        slug: 'aksesibilitas',
        title: 'Aksesibilitas',
        markdown: aksesibilitas,
      },
      { slug: 'contoh', title: 'Contoh', markdown: contoh },
    ],
  },
];

/** Seluruh halaman dalam urutan navigasi. */
export function allPages(): DocPage[] {
  return NAV_SECTIONS.flatMap((section) => [...section.pages]);
}
