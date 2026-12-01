// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useId, useState } from 'react';
import { useCratisComponentsConfig } from '../../configuration/CratisComponentsContext';
import type { PivotDimension } from '../types';
import type { PivotViewerLabels } from '../PivotViewerLabels';
import { ZOOM_MIN, ZOOM_MAX, ZOOM_STEP } from '../utils/utils';

export type ViewMode = 'collection' | 'grouped';

export interface ToolbarProps<TItem extends object> {
  hasFilters: boolean;
  filtersOpen: boolean;
  filteredCount: number;
  viewMode: ViewMode;
  zoomLevel: number;
  activeDimensionKey: string;
  dimensions: PivotDimension<TItem>[];
  activeFilterCount: number;
  /** Heading shown at the left of the toolbar. Omitted entirely when not given. */
  title?: string;
  labels?: PivotViewerLabels;
  onFiltersToggle: () => void;
  onViewModeChange: (mode: ViewMode) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomSlider: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onZoomReset: () => void;
  onZoomChange: (zoom: number) => void;
  onDimensionChange: (key: string) => void;
  filterButtonRef: React.RefObject<HTMLButtonElement | null>;
}

const zoomPercent = (zoomLevel: number) => Math.round(zoomLevel * 100);

/** The zoom field only takes whole percentages, and may be emptied while typing. */
const isZoomInput = (value: string) => value === '' || /^\d+$/.test(value);

const clampZoomPercent = (percent: number) => Math.max(10, Math.min(300, percent));

/**
 * The editable zoom percentage: whether it is being edited, what has been typed, and the handlers that
 * start the edit, take the typing, and apply or abandon it.
 */
const useZoomLevelEditor = (zoomLevel: number, onZoomChange: (zoom: number) => void) => {
  const [isEditingZoom, setIsEditingZoom] = useState(false);
  const [zoomInputValue, setZoomInputValue] = useState('');

  const handleZoomClick = () => {
    setIsEditingZoom(true);
    setZoomInputValue(String(zoomPercent(zoomLevel)));
  };

  const handleZoomInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (isZoomInput(value)) {
      setZoomInputValue(value);
    }
  };

  const applyZoomInput = () => {
    const numValue = parseInt(zoomInputValue, 10);
    if (!isNaN(numValue)) {
      onZoomChange(clampZoomPercent(numValue) / 100);
    }
    setIsEditingZoom(false);
  };

  const handleZoomInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      applyZoomInput();
    } else if (e.key === 'Escape') {
      setIsEditingZoom(false);
    }
  };

  const handleZoomInputBlur = () => {
    applyZoomInput();
  };

  return { isEditingZoom, zoomInputValue, handleZoomClick, handleZoomInputChange, handleZoomInputKeyDown, handleZoomInputBlur };
};

type ZoomLevelEditor = ReturnType<typeof useZoomLevelEditor>;

interface FilterButton {
  filterButtonRef: React.RefObject<HTMLButtonElement | null>;
  filtersOpen: boolean;
  onFiltersToggle: () => void;
  filterLabel: string;
  activeFilterCount: number;
  filterBadgeId: string;
}

const renderFilterButton = ({ filterButtonRef, filtersOpen, onFiltersToggle, filterLabel, activeFilterCount, filterBadgeId }: FilterButton) => {
  const hasActiveFilters = activeFilterCount > 0;
  return (
    <button
      ref={filterButtonRef}
      type="button"
      className={`pv-filter-icon-button ${filtersOpen ? 'active' : ''}`}
      onClick={onFiltersToggle}
      aria-label={filterLabel}
      aria-describedby={hasActiveFilters ? filterBadgeId : undefined}
      title={filterLabel}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
      </svg>
      {hasActiveFilters && (
        <span id={filterBadgeId} className="pv-filter-badge">{activeFilterCount}</span>
      )}
    </button>
  );
};

const renderZoomLevel = (zoomLevel: number, editor: ZoomLevelEditor, editZoomLevelLabel: string | undefined) =>
  editor.isEditingZoom ? (
    <input
      type="text"
      className="pv-zoom-level-input"
      value={editor.zoomInputValue}
      onChange={editor.handleZoomInputChange}
      onKeyDown={editor.handleZoomInputKeyDown}
      onBlur={editor.handleZoomInputBlur}
      autoFocus
    />
  ) : (
    <span className="pv-zoom-level" onClick={editor.handleZoomClick} title={editZoomLevelLabel ?? 'Click to edit zoom level'}>
      {zoomPercent(zoomLevel)}%
    </span>
  );

const renderZoomSlider = (zoomLevel: number, onZoomSlider: ToolbarProps<object>['onZoomSlider'], labels: PivotViewerLabels | undefined) => (
  <input
    type="range"
    aria-label={labels?.zoomLevel ?? 'Zoom level'}
    className="pv-zoom-slider"
    min={ZOOM_MIN}
    max={ZOOM_MAX}
    step={ZOOM_STEP}
    value={zoomLevel}
    onChange={onZoomSlider}
    title={labels?.zoom?.(zoomPercent(zoomLevel)) ?? `Zoom: ${zoomPercent(zoomLevel)}%`}
  />
);

const renderZoomResetButton = (onZoomReset: () => void, resetZoomLabel: string | undefined) => (
  <button
    type="button"
    onClick={onZoomReset}
    title={resetZoomLabel ?? 'Reset zoom'}
    className="pv-zoom-reset"
  >
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M3 21v-5h5" />
    </svg>
  </button>
);

type ZoomControls = Pick<ToolbarProps<object>, 'zoomLevel' | 'labels' | 'onZoomIn' | 'onZoomOut' | 'onZoomSlider' | 'onZoomReset'>;

const renderZoomControls = ({ zoomLevel, labels, onZoomIn, onZoomOut, onZoomSlider, onZoomReset }: ZoomControls, editor: ZoomLevelEditor) => (
  <div className="pv-zoom-controls">
    <button
      type="button"
      onClick={onZoomOut}
      disabled={zoomLevel <= ZOOM_MIN}
      title={labels?.zoomOut ?? 'Zoom out'}
    >
      −
    </button>
    {renderZoomSlider(zoomLevel, onZoomSlider, labels)}
    {renderZoomLevel(zoomLevel, editor, labels?.editZoomLevel)}
    {renderZoomResetButton(onZoomReset, labels?.resetZoom)}
    <button
      type="button"
      onClick={onZoomIn}
      disabled={zoomLevel >= ZOOM_MAX}
      title={labels?.zoomIn ?? 'Zoom in'}
    >
      +
    </button>
  </div>
);

const renderViewToggle = (viewMode: ViewMode, onViewModeChange: (mode: ViewMode) => void, labels: PivotViewerLabels | undefined) => (
  <div className="pv-view-toggle">
    <button
      type="button"
      className={viewMode === 'collection' ? 'active' : ''}
      onClick={() => onViewModeChange('collection')}
    >
      {labels?.collection ?? 'Collection'}
    </button>
    <button
      type="button"
      className={viewMode === 'grouped' ? 'active' : ''}
      onClick={() => onViewModeChange('grouped')}
    >
      {labels?.grouped ?? 'Grouped'}
    </button>
  </div>
);

const renderDimensionSelect = <TItem extends object>(
  { activeDimensionKey, dimensions, onDimensionChange }: Pick<ToolbarProps<TItem>, 'activeDimensionKey' | 'dimensions' | 'onDimensionChange'>,
  sortByLabel: string | undefined,
) => (
  <label className="pv-dimension-select">
    <span>{sortByLabel ?? 'Sort by'}</span>
    <select
      value={activeDimensionKey}
      onChange={(event) => onDimensionChange(event.target.value)}
    >
      {dimensions.map((dimension) => (
        <option key={dimension.key} value={dimension.key}>
          {dimension.label}
        </option>
      ))}
    </select>
  </label>
);

export function Toolbar<TItem extends object>(props: ToolbarProps<TItem>) {
  const {
    hasFilters,
    filtersOpen,
    filteredCount,
    viewMode,
    activeFilterCount,
    title,
    labels,
    onFiltersToggle,
    onViewModeChange,
    onZoomChange,
    filterButtonRef,
  } = props;
  const zoomLevelEditor = useZoomLevelEditor(props.zoomLevel, onZoomChange);
  const { messages } = useCratisComponentsConfig();
  const filterLabel = labels?.filters ?? messages?.filter?.label ?? 'Filters';
  const filterBadgeId = useId();

  return (
    <header className="pv-toolbar">
      <div className="pv-toolbar-left">
        {hasFilters && renderFilterButton({ filterButtonRef, filtersOpen, onFiltersToggle, filterLabel, activeFilterCount, filterBadgeId })}
        {title && <span className="pv-title">{title}</span>}
        <span className="pv-count">{labels?.itemCount?.(filteredCount) ?? `${filteredCount} events`}</span>
      </div>
      <div className="pv-toolbar-right">
        {renderZoomControls(props, zoomLevelEditor)}
        {renderViewToggle(viewMode, onViewModeChange, labels)}
        {renderDimensionSelect(props, labels?.sortBy)}
      </div>
    </header>
  );
}
