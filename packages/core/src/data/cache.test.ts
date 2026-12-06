import { describe, expect, it, vi } from 'vitest';
import { cacheKeyFor, CachedStore } from './cache.js';
import { DataError } from './errors.js';
import type { LoadResult, Store } from './types.js';

interface Row {
  id: number;
  name: string;
}

function createInner(overrides: Partial<Store<Row>> = {}) {
  const calls = { load: 0 };
  const store: Store<Row> = {
    key: 'id',
    capabilities: {
      remote: true,
      sort: true,
      filter: true,
      group: false,
      summary: false,
      paging: true,
      crud: true,
    },
    load: async () => {
      calls.load += 1;
      return { data: [{ id: calls.load, name: 'A' }], totalCount: 1 };
    },
    byKey: async () => undefined,
    insert: async (values) => ({ id: 1, name: 'A', ...values }),
    update: async (key, values) => ({ id: Number(key), name: 'A', ...values }),
    remove: async () => {},
    ...overrides,
  };

  return { store, calls };
}

describe('cacheKeyFor', () => {
  it('menghasilkan kunci sama untuk opsi setara dan berbeda untuk opsi lain', () => {
    expect(cacheKeyFor({ take: 10 })).toBe(cacheKeyFor({ take: 10, skip: 0 }));
    expect(cacheKeyFor({ take: 10 })).not.toBe(cacheKeyFor({ take: 20 }));
  });
});

describe('CachedStore', () => {
  it('mengembalikan hasil cache untuk permintaan identik', async () => {
    const { store, calls } = createInner();
    const cached = new CachedStore(store);

    await cached.load({ take: 10 });
    await cached.load({ take: 10 });

    expect(calls.load).toBe(1);
    expect(cached.size).toBe(1);
  });

  it('memisahkan entri untuk opsi berbeda', async () => {
    const { store, calls } = createInner();
    const cached = new CachedStore(store);

    await cached.load({ take: 10 });
    await cached.load({ take: 20 });

    expect(calls.load).toBe(2);
  });

  it('menghormati TTL', async () => {
    let now = 0;
    const { store, calls } = createInner();
    const cached = new CachedStore(store, { ttlMs: 100, now: () => now });

    await cached.load();
    now = 50;
    await cached.load();
    expect(calls.load).toBe(1);

    now = 101;
    await cached.load();
    expect(calls.load).toBe(2);
  });

  it('membatasi jumlah entri dengan LRU', async () => {
    const { store, calls } = createInner();
    const cached = new CachedStore(store, { maxEntries: 1 });

    await cached.load({ take: 1 });
    await cached.load({ take: 2 });
    await cached.load({ take: 1 });

    expect(calls.load).toBe(3);
    expect(cached.size).toBe(1);
  });

  it('menggabungkan permintaan identik yang berjalan bersamaan', async () => {
    let resolveLoad: ((value: { data: Row[] }) => void) | undefined;
    const { store, calls } = createInner({
      load: () =>
        new Promise((resolve) => {
          calls.load += 1;
          resolveLoad = resolve;
        }),
    });
    const cached = new CachedStore(store);

    const first = cached.load({ take: 5 });
    const second = cached.load({ take: 5 });
    resolveLoad?.({ data: [] });

    await expect(Promise.all([first, second])).resolves.toHaveLength(2);
    expect(calls.load).toBe(1);
  });

  it('melewati cache untuk data sensitif kecuali diizinkan', async () => {
    const first = createInner();
    const guarded = new CachedStore(first.store, { sensitiveData: true });
    await guarded.load();
    await guarded.load();
    expect(first.calls.load).toBe(2);

    const second = createInner();
    const allowed = new CachedStore(second.store, {
      sensitiveData: true,
      cacheSensitiveData: true,
    });
    await allowed.load();
    await allowed.load();
    expect(second.calls.load).toBe(1);
  });

  it('menginvalidasi cache setelah mutasi', async () => {
    const { store, calls } = createInner();
    const cached = new CachedStore(store);

    await cached.load();
    await cached.insert({ name: 'B' });
    await cached.load();

    expect(calls.load).toBe(2);
  });

  it('menolak mutasi bila store tidak mendukung CRUD', async () => {
    const { store } = createInner({
      capabilities: {
        remote: true,
        sort: false,
        filter: false,
        group: false,
        summary: false,
        paging: false,
        crud: false,
      },
    });
    const cached = new CachedStore(store);

    await expect(cached.insert({ name: 'x' })).rejects.toThrowError(
      /SUI-DATA-008/,
    );
  });

  it('mendelegasikan byKey dan mengekspos capabilities', async () => {
    const byKey = vi.fn(async () => ({ id: 1, name: 'A' }));
    const { store } = createInner({ byKey });
    const cached = new CachedStore(store);

    expect((await cached.byKey(1))?.id).toBe(1);
    expect(cached.capabilities.paging).toBe(true);
    expect(cached.key).toBe('id');
  });

  it('clear mengosongkan cache', async () => {
    const { store } = createInner();
    const cached = new CachedStore(store);

    await cached.load();
    cached.clear();

    expect(cached.size).toBe(0);
  });

  describe('pembatalan', () => {
    it('abort caller pertama tidak menolak caller lain yang berbagi permintaan', async () => {
      const leader = new AbortController();
      const follower = new AbortController();
      const { store, calls, signals, resolve } = createControllableInner();
      const cached = new CachedStore(store);

      const first = cached.load({ take: 5, signal: leader.signal });
      const second = cached.load({ take: 5, signal: follower.signal });
      expect(calls.load).toBe(1);

      leader.abort();
      await expect(first).rejects.toMatchObject({ code: 'SUI-DATA-005' });
      // Permintaan bersama tetap hidup untuk caller yang masih menunggu.
      expect(signals[0]?.aborted).toBe(false);

      resolve(0, { data: [{ id: 1, name: 'A' }], totalCount: 1 });
      await expect(second).resolves.toMatchObject({ totalCount: 1 });
      expect(calls.load).toBe(1);
      expect(cached.size).toBe(1);

      // Hasil tetap di-cache dan melayani caller berikutnya.
      await expect(cached.load({ take: 5 })).resolves.toMatchObject({
        totalCount: 1,
      });
      expect(calls.load).toBe(1);
    });

    it('abort caller pengikut hanya menolak promise miliknya sendiri', async () => {
      const follower = new AbortController();
      const { store, calls, signals, resolve } = createControllableInner();
      const cached = new CachedStore(store);

      const first = cached.load({ take: 5 });
      const second = cached.load({ take: 5, signal: follower.signal });
      expect(calls.load).toBe(1);

      follower.abort();
      await expect(second).rejects.toMatchObject({ code: 'SUI-DATA-005' });
      expect(signals[0]?.aborted).toBe(false);

      resolve(0, { data: [{ id: 1, name: 'A' }], totalCount: 1 });
      await expect(first).resolves.toMatchObject({ totalCount: 1 });
      expect(calls.load).toBe(1);
      expect(cached.size).toBe(1);
    });

    it('membatalkan semua caller menghentikan permintaan bersama dan melepas kuncinya', async () => {
      const firstCaller = new AbortController();
      const secondCaller = new AbortController();
      const calls = { load: 0 };
      const signals: Array<AbortSignal | undefined> = [];
      const resolvers: Array<(value: LoadResult<Row>) => void> = [];

      const { store } = createInner({
        load: (options) => {
          calls.load += 1;
          signals.push(options.signal);
          const signal = options.signal;
          return new Promise<LoadResult<Row>>((resolve, reject) => {
            resolvers.push(resolve);
            signal?.addEventListener('abort', () => reject(signal.reason), {
              once: true,
            });
          });
        },
      });
      const cached = new CachedStore(store);

      const first = cached.load({ take: 5, signal: firstCaller.signal });
      const second = cached.load({ take: 5, signal: secondCaller.signal });
      expect(calls.load).toBe(1);

      firstCaller.abort();
      // Satu caller pergi: permintaan dalam masih dibutuhkan caller lain.
      expect(signals[0]?.aborted).toBe(false);

      secondCaller.abort();
      await expect(first).rejects.toMatchObject({ code: 'SUI-DATA-005' });
      await expect(second).rejects.toMatchObject({ code: 'SUI-DATA-005' });
      expect(signals[0]?.aborted).toBe(true);

      // Flush mikro-task agar jalur penolakan permintaan bersama selesai.
      await Promise.resolve();
      await Promise.resolve();
      expect(cached.size).toBe(0);

      // Kunci sudah dilepas: permintaan berikutnya tidak ikut yang dibatalkan.
      const third = cached.load({ take: 5 });
      expect(calls.load).toBe(2);
      expect(signals[1]?.aborted).toBe(false);
      resolvers[1]?.({ data: [{ id: 2, name: 'B' }] });
      await expect(third).resolves.toMatchObject({
        data: [{ id: 2, name: 'B' }],
      });
    });

    it('signal yang sudah dibatalkan tidak memulai permintaan', async () => {
      const abandoned = new AbortController();
      abandoned.abort();
      const { store, calls } = createInner();
      const cached = new CachedStore(store);

      await expect(
        cached.load({ take: 1, signal: abandoned.signal }),
      ).rejects.toMatchObject({ code: 'SUI-DATA-005' });
      expect(calls.load).toBe(0);
      expect(cached.size).toBe(0);
    });

    it('signal yang sudah dibatalkan tidak dilayani dari cache', async () => {
      const { store, calls } = createInner();
      const cached = new CachedStore(store);
      await cached.load({ take: 1 });

      const abandoned = new AbortController();
      abandoned.abort();

      await expect(
        cached.load({ take: 1, signal: abandoned.signal }),
      ).rejects.toMatchObject({ code: 'SUI-DATA-005' });
      expect(calls.load).toBe(1);
      expect(cached.size).toBe(1);
    });

    it('meneruskan alasan DataError dari signal (mis. timeout)', async () => {
      const { store } = createInner();
      const cached = new CachedStore(store);
      const timeout = new AbortController();
      const reason = new DataError('SUI-DATA-004', 'Timeout setelah 30 ms.');
      timeout.abort(reason);

      await expect(cached.load({ signal: timeout.signal })).rejects.toBe(
        reason,
      );
    });
  });
});

/** Store dalam yang hasilnya ditahan sampai test memutuskan kapan selesai. */
function createControllableInner() {
  const calls = { load: 0 };
  const signals: Array<AbortSignal | undefined> = [];
  const resolvers: Array<(value: LoadResult<Row>) => void> = [];

  const { store } = createInner({
    load: (options) => {
      calls.load += 1;
      signals.push(options.signal);
      return new Promise<LoadResult<Row>>((resolve) => {
        resolvers.push(resolve);
      });
    },
  });

  const resolve = (index: number, value: LoadResult<Row>): void => {
    resolvers[index]?.(value);
  };

  return { store, calls, signals, resolve };
}
