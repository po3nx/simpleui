/**
 * @simpleuijs/pivotgrid — kontrak publik PivotGrid.
 *
 * PV-002: tipe fields, data source, remote store, options, events, dan API.
 * Implementasi cube/renderer dimulai pada PV-004+.
 */
export const PIVOTGRID_VERSION = '1.0.0';

export type {
  PivotCellClickEvent,
  PivotCellPreparedEvent,
  PivotCellReference,
  PivotDataSourceInput,
  PivotDataType,
  PivotDisposingEvent,
  PivotErrorCode,
  PivotExpandEvent,
  PivotExportedEvent,
  PivotField,
  PivotFieldArea,
  PivotFieldState,
  PivotFormat,
  PivotGridApi,
  PivotGridOptions,
  PivotLoadCell,
  PivotLoadOptions,
  PivotLoadResult,
  PivotState,
  PivotStateChangedEvent,
  PivotStateStoringOptions,
  PivotStore,
  PivotSummaryType,
} from './api/types.js';

export {
  encodePivotPath,
  MAX_PIVOT_PATH_DEPTH,
  MAX_PIVOT_PATH_SEGMENT_LENGTH,
  PivotPathError,
  pivotCellKey,
  validatePivotPath,
} from './security/path.js';

export {
  createPivotFieldModel,
  MAX_PIVOT_LEVELS,
  MAX_PIVOT_MEASURES,
  PivotFieldError,
  validatePivotFields,
  type PivotFieldIssue,
  type PivotFieldModel,
} from './model/fields.js';
export {
  filterPivotMembers,
  inferPivotDataType,
  isPivotBlank,
  sortPivotMembers,
  type PivotSortOptions,
} from './model/members.js';
