/**
 * @simpleuijs/pivotgrid — kontrak publik PivotGrid.
 *
 * PV-002: tipe fields, data source, remote store, options, events, dan API.
 * PV-004: field model + sort/filter member. PV-005: cube builder sparse.
 * PV-008/PV-009: layout engine dan jendela virtualisasi (dasar renderer).
 * Langkah 3: factory publik `createPivotGrid` diekspor; renderer internal dan
 * modul view tetap tidak diekspor.
 */
export const PIVOTGRID_VERSION = '1.4.0';

export { createPivotGrid } from './create-pivot-grid.js';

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

/**
 * Konteks template sel PivotGrid untuk adapter framework (tipe saja). Field
 * merupakan superset `TemplateContext` dari `@simpleuijs/core`.
 */
export type { PivotCellTemplateContext } from './api/template.js';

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
  buildPivotCube,
  DEFAULT_MAX_PIVOT_CELLS,
  PivotCubeError,
  type BuildPivotCubeOptions,
  type PivotCube,
  type PivotCubeCell,
} from './data/cube.js';
export {
  filterPivotMembers,
  inferPivotDataType,
  isPivotBlank,
  sortPivotMembers,
  type PivotSortOptions,
} from './model/members.js';

export {
  buildPivotLayout,
  type PivotHeaderCell,
  type PivotHeaderGrid,
  type PivotLayout,
  type PivotLayoutAxis,
  type PivotLayoutGrandTotals,
  type PivotLayoutGrandTotalsPosition,
  type PivotLayoutNode,
  type PivotLayoutNodeKind,
  type PivotLayoutOptions,
} from './model/layout.js';
export {
  computePivotWindow,
  PivotViewportError,
  type PivotWindow,
  type PivotWindowOptions,
} from './model/viewport.js';
export {
  computePivotHeaderWindow,
  type PivotHeaderAxisWindow,
  type PivotHeaderWindow,
  type PivotHeaderWindowCell,
  type PivotHeaderWindowLevel,
  type PivotHeaderWindowOptions,
  type PivotStickyHeader,
} from './model/header-window.js';
