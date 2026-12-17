import { describe, expect, it } from 'vitest';
import { NAV_SECTIONS } from './nav.js';
import { findPage, resolveSlug } from './router.js';

describe('resolveSlug', () => {
  it('mengambil slug dari hash', () => {
    expect(resolveSlug('#/tema', NAV_SECTIONS)).toBe('tema');
    expect(resolveSlug('#tema', NAV_SECTIONS)).toBe('tema');
  });

  it('jatuh ke halaman pertama untuk hash kosong atau tidak dikenal', () => {
    expect(resolveSlug('', NAV_SECTIONS)).toBe('pengantar');
    expect(resolveSlug('#/tidak-ada', NAV_SECTIONS)).toBe('pengantar');
  });
});

describe('findPage', () => {
  it('menemukan halaman berdasarkan slug', () => {
    const page = findPage('aksesibilitas', NAV_SECTIONS);
    expect(page?.title).toBe('Aksesibilitas');
    expect(page?.markdown).toContain('WCAG');
  });

  it('menemukan halaman DataGrid dan API reference', () => {
    expect(findPage('datagrid', NAV_SECTIONS)?.title).toBe('DataGrid');
    expect(findPage('pivotgrid', NAV_SECTIONS)?.markdown).toContain(
      'createPivotGrid',
    );
    expect(findPage('datagrid-api', NAV_SECTIONS)?.markdown).toContain(
      'createDataGrid',
    );
    expect(findPage('datagrid-a11y', NAV_SECTIONS)?.markdown).toContain(
      'Keyboard',
    );
    expect(findPage('upgrade', NAV_SECTIONS)?.markdown).toContain('1.0.0-rc.0');
  });

  it('mengembalikan undefined untuk slug tak dikenal', () => {
    expect(findPage('tidak-ada', NAV_SECTIONS)).toBeUndefined();
  });
});
