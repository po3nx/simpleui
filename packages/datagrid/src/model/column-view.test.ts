import { describe, expect, it } from 'vitest';
import {
  choosableColumns,
  deriveColumnView,
  visibleColumns,
} from './column-view.js';
import { normalizeColumnModel } from './columns.js';

interface Row {
  id: number;
  name: string;
  secret: string;
}

const COLUMNS = normalizeColumnModel<Row>([
  { dataField: 'id', caption: 'ID' },
  { dataField: 'name', caption: 'Nama' },
  { dataField: 'secret', caption: 'Rahasia' },
]);

describe('visibleColumns', () => {
  it('membuang kolom tersembunyi dan mempertahankan urutan', () => {
    const visible = visibleColumns(COLUMNS, new Set(['secret']));

    expect(visible.map((column) => column.id)).toEqual(['id', 'name']);
    expect(COLUMNS.map((column) => column.id)).toEqual([
      'id',
      'name',
      'secret',
    ]);
  });

  it('mengembalikan daftar apa adanya saat tidak ada yang tersembunyi', () => {
    const visible = visibleColumns(COLUMNS, new Set());

    expect(visible).toBe(COLUMNS);
  });

  it('tidak memutasi daftar input saat menyaring', () => {
    const input = [...COLUMNS];
    const visible = visibleColumns(input, new Set(['id']));

    expect(visible.map((column) => column.id)).toEqual(['name', 'secret']);
    expect(input.map((column) => column.id)).toEqual(['id', 'name', 'secret']);
  });
});

describe('deriveColumnView', () => {
  it('menaruh kolom seleksi paling depan lalu kolom non-hidden', () => {
    const [selection] = normalizeColumnModel<Row>([
      { id: '__selection', caption: 'Pilih' },
    ]);
    const view = deriveColumnView({
      columns: COLUMNS,
      hidden: new Set(['secret']),
      selectionColumn: selection,
    });

    expect(view.map((column) => column.id)).toEqual([
      '__selection',
      'id',
      'name',
    ]);
    expect(view[0]).toBe(selection);
  });

  it('tanpa seleksi hanya menyaring hidden', () => {
    const view = deriveColumnView({
      columns: COLUMNS,
      hidden: new Set(['id']),
    });

    expect(view.map((column) => column.id)).toEqual(['name', 'secret']);
  });

  it('tidak memutasi input dan tidak mengubah objek kolom', () => {
    const [selection] = normalizeColumnModel<Row>([
      { id: '__selection', caption: 'Pilih' },
    ]);
    const view = deriveColumnView({
      columns: COLUMNS,
      hidden: new Set(['name']),
      selectionColumn: selection,
    });

    expect(view.map((column) => column.id)).toEqual([
      '__selection',
      'id',
      'secret',
    ]);
    expect(COLUMNS.map((column) => column.id)).toEqual([
      'id',
      'name',
      'secret',
    ]);
    expect(view[1]).toBe(COLUMNS[0]);
    expect(view[2]).toBe(COLUMNS[2]);
  });
});

describe('choosableColumns', () => {
  it('membuang kolom seleksi dari daftar yang bisa ditampilkan', () => {
    const [selection] = normalizeColumnModel<Row>([
      { id: '__selection', caption: 'Pilih' },
    ]);
    const source = [selection, ...COLUMNS];
    const choosable = choosableColumns(source, '__selection');

    expect(choosable.map((column) => column.id)).toEqual([
      'id',
      'name',
      'secret',
    ]);
    expect(source).toHaveLength(4);
  });
});
