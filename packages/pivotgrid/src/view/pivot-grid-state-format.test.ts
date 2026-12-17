import { describe, expect, it } from 'vitest';

import type { PivotField, PivotFieldArea } from '../api/types.js';
import { validatePivotFields } from '../model/fields.js';
import {
  parsePivotStoredExpansion,
  serializePivotStoredExpansion,
} from './pivot-grid-state.js';
import {
  applyStoredFields,
  MAX_STORED_FIELD_ID_LENGTH,
  MAX_STORED_FILTER_STRING_LENGTH,
  MAX_STORED_FILTER_VALUES,
  MAX_STORED_PIVOT_FIELDS,
  MAX_STORED_STATE_LENGTH,
  parsePivotState,
  PIVOT_STATE_VERSION,
  pruneExpandedPaths,
  serializePivotState,
  toStoredPivotFields,
  type StoredPivotFieldState,
  type StoredPivotState,
} from './pivot-grid-state-format.js';

/**
 * Test unit format state tersimpan PivotGrid (PV-016 bagian 1).
 *
 * Fokus: round-trip payload versi 1 yang diperluas, kompatibilitas mundur
 * payload lama tanpa `fields`, sanitasi/penolakan payload malformed, batas
 * ukuran, overlay field by id, prune path ekspansi, dan immutability input.
 */

const AREAS: readonly PivotFieldArea[] = [
  'row',
  'column',
  'data',
  'filter',
  'hidden',
];

function baseState(
  fields?: readonly StoredPivotFieldState[],
): StoredPivotState {
  return {
    version: PIVOT_STATE_VERSION,
    ...(fields === undefined ? {} : { fields }),
    expandedRows: [['A'], ['A', 'X']],
    expandedColumns: [['2024']],
  };
}

function rawPayload(overrides: Record<string, unknown>): string {
  return JSON.stringify({
    version: PIVOT_STATE_VERSION,
    expandedRows: [],
    expandedColumns: [],
    ...overrides,
  });
}

function baseFields(): readonly PivotField[] {
  return [
    {
      id: 'region',
      dataField: 'region',
      caption: 'Region',
      area: 'row',
      allowSorting: false,
    },
    {
      id: 'year',
      dataField: 'year',
      caption: 'Tahun',
      area: 'column',
    },
    {
      id: 'amount',
      dataField: 'amount',
      caption: 'Nilai',
      area: 'data',
      summaryType: 'sum',
      format: { type: 'currency', precision: 2, currency: 'IDR' },
      calculateSummary: (values) => values.length,
    },
  ];
}

describe('parsePivotState/serializePivotState — format payload PV-016', () => {
  it('round-trip payload baru dengan fields lengkap', () => {
    const state = baseState([
      {
        id: 'year',
        area: 'column',
        sortOrder: 'desc',
        filterValues: ['2024', 2025, true, null],
        visible: false,
      },
      { id: 'region', area: 'row' },
    ]);
    const raw = serializePivotState(state);
    const json = JSON.parse(raw) as Record<string, unknown>;
    expect(Object.keys(json)).toEqual([
      'version',
      'fields',
      'expandedRows',
      'expandedColumns',
    ]);
    expect(json['version']).toBe(1);
    expect(json['fields']).toEqual([
      {
        id: 'year',
        area: 'column',
        sortOrder: 'desc',
        filterValues: ['2024', 2025, true, null],
        visible: false,
      },
      { id: 'region', area: 'row' },
    ]);
    expect(parsePivotState(raw)).toEqual(state);
  });

  it('serialize selalu menulis bentuk baru dengan fields dan menyalin input', () => {
    const expandedRows = [['A']];
    const expandedColumns = [['2024']];
    const raw = serializePivotState({
      version: 1,
      expandedRows,
      expandedColumns,
    });
    const json = JSON.parse(raw) as Record<string, unknown>;
    expect(Object.keys(json)).toEqual([
      'version',
      'fields',
      'expandedRows',
      'expandedColumns',
    ]);
    expect(json['fields']).toEqual([]);
    expect(parsePivotState(raw)).toEqual({
      version: 1,
      fields: [],
      expandedRows: [['A']],
      expandedColumns: [['2024']],
    });
    // Input tidak dimutasi dan hasil parse memakai salinan array baru.
    expect(expandedRows).toEqual([['A']]);
    const parsed = parsePivotState(raw);
    expect(parsed?.expandedRows[0]).not.toBe(expandedRows[0]);
  });

  it('serialize menyalin filterValues dan path field tanpa menulis properti undefined', () => {
    const filterValues = ['A'];
    const raw = serializePivotState(
      baseState([
        { id: 'region', area: 'row', filterValues },
        {
          id: 'year',
          area: 'column',
          sortOrder: 'asc',
          visible: true,
        },
      ]),
    );
    const json = JSON.parse(raw) as {
      fields: Record<string, unknown>[];
    };
    expect(json.fields[0]).toEqual({
      id: 'region',
      area: 'row',
      filterValues: ['A'],
    });
    expect(json.fields[1]).toEqual({
      id: 'year',
      area: 'column',
      sortOrder: 'asc',
      visible: true,
    });
    expect(filterValues).toEqual(['A']);
  });

  it('payload lama tanpa fields diterima dan berarti state fields tidak tersimpan', () => {
    const raw =
      '{"version":1,"expandedRows":[["A"],["A","X"]],"expandedColumns":[["2024"]]}';
    const parsed = parsePivotState(raw);
    expect(parsed).toEqual({
      version: 1,
      expandedRows: [['A'], ['A', 'X']],
      expandedColumns: [['2024']],
    });
    expect(parsed).not.toHaveProperty('fields');
    // Penulisan berikutnya memakai bentuk baru.
    expect(
      parsePivotState(serializePivotState(parsed as StoredPivotState)),
    ).toEqual({
      version: 1,
      fields: [],
      expandedRows: [['A'], ['A', 'X']],
      expandedColumns: [['2024']],
    });
  });

  it('fields kosong sah dan berarti tidak ada overlay', () => {
    const parsed = parsePivotState(rawPayload({ fields: [] }));
    expect(parsed).toEqual({
      version: 1,
      fields: [],
      expandedRows: [],
      expandedColumns: [],
    });
  });

  it('versi selain 1 ditolak', () => {
    for (const version of [0, 2, '1', null, undefined, 1.5]) {
      expect(
        parsePivotState(
          JSON.stringify({ version, expandedRows: [], expandedColumns: [] }),
        ),
      ).toBeNull();
    }
    expect(
      parsePivotState('{"expandedRows":[],"expandedColumns":[]}'),
    ).toBeNull();
  });

  it('JSON rusak, null, dan bentuk non-objek ditolak tanpa throw', () => {
    const invalid = [
      null,
      '{bukan json',
      'null',
      '42',
      '"teks"',
      'true',
      '[]',
      '{"version":1,"expandedRows":[],"expandedColumns":[]',
    ];
    for (const raw of invalid) {
      expect(parsePivotState(raw)).toBeNull();
    }
  });

  it('expandedRows/expandedColumns harus array path string', () => {
    const invalid = [
      { expandedRows: {}, expandedColumns: [] },
      { expandedRows: 'x', expandedColumns: [] },
      { expandedRows: [['A', 1]], expandedColumns: [] },
      { expandedRows: [null], expandedColumns: [] },
      { expandedRows: [], expandedColumns: undefined },
      { expandedRows: [{}], expandedColumns: [] },
    ];
    for (const overrides of invalid) {
      expect(parsePivotState(rawPayload(overrides))).toBeNull();
    }
    expect(
      parsePivotState(
        '{"version":1,"expandedRows":[["A","X"]],"expandedColumns":[[]]}',
      ),
    ).toEqual({
      version: 1,
      expandedRows: [['A', 'X']],
      expandedColumns: [[]],
    });
  });

  it('fields bukan array atau berisi field non-objek ditolak', () => {
    const invalid: unknown[] = [
      null,
      {},
      'region',
      ['region'],
      [null],
      [[{ id: 'region', area: 'row' }]],
      [1],
    ];
    for (const fields of invalid) {
      expect(parsePivotState(rawPayload({ fields }))).toBeNull();
    }
  });

  it('id field harus string unik, non-kosong, dan dalam batas panjang', () => {
    const validId = 'a'.repeat(MAX_STORED_FIELD_ID_LENGTH);
    expect(
      parsePivotState(rawPayload({ fields: [{ id: validId, area: 'row' }] }))
        ?.fields?.[0]?.id,
    ).toBe(validId);
    expect(
      parsePivotState(
        rawPayload({
          fields: [
            { id: 'a'.repeat(MAX_STORED_FIELD_ID_LENGTH + 1), area: 'row' },
          ],
        }),
      ),
    ).toBeNull();
    const invalid: unknown[] = [
      [42],
      [{ area: 'row' }],
      [{ id: '', area: 'row' }],
      [
        { id: 'region', area: 'row' },
        { id: 'region', area: 'column' },
      ],
    ];
    for (const fields of invalid) {
      expect(parsePivotState(rawPayload({ fields }))).toBeNull();
    }
  });

  it('area harus salah satu enum PivotFieldArea', () => {
    for (const area of AREAS) {
      expect(
        parsePivotState(rawPayload({ fields: [{ id: 'f', area }] })),
      ).not.toBeNull();
    }
    const invalid: unknown[] = ['bogus', '', 1, null, undefined, 'ROW'];
    for (const area of invalid) {
      expect(
        parsePivotState(rawPayload({ fields: [{ id: 'f', area }] })),
      ).toBeNull();
    }
  });

  it('sortOrder hanya asc atau desc', () => {
    for (const sortOrder of ['asc', 'desc']) {
      expect(
        parsePivotState(
          rawPayload({ fields: [{ id: 'f', area: 'row', sortOrder }] }),
        )?.fields?.[0]?.sortOrder,
      ).toBe(sortOrder);
    }
    for (const sortOrder of ['up', '', 1, null, true]) {
      expect(
        parsePivotState(
          rawPayload({ fields: [{ id: 'f', area: 'row', sortOrder }] }),
        ),
      ).toBeNull();
    }
  });

  it('filterValues harus array nilai JSON primitif yang sah dan terbatas', () => {
    const valid = ['A', 0, -1.5, true, false, null];
    expect(
      parsePivotState(
        rawPayload({
          fields: [{ id: 'f', area: 'row', filterValues: valid }],
        }),
      )?.fields?.[0]?.filterValues,
    ).toEqual(valid);
    expect(
      parsePivotState(
        rawPayload({
          fields: [{ id: 'f', area: 'row', filterValues: [1, true, null] }],
        }),
      ),
    ).not.toBeNull();
    const maxString = 'x'.repeat(MAX_STORED_FILTER_STRING_LENGTH);
    expect(
      parsePivotState(
        rawPayload({
          fields: [{ id: 'f', area: 'row', filterValues: [maxString] }],
        }),
      ),
    ).not.toBeNull();
    const invalid: unknown[] = [
      'A',
      {},
      [{}],
      [['A']],
      [{ a: 1 }],
      ['x'.repeat(MAX_STORED_FILTER_STRING_LENGTH + 1)],
      Array.from({ length: MAX_STORED_FILTER_VALUES + 1 }, () => 1),
    ];
    for (const filterValues of invalid) {
      expect(
        parsePivotState(
          rawPayload({ fields: [{ id: 'f', area: 'row', filterValues }] }),
        ),
      ).toBeNull();
    }
    // Angka overflow JSON menjadi Infinity sehingga ditolak.
    expect(
      parsePivotState(
        '{"version":1,"fields":[{"id":"f","area":"row","filterValues":[1e999]}],"expandedRows":[],"expandedColumns":[]}',
      ),
    ).toBeNull();
    // Tepat di batas masih diterima.
    expect(
      parsePivotState(
        rawPayload({
          fields: [
            {
              id: 'f',
              area: 'row',
              filterValues: Array.from(
                { length: MAX_STORED_FILTER_VALUES },
                () => 'v',
              ),
            },
          ],
        }),
      ),
    ).not.toBeNull();
  });

  it('visible harus boolean bila ada', () => {
    for (const visible of [true, false]) {
      expect(
        parsePivotState(
          rawPayload({ fields: [{ id: 'f', area: 'row', visible }] }),
        )?.fields?.[0]?.visible,
      ).toBe(visible);
    }
    for (const visible of ['true', 1, null, {}]) {
      expect(
        parsePivotState(
          rawPayload({ fields: [{ id: 'f', area: 'row', visible }] }),
        ),
      ).toBeNull();
    }
  });

  it('batas jumlah field dan panjang payload mentah ditegakkan', () => {
    const many = (count: number): StoredPivotFieldState[] =>
      Array.from({ length: count }, (_, index) => ({
        id: `f${index}`,
        area: 'row',
      }));
    expect(
      parsePivotState(rawPayload({ fields: many(MAX_STORED_PIVOT_FIELDS) }))
        ?.fields,
    ).toHaveLength(MAX_STORED_PIVOT_FIELDS);
    expect(
      parsePivotState(
        rawPayload({ fields: many(MAX_STORED_PIVOT_FIELDS + 1) }),
      ),
    ).toBeNull();
    const huge = `{"version":1,"expandedRows":[],"expandedColumns":[],"pad":"${'x'.repeat(MAX_STORED_STATE_LENGTH)}"}`;
    expect(parsePivotState(huge)).toBeNull();
  });

  it('properti asing diabaikan sehingga metadata definisi tidak diimpor', () => {
    const raw = rawPayload({
      fields: [
        {
          id: 'region',
          area: 'row',
          caption: 'Diambil alih',
          dataField: 'evil',
          format: { type: 'number' },
          calculateSummary: 'bukan fungsi',
          allowSorting: false,
          extra: 'abaikan',
        },
      ],
      ['__proto__']: { polluted: true },
      extra: 'abaikan',
    });
    const parsed = parsePivotState(raw);
    expect(parsed?.fields).toEqual([{ id: 'region', area: 'row' }]);
    expect(parsed?.fields?.[0]).not.toHaveProperty('caption');
    expect(parsed?.fields?.[0]).not.toHaveProperty('dataField');
    expect(parsed?.fields?.[0]).not.toHaveProperty('format');
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
  });
});

describe('applyStoredFields — overlay field PV-016', () => {
  it('menimpa state mutable tanpa menyentuh metadata definisi', () => {
    const definitions = baseFields();
    const originalAmount = definitions[2];
    const stored: StoredPivotFieldState[] = [
      {
        id: 'amount',
        area: 'data',
        sortOrder: 'desc',
        filterValues: [1, 'dua'],
        visible: false,
      },
      { id: 'region', area: 'hidden' },
      { id: 'year', area: 'row', sortOrder: 'asc' },
    ];
    const result = applyStoredFields(definitions, stored);
    expect(result.dropped).toEqual([]);
    expect(result.fields.map((field) => field.id)).toEqual([
      'amount',
      'region',
      'year',
    ]);
    const amount = result.fields[0];
    expect(amount.area).toBe('data');
    expect(amount.sortOrder).toBe('desc');
    expect(amount.filterValues).toEqual([1, 'dua']);
    expect(amount.visible).toBe(false);
    // Metadata definisi (asal, caption, format, kalkulator, dll.) utuh.
    expect(amount.dataField).toBe('amount');
    expect(amount.caption).toBe('Nilai');
    expect(amount.format).toEqual(originalAmount.format);
    expect(amount.calculateSummary).toBe(originalAmount.calculateSummary);
    expect(amount.summaryType).toBe('sum');
    // Field tanpa overlay hanya disalin; definisi asli tidak berubah.
    expect(result.fields[2]).toMatchObject({
      id: 'year',
      area: 'row',
      sortOrder: 'asc',
    });
    expect(definitions[0].area).toBe('row');
    expect(definitions[2].area).toBe('data');
    expect(definitions[2].visible).toBeUndefined();
    // Array filterValues adalah salinan, bukan referensi yang sama.
    expect(amount.filterValues).not.toBe(stored[0].filterValues);
  });

  it('urutan field dikenal mengikuti storage dan sisa definisi di akhir', () => {
    const definitions = baseFields();
    const result = applyStoredFields(definitions, [
      { id: 'year', area: 'column' },
      { id: 'region', area: 'row' },
    ]);
    expect(result.fields.map((field) => field.id)).toEqual([
      'year',
      'region',
      'amount',
    ]);
    expect(result.dropped).toEqual([]);
    // Metadata field yang tidak ada di storage tetap berasal dari definisi.
    expect(result.fields[2]).toMatchObject({
      id: 'amount',
      caption: 'Nilai',
      area: 'data',
    });
  });

  it('id tak dikenal dibuang dan dilaporkan tanpa duplikat', () => {
    const definitions = baseFields();
    const result = applyStoredFields(definitions, [
      { id: 'region', area: 'row' },
      { id: 'ghost', area: 'row' },
      { id: 'ghost', area: 'column' },
      { id: 'unknown', area: 'data' },
    ]);
    expect(result.fields.map((field) => field.id)).toEqual([
      'region',
      'year',
      'amount',
    ]);
    expect(result.dropped).toEqual(['ghost', 'unknown']);
  });

  it('entri stored dengan id duplikat memakai kemunculan pertama', () => {
    const result = applyStoredFields(baseFields(), [
      { id: 'region', area: 'hidden' },
      { id: 'region', area: 'row', sortOrder: 'asc' },
    ]);
    const region = result.fields.find((field) => field.id === 'region');
    expect(region?.area).toBe('hidden');
    expect(region?.sortOrder).toBeUndefined();
    expect(result.fields.map((field) => field.id)).toEqual([
      'region',
      'year',
      'amount',
    ]);
  });

  it('fields undefined/kosong mengembalikan salinan definisi tanpa overlay', () => {
    const definitions = baseFields();
    for (const stored of [undefined, []] as const) {
      const result = applyStoredFields(definitions, stored);
      expect(result.fields).toEqual(definitions);
      expect(result.fields).not.toBe(definitions);
      expect(result.dropped).toEqual([]);
      for (const [index, field] of result.fields.entries()) {
        expect(field).not.toBe(definitions[index]);
      }
    }
  });

  it('hasil overlay lolos validatePivotFields', () => {
    const result = applyStoredFields(baseFields(), [
      { id: 'amount', area: 'data' },
      { id: 'year', area: 'row', sortOrder: 'desc' },
      { id: 'region', area: 'column', filterValues: ['A'] },
    ]);
    expect(result.fields.map((field) => field.id)).toEqual([
      'amount',
      'year',
      'region',
    ]);
    expect(validatePivotFields(result.fields)).toEqual([]);
    expect(result.dropped).toEqual([]);
  });

  it('overlay yang membuat model tidak valid jatuh ke definisi asli', () => {
    const definitions = baseFields();
    // Measure terakhir dipindah ke hidden: tidak ada area data lagi.
    const result = applyStoredFields(definitions, [
      { id: 'amount', area: 'hidden' },
    ]);
    expect(result.fields.map((field) => field.id)).toEqual([
      'region',
      'year',
      'amount',
    ]);
    expect(
      result.fields.every((field, index) => field !== definitions[index]),
    ).toBe(true);
    expect(result.fields[2].area).toBe('data');
    expect(result.dropped).toEqual(['amount']);
  });

  it('definisi yang sudah tidak valid tidak menghalangi overlay', () => {
    const invalidDefinitions: readonly PivotField[] = [
      {
        id: 'region',
        dataField: 'region',
        caption: 'Region',
        area: 'row',
      },
    ];
    const result = applyStoredFields(invalidDefinitions, [
      { id: 'region', area: 'hidden' },
    ]);
    expect(result.fields).toHaveLength(1);
    expect(result.fields[0].area).toBe('hidden');
    expect(result.dropped).toEqual([]);
  });

  it('tidak memutasi input definitions maupun storedFields', () => {
    const definitions = baseFields();
    const stored: StoredPivotFieldState[] = [
      {
        id: 'region',
        area: 'column',
        filterValues: ['A'],
      },
    ];
    const definitionsBefore = structuredClone(
      definitions.map((field) => ({
        id: field.id,
        area: field.area,
        caption: field.caption,
      })),
    );
    const storedBefore = structuredClone(stored);
    const result = applyStoredFields(definitions, stored);
    expect(
      definitions.map((field) => ({
        id: field.id,
        area: field.area,
        caption: field.caption,
      })),
    ).toEqual(definitionsBefore);
    expect(stored).toEqual(storedBefore);
    expect(result.fields[0]).not.toBe(definitions[0]);
    expect(result.fields[1]).not.toBe(definitions[1]);
  });
});

describe('pruneExpandedPaths — path ekspansi PV-016', () => {
  it('membuang path yang bukan grup valid dan mempertahankan urutan', () => {
    const paths = [['A'], ['A', 'X'], ['B'], ['B', 'Z'], ['A', 'Hilang']];
    const validGroups = [['A'], ['A', 'X'], ['B'], ['B', 'Z']];
    const result = pruneExpandedPaths(paths, validGroups);
    expect(result).toEqual([['A'], ['A', 'X'], ['B'], ['B', 'Z']]);
    expect(result[0]).not.toBe(paths[0]);
    expect(paths).toHaveLength(5);
  });

  it('menerima iterable grup dan mengembalikan kosong bila tidak ada grup valid', () => {
    const map = new Map<string, readonly string[]>([['["A"]', ['A']]]);
    expect(pruneExpandedPaths([['A'], ['B']], map.values())).toEqual([['A']]);
    expect(pruneExpandedPaths([['A']], [])).toEqual([]);
    expect(pruneExpandedPaths([], [['A']])).toEqual([]);
  });

  it('mempertahankan kemunculan duplikat path valid', () => {
    expect(pruneExpandedPaths([['A'], ['A']], [['A']])).toEqual([['A'], ['A']]);
  });
});

describe('pivot-grid-state — pembungkus format baru', () => {
  it('serializer lama menulis bentuk baru dengan fields kosong', () => {
    const raw = serializePivotStoredExpansion({
      version: 1,
      expandedRows: [['A']],
      expandedColumns: [],
    });
    const json = JSON.parse(raw) as Record<string, unknown>;
    expect(Object.keys(json)).toEqual([
      'version',
      'fields',
      'expandedRows',
      'expandedColumns',
    ]);
    expect(json['fields']).toEqual([]);
  });

  it('parser lama membaca payload lama tanpa fields dan menolak yang rusak', () => {
    expect(
      parsePivotStoredExpansion(
        '{"version":1,"expandedRows":[["A"]],"expandedColumns":[]}',
      ),
    ).toEqual({
      version: 1,
      expandedRows: [['A']],
      expandedColumns: [],
    });
    expect(
      parsePivotStoredExpansion(
        serializePivotState(baseState([{ id: 'region', area: 'row' }])),
      )?.fields,
    ).toEqual([{ id: 'region', area: 'row' }]);
    expect(parsePivotStoredExpansion(null)).toBeNull();
    expect(parsePivotStoredExpansion('{rusak')).toBeNull();
  });
});

describe('toStoredPivotFields — snapshot field aktif PV-016', () => {
  it('hanya menyalin state mutable dan mempertahankan properti yang ada', () => {
    const fields: readonly PivotField[] = [
      {
        id: 'region',
        dataField: 'region',
        caption: 'Region',
        area: 'row',
        allowSorting: false,
        sortOrder: 'desc',
        filterValues: ['A', 1, true, null],
        visible: true,
      },
      {
        id: 'year',
        dataField: 'year',
        caption: 'Tahun',
        area: 'column',
        filterValues: [],
      },
      {
        id: 'amount',
        dataField: 'amount',
        caption: 'Nilai',
        area: 'data',
        visible: false,
      },
    ];

    const stored = toStoredPivotFields(fields);
    expect(stored).toEqual([
      {
        id: 'region',
        area: 'row',
        sortOrder: 'desc',
        filterValues: ['A', 1, true, null],
        visible: true,
      },
      { id: 'year', area: 'column', filterValues: [] },
      { id: 'amount', area: 'data', visible: false },
    ]);
    expect(Object.keys(stored[0] as object)).toEqual([
      'id',
      'area',
      'sortOrder',
      'filterValues',
      'visible',
    ]);
    // Metadata definisi tidak ikut tersimpan dan array filter tidak dibagi.
    expect(JSON.stringify(stored)).not.toContain('caption');
    expect(JSON.stringify(stored)).not.toContain('dataField');
    expect(stored[0]?.filterValues).not.toBe(fields[0]?.filterValues);
  });

  it('daftar kosong/tanpa field menghasilkan snapshot kosong', () => {
    expect(toStoredPivotFields([])).toEqual([]);
  });
});
