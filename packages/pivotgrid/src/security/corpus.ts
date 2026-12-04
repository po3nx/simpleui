/**
 * Korpus keamanan PivotGrid (PV-003). Dipakai test dan adapter parity untuk
 * memastikan payload tidak pernah dieksekusi sebagai HTML/formula.
 */

export interface PivotSecurityPayload {
  readonly id: string;
  readonly value: string;
  readonly category: 'xss' | 'formula' | 'path' | 'control';
}

export const PIVOT_SECURITY_PAYLOADS: readonly PivotSecurityPayload[] = [
  {
    id: 'img',
    value: '<img src=x onerror="window.__pivotXss=1">',
    category: 'xss',
  },
  { id: 'svg', value: '"><svg onload="window.__pivotXss=1">', category: 'xss' },
  {
    id: 'script',
    value: '<script>window.__pivotXss=1</script>',
    category: 'xss',
  },
  {
    id: 'anchor',
    value: '<a href="javascript:alert(1)">klik</a>',
    category: 'xss',
  },
  { id: 'entity', value: '&lt;b&gt;bukan html&lt;/b&gt;', category: 'xss' },
  { id: 'formula-eq', value: '=cmd|calc', category: 'formula' },
  { id: 'formula-plus', value: '+62 812', category: 'formula' },
  { id: 'formula-minus', value: '-5+1', category: 'formula' },
  { id: 'formula-at', value: '@SUM(1+1)', category: 'formula' },
  { id: 'formula-tab', value: '\t=1+1', category: 'formula' },
  { id: 'path-pipe', value: 'a|b#c:1', category: 'path' },
  { id: 'path-proto', value: '__proto__', category: 'path' },
  { id: 'path-json', value: '{"polluted":true}', category: 'path' },
  { id: 'control-null', value: 'A\u0000B', category: 'control' },
  { id: 'control-escape', value: 'A\u001b[31m', category: 'control' },
];

export const PIVOT_XSS_PAYLOADS = PIVOT_SECURITY_PAYLOADS.filter(
  (payload) => payload.category === 'xss',
).map((payload) => payload.value);

export const PIVOT_FORMULA_PAYLOADS = PIVOT_SECURITY_PAYLOADS.filter(
  (payload) => payload.category === 'formula',
).map((payload) => payload.value);
