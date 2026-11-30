# SimpleUI API Report

Versi: **1.0.0-rc.0**

> Dihasilkan oleh `pnpm api:report`. API Extractor belum tersedia untuk
> TypeScript 7 (FND-029), sehingga laporan memindai `.d.ts` dan re-export.
> Simbol yang tercantum adalah permukaan publik yang dapat diimpor dari
> `dist/index.d.ts`; detail signature ada di file `.d.ts` dan API reference.

## Ringkasan

| Paket | Versi | Simbol |
| --- | ---: | ---: |
| `@simpleui/angular` | 1.0.0-rc.0 | 5 |
| `@simpleui/charts` | 1.0.0-rc.0 | 1 |
| `@simpleui/core` | 1.0.0-rc.0 | 151 |
| `@simpleui/datagrid` | 1.0.0-rc.0 | 273 |
| `@simpleui/icons` | 1.0.0-rc.0 | 2 |
| `@simpleui/pivotgrid` | 1.0.0-rc.0 | 1 |
| `@simpleui/react` | 1.0.0-rc.0 | 5 |
| `@simpleui/testing` | 1.0.0-rc.0 | 14 |
| `@simpleui/vanilla` | 1.0.0-rc.0 | 9 |
| `@simpleui/vue` | 1.0.0-rc.0 | 5 |

## @simpleui/angular

5 simbol publik.

### class

- `DataGridComponent`

### function

- `createAngularBridge`
- `isBrowserEnvironment`

### interface

- `AdapterBridge`
- `BridgeOptions`

## @simpleui/charts

1 simbol publik.

### const

- `CHARTS_VERSION`

## @simpleui/core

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

## @simpleui/datagrid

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

## @simpleui/icons

2 simbol publik.

### const

- `ICONS_VERSION`

### type

- `IconName`

## @simpleui/pivotgrid

1 simbol publik.

### const

- `PIVOTGRID_VERSION`

## @simpleui/react

5 simbol publik.

### function

- `createReactBridge`
- `DataGrid`

### interface

- `AdapterBridge`
- `BridgeOptions`
- `DataGridProps`

## @simpleui/testing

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

## @simpleui/vanilla

9 simbol publik.

### function

- `createDataGrid`
- `createVanillaBridge`
- `getDataGridInstance`
- `registerJQueryPlugin`

### interface

- `AdapterBridge`
- `BridgeOptions`
- `JQueryStaticLike`
- `VanillaDataGrid`
- `VanillaDataGridOptions`

## @simpleui/vue

5 simbol publik.

### const

- `DataGrid`

### function

- `createVueBridge`

### interface

- `AdapterBridge`
- `BridgeOptions`
- `VueDataGridProps`
