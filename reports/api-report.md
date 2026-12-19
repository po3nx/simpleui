# SimpleUI API Report

Versi: **1.3.0**

> Dihasilkan oleh `pnpm api:report`. API Extractor belum tersedia untuk
> TypeScript 7 (FND-029), sehingga laporan memindai `.d.ts` dan re-export.
> Simbol yang tercantum adalah permukaan publik yang dapat diimpor dari
> `dist/index.d.ts`; detail signature ada di file `.d.ts` dan API reference.

## Ringkasan

| Paket | Versi | Simbol |
| --- | ---: | ---: |
| `@simpleuijs/angular` | 1.3.0 | 7 |
| `@simpleuijs/charts` | 1.3.0 | 1 |
| `@simpleuijs/core` | 1.3.0 | 151 |
| `@simpleuijs/datagrid` | 1.3.0 | 273 |
| `@simpleuijs/icons` | 1.3.0 | 2 |
| `@simpleuijs/pivotgrid` | 1.3.0 | 71 |
| `@simpleuijs/react` | 1.3.0 | 7 |
| `@simpleuijs/testing` | 1.3.0 | 14 |
| `@simpleuijs/vanilla` | 1.3.0 | 14 |
| `@simpleuijs/vue` | 1.3.0 | 7 |

## @simpleuijs/angular

7 simbol publik.

### class

- `DataGridComponent`
- `PivotGridComponent`

### function

- `createAngularBridge`
- `isBrowserEnvironment`

### interface

- `AdapterBridge`
- `AngularPivotGridProps`
- `BridgeOptions`

## @simpleuijs/charts

1 simbol publik.

### const

- `CHARTS_VERSION`

## @simpleuijs/core

151 simbol publik.

### class

- `Announcer`
- `ArrayStore`
- `CachedStore`
- `ComponentKernel`
- `CustomStore`
- `DataError`
- `DisposableBag`
- `Emitter`
- `FocusTrap`
- `RovingTabindex`
- `SecurityError`
- `SimpleUIError`
- `TemplateBridge`
- `Virtualizer`

### const

- `ALLOWED_ATTRIBUTES`
- `ALLOWED_TAGS`
- `DEFAULT_CURRENCY`
- `DEFAULT_LOCALE`
- `DEFAULT_MESSAGES`
- `DEFAULT_TIMEOUT_MS`
- `MAX_FILTER_DEPTH`
- `MAX_FILTER_NODES`
- `MAX_IN_VALUES`
- `MAX_TAKE`
- `SANITIZER_CONFIG`
- `SUI_CLASS`
- `VERSION`

### export

- `ALLOWED_PROTOCOLS`
- `IMAGE_EXTRA_PROTOCOLS`

### function

- `applyFilter`
- `applyPage`
- `applySort`
- `assertBrowser`
- `cacheKeyFor`
- `classNames`
- `createElement`
- `createLayoutService`
- `createLocaleService`
- `createSanitizer`
- `createScheduler`
- `createSelector`
- `createStore`
- `createTemplateBridge`
- `createTimeoutSignal`
- `createVirtualizer`
- `escapeCsvCell`
- `escapeHtml`
- `formatMessage`
- `getDirection`
- `getFocusable`
- `getScrollParent`
- `isActivationKey`
- `isBrowser`
- `isDataError`
- `isDevMode`
- `isEscapeKey`
- `isNavigationKey`
- `isPseudoLocale`
- `isRtlLocale`
- `isSafeUrl`
- `isSecurityError`
- `isSimpleUIError`
- `measureElement`
- `mergeOptions`
- `nextIndex`
- `normalizeOptions`
- `nullPrototypeDict`
- `pseudoLocalize`
- `resolveLocale`
- `resolvePlural`
- `runQuery`
- `safeImageUrl`
- `safeMerge`
- `safeUrl`
- `sanitizeHtml`
- `sanitizeHtmlWithConfig`
- `scrollIntoViewIfNeeded`
- `setAttributes`
- `setStyle`
- `setStyles`
- `summarize`
- `throwIfAborted`
- `toCsv`
- `toDataError`
- `toggleClass`
- `validateFilter`
- `yieldToMain`

### interface

- `AnnouncerOptions`
- `ArrayStoreOptions`
- `CachedStoreOptions`
- `CsvOptions`
- `CustomStoreOptions`
- `DataErrorOptions`
- `ElementOptions`
- `EmitterOptions`
- `FocusTrapOptions`
- `GroupDescriptor`
- `LayoutService`
- `LayoutServiceOptions`
- `LayoutSize`
- `LoadOptions`
- `LoadResult`
- `LocaleOptions`
- `LocaleService`
- `NavigationOptions`
- `NormalizedQuery`
- `PluralForms`
- `ResizeEntryLike`
- `ResizeObserverLike`
- `RovingTabindexOptions`
- `SafeMergeOptions`
- `Sanitizer`
- `SanitizerConfig`
- `SanitizerProvider`
- `Scheduler`
- `SchedulerHost`
- `SortDescriptor`
- `Store`
- `StoreCapabilities`
- `TemplateBridgeOptions`
- `TemplateColumn`
- `TemplateContext`
- `TemplateHandle`
- `TimeoutSignal`
- `VirtualizerOptions`
- `VirtualRange`

### type

- `CoreErrorCode`
- `DataErrorCode`
- `Disposer`
- `EqualityFn`
- `EventListener`
- `EventMap`
- `FilterExpression`
- `FilterOperator`
- `Key`
- `KeyExpr`
- `MessageCatalog`
- `MessageParams`
- `MessageValue`
- `NavigationOrientation`
- `Politeness`
- `SecurityErrorCode`
- `StateListener`
- `StatePatch`
- `SummaryKind`
- `TemplateCallback`
- `TemplatePhase`
- `TemplateRenderer`
- `TemplateSource`
- `TextDirection`
- `VirtualAlign`

## @simpleuijs/datagrid

273 simbol publik.

### class

- `DataGridError`

### const

- `CURRENT_SNAPSHOT_VERSION`
- `DATAGRID_VERSION`
- `DEFAULT_EMPTY_TEXT`
- `DEFAULT_ERROR_MESSAGES`
- `DEFAULT_MAX_SNAPSHOT_SIZE`
- `DEFAULT_STATUS_MESSAGES`
- `MAX_SEARCH_LENGTH`
- `RESIZE_STEP`
- `selectHiddenColumns`
- `SELECTION_COLUMN_ID`
- `selectIsFiltered`
- `selectSelectedKeySet`

### function

- `applyColumnOrder`
- `applyGridFilter`
- `applyGridSort`
- `assertUniqueKeys`
- `attachColumnResize`
- `attachContextMenu`
- `attachGridKeyboard`
- `buildFilterCondition`
- `buildFilterRow`
- `buildGroupEntries`
- `buildKeyIndex`
- `buildSearchFilter`
- `cellValueFor`
- `clampColumnWidth`
- `clampPageIndex`
- `classifyError`
- `clearSort`
- `computeColumnLayout`
- `computeGroupSummary`
- `computeSummary`
- `countHeaderRows`
- `createBatchActions`
- `createCellEditor`
- `createColumnChooser`
- `createDataController`
- `createDefaultState`
- `createEditingModel`
- `createFilterRow`
- `createFocusModel`
- `createFormEditor`
- `createGridStateStore`
- `createGridView`
- `createHeaderFilter`
- `createKeyResolver`
- `createLocalStorageAdapter`
- `createLookupResolver`
- `createMemoryStorage`
- `createPageInfo`
- `createPager`
- `createPersistenceControls`
- `createPrintView`
- `createRowRenderer`
- `createSearchPanel`
- `createSelectionColumn`
- `createSelectionModel`
- `createSessionStorageAdapter`
- `createStatePersistence`
- `createStatusView`
- `createSummaryFooter`
- `createValidationEngine`
- `createVirtualScroll`
- `defaultOperatorForType`
- `describeGridError`
- `downloadCsv`
- `downloadExcel`
- `email`
- `encodeKey`
- `expandDetails`
- `exportColumns`
- `exportCsv`
- `exportExcel`
- `findColumnById`
- `flattenColumns`
- `flattenGroups`
- `formatCellValue`
- `formatRowCell`
- `formatSummary`
- `getVisibleColumns`
- `groupCaption`
- `groupKey`
- `groupLabel`
- `groupRows`
- `guardClipboardText`
- `hasNextPage`
- `isAbortError`
- `isDataGridError`
- `isOperatorAllowed`
- `isRetryable`
- `keyToDomId`
- `minLength`
- `moveColumn`
- `moveColumnTo`
- `nextSortDirection`
- `normalizeColumnModel`
- `normalizeDataGridOptions`
- `numberRange`
- `operatorsForType`
- `pageCountFor`
- `pageForRowIndex`
- `pageRange`
- `paintDetailRow`
- `pattern`
- `printGrid`
- `required`
- `runValidators`
- `sanitizeFilename`
- `selectPageCount`
- `setCellText`
- `skipForPage`
- `sortDirectionFor`
- `sortIndexFor`
- `toggleSort`
- `toGridError`
- `tsvCell`
- `validateGridFilter`
- `valueForExport`
- `visibleColumnIds`

### interface

- `BatchActions`
- `BatchActionsLabels`
- `BatchActionsOptions`
- `CellEditor`
- `CellEvent`
- `CellFormatOptions`
- `ColumnChooser`
- `ColumnChooserOptions`
- `ColumnFormat`
- `ColumnLayout`
- `ColumnLayoutEntry`
- `ColumnModelContext`
- `ColumnOptions`
- `ColumnResizeOptions`
- `ColumnState`
- `ContentReadyEvent`
- `ContextMenu`
- `ContextMenuOptions`
- `CsvExportOptions`
- `CsvExportResult`
- `DataController`
- `DataControllerOptions`
- `DataErrorEvent`
- `DataGridApi`
- `DataGridOptions`
- `DataGridStateSnapshot`
- `DataLoadedEvent`
- `DataLoadingEvent`
- `DetailContext`
- `DetailRowContext`
- `DetailState`
- `DisposingEvent`
- `EditingCanceledEvent`
- `EditingModel`
- `EditingModelOptions`
- `EditingOptions`
- `EditingStartEvent`
- `EditingUiOptions`
- `ExcelExportOptions`
- `ExcelExportResult`
- `ExportedEvent`
- `ExportingEvent`
- `ExportOptions`
- `FilterChangedEvent`
- `FilteringOptions`
- `FilterRow`
- `FilterRowOptions`
- `FilterRowValue`
- `FocusedCell`
- `FocusedCellChangedEvent`
- `FocusModel`
- `FocusModelOptions`
- `FormatSummaryOptions`
- `FormEditor`
- `FormEditorLabels`
- `FormEditorOptions`
- `GridErrorInfo`
- `GridKeyboardOptions`
- `GridState`
- `GridStateStore`
- `GridStatusOptions`
- `GridView`
- `GridViewOptions`
- `GroupingOptions`
- `GroupNode`
- `GroupOptions`
- `GroupViewOptions`
- `HeaderFilter`
- `HeaderFilterOptions`
- `KeyResolver`
- `LookupItem`
- `LookupOptions`
- `LookupResolver`
- `MasterDetailOptions`
- `NormalizeContext`
- `NormalizedDataGridOptions`
- `NormalizedFiltering`
- `OptionChangedEvent`
- `PageChangedEvent`
- `PageInfo`
- `Pager`
- `PagerOptions`
- `PagingOptions`
- `PagingState`
- `PersistenceControls`
- `PersistenceControlsLabels`
- `PersistenceControlsOptions`
- `PrintGridOptions`
- `PrintView`
- `RemoteOperationsConfig`
- `RowEvent`
- `RowRenderer`
- `RowRendererOptions`
- `RowUpdatedEvent`
- `RowUpdatingEvent`
- `SaveFailedEvent`
- `ScrollingOptions`
- `SearchOptions`
- `SearchPanel`
- `SearchPanelOptions`
- `SelectionChangedEvent`
- `SelectionColumnOptions`
- `SelectionModel`
- `SelectionModelOptions`
- `SelectionOptions`
- `Skeleton`
- `SortingChangedEvent`
- `SortingOptions`
- `StateChangedEvent`
- `StatePersistence`
- `StatePersistenceOptions`
- `StateStorage`
- `StateStoringOptions`
- `StatusView`
- `StatusViewOptions`
- `SummaryComputeOptions`
- `SummaryFooter`
- `SummaryFooterOptions`
- `SummaryItem`
- `SummaryOptions`
- `ToggleSortOptions`
- `ValidationContext`
- `ValidationEngine`
- `ValidationEngineOptions`
- `ValidationIssue`
- `VirtualScrollModel`
- `VirtualScrollOptions`
- `VisibleRow`

### type

- `ColumnAlignment`
- `ColumnDataType`
- `ColumnInput`
- `DataGridErrorCode`
- `DataSourceInput`
- `DataStatus`
- `DisplayEntry`
- `Edge`
- `EdgeScope`
- `EditingMode`
- `EditorUiMode`
- `EditSaveStrategy`
- `FilterRowValues`
- `GridStatusKind`
- `GroupDisplayEntry`
- `GroupedEntry`
- `MoveDirection`
- `RemoteOperationsOption`
- `SelectionMode`
- `SortDirection`
- `SummaryType`
- `SummaryValues`
- `ValidationErrors`
- `ValidationErrorsByKey`
- `Validator`

## @simpleuijs/icons

2 simbol publik.

### const

- `ICONS_VERSION`

### type

- `IconName`

## @simpleuijs/pivotgrid

71 simbol publik.

### class

- `PivotCubeError`
- `PivotFieldError`
- `PivotPathError`
- `PivotViewportError`

### const

- `DEFAULT_MAX_PIVOT_CELLS`
- `MAX_PIVOT_LEVELS`
- `MAX_PIVOT_MEASURES`
- `MAX_PIVOT_PATH_DEPTH`
- `MAX_PIVOT_PATH_SEGMENT_LENGTH`
- `PIVOTGRID_VERSION`

### function

- `buildPivotCube`
- `buildPivotLayout`
- `computePivotHeaderWindow`
- `computePivotWindow`
- `createPivotFieldModel`
- `createPivotGrid`
- `encodePivotPath`
- `filterPivotMembers`
- `inferPivotDataType`
- `isPivotBlank`
- `pivotCellKey`
- `sortPivotMembers`
- `validatePivotFields`
- `validatePivotPath`

### interface

- `BuildPivotCubeOptions`
- `PivotCellClickEvent`
- `PivotCellPreparedEvent`
- `PivotCellReference`
- `PivotCellTemplateContext`
- `PivotCube`
- `PivotCubeCell`
- `PivotDisposingEvent`
- `PivotExpandEvent`
- `PivotExportedEvent`
- `PivotField`
- `PivotFieldIssue`
- `PivotFieldModel`
- `PivotFieldState`
- `PivotFormat`
- `PivotGridApi`
- `PivotGridOptions`
- `PivotHeaderAxisWindow`
- `PivotHeaderCell`
- `PivotHeaderGrid`
- `PivotHeaderWindow`
- `PivotHeaderWindowCell`
- `PivotHeaderWindowLevel`
- `PivotHeaderWindowOptions`
- `PivotLayout`
- `PivotLayoutNode`
- `PivotLayoutOptions`
- `PivotLoadCell`
- `PivotLoadOptions`
- `PivotLoadResult`
- `PivotSortOptions`
- `PivotState`
- `PivotStateChangedEvent`
- `PivotStateStoringOptions`
- `PivotStickyHeader`
- `PivotStore`
- `PivotWindow`
- `PivotWindowOptions`

### type

- `PivotDataSourceInput`
- `PivotDataType`
- `PivotErrorCode`
- `PivotFieldArea`
- `PivotLayoutAxis`
- `PivotLayoutGrandTotals`
- `PivotLayoutGrandTotalsPosition`
- `PivotLayoutNodeKind`
- `PivotSummaryType`

## @simpleuijs/react

7 simbol publik.

### function

- `createReactBridge`
- `DataGrid`
- `PivotGrid`

### interface

- `AdapterBridge`
- `BridgeOptions`
- `DataGridProps`
- `PivotGridProps`

## @simpleuijs/testing

14 simbol publik.

### const

- `SECURITY_PAYLOADS`

### function

- `captureAriaSnapshot`
- `createColumns`
- `createLeakTracker`
- `createRowFactory`
- `createRows`
- `createSeededRandom`
- `hashSeed`

### interface

- `FixtureOptions`
- `LeakSnapshot`
- `LeakTracker`
- `PersonRow`
- `SeededRandom`

### type

- `Seed`

## @simpleuijs/vanilla

14 simbol publik.

### function

- `createDataGrid`
- `createVanillaBridge`
- `createVanillaPivotGrid`
- `getDataGridInstance`
- `getPivotGridInstance`
- `registerJQueryPlugin`

### interface

- `AdapterBridge`
- `BridgeOptions`
- `JQueryStaticLike`
- `VanillaDataGrid`
- `VanillaDataGridOptions`
- `VanillaPivotGrid`

### type

- `VanillaPivotGridOptions`
- `VanillaPivotGridPatch`

## @simpleuijs/vue

7 simbol publik.

### const

- `DataGrid`
- `PivotGrid`

### function

- `createVueBridge`

### interface

- `AdapterBridge`
- `BridgeOptions`
- `VueDataGridProps`
- `VuePivotGridProps`
