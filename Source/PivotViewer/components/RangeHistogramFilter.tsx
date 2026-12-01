// Copyright (c) Cratis. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PivotPrimitive } from '../types';
import type { ChangeHandler } from '../../types/ChangeHandler';

export interface RangeHistogramFilterProps {
  values: PivotPrimitive[];
  min: number;
  max: number;
  buckets?: number;
  selectedRange: [number, number] | null;
  onChange: ChangeHandler<[number, number] | null>;
}

interface HistogramBucket {
  start: number;
  end: number;
  count: number;
  maxCount: number;
}

type DragHandle = 'left' | 'right' | 'range';
type NumericRange = [number, number];

interface DragStart {
  x: number;
  range: NumericRange;
}

interface Bounds {
  min: number;
  max: number;
}

const toNumber = (value: PivotPrimitive): number | null => {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
};

const toNumericValues = (values: PivotPrimitive[]) =>
  values.map((v) => toNumber(v)).filter((v): v is number => v !== null);

interface BucketLayout {
  min: number;
  bucketSize: number;
  buckets: number;
}

const countIntoBuckets = (numericValues: number[], { min, bucketSize, buckets }: BucketLayout) => {
  const bucketCounts: number[] = Array(buckets).fill(0);

  numericValues.forEach((value) => {
    const bucketIndex = Math.min(
      Math.floor((value - min) / bucketSize),
      buckets - 1
    );
    if (bucketIndex >= 0 && bucketIndex < buckets) {
      bucketCounts[bucketIndex]++;
    }
  });

  return bucketCounts;
};

const buildHistogram = (
  numericValues: number[],
  { min, max }: Bounds,
  buckets: number
): HistogramBucket[] => {
  const range = max - min;
  if (range <= 0 || numericValues.length === 0) {
    return [];
  }

  const bucketSize = range / buckets;
  const bucketCounts = countIntoBuckets(numericValues, { min, bucketSize, buckets });
  const maxCount = Math.max(...bucketCounts, 1);

  return bucketCounts.map((count, i) => ({
    start: min + i * bucketSize,
    end: min + (i + 1) * bucketSize,
    count,
    maxCount,
  }));
};

const positionOfValue = (value: number, { min, max }: Bounds) => {
  const range = max - min;
  if (range <= 0) return 0;
  return ((value - min) / range) * 100;
};

const dragLeftHandle = (start: NumericRange, deltaValue: number, { min, max }: Bounds): NumericRange => {
  const range = max - min;
  const newRange: NumericRange = [...start];
  newRange[0] = Math.max(min, Math.min(start[0] + deltaValue, newRange[1] - range * 0.01));
  return newRange;
};

const dragRightHandle = (start: NumericRange, deltaValue: number, { min, max }: Bounds): NumericRange => {
  const range = max - min;
  const newRange: NumericRange = [...start];
  newRange[1] = Math.min(max, Math.max(start[1] + deltaValue, newRange[0] + range * 0.01));
  return newRange;
};

const dragWholeRange = (start: NumericRange, deltaValue: number, { min, max }: Bounds): NumericRange => {
  const rangeWidth = start[1] - start[0];
  let newStart = start[0] + deltaValue;
  let newEnd = start[1] + deltaValue;

  if (newStart < min) {
    newStart = min;
    newEnd = min + rangeWidth;
  }
  if (newEnd > max) {
    newEnd = max;
    newStart = max - rangeWidth;
  }

  return [newStart, newEnd];
};

const draggedRange = (handle: DragHandle, start: NumericRange, deltaValue: number, bounds: Bounds): NumericRange => {
  if (handle === 'left') return dragLeftHandle(start, deltaValue, bounds);
  if (handle === 'right') return dragRightHandle(start, deltaValue, bounds);
  if (handle === 'range') return dragWholeRange(start, deltaValue, bounds);
  return [...start];
};

interface FollowDragOptions extends Bounds {
  container: HTMLDivElement;
  handle: DragHandle;
  dragStart: DragStart;
  onChange: ChangeHandler<[number, number] | null>;
  onRelease: () => void;
}

/** Follows the mouse on the document until released. Returns the cleanup that stops following. */
const followDrag = ({ container, handle, dragStart, min, max, onChange, onRelease }: FollowDragOptions) => {
  const rect = container.getBoundingClientRect();
  const range = max - min;

  const handleMouseMove = (e: MouseEvent) => {
    const deltaX = e.clientX - dragStart.x;
    const deltaPercent = (deltaX / rect.width) * 100;
    const deltaValue = (deltaPercent / 100) * range;

    onChange(draggedRange(handle, dragStart.range, deltaValue, { min, max }), { source: 'user', nativeEvent: e });
  };

  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('mouseup', onRelease);

  return () => {
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', onRelease);
  };
};

interface ActiveDragOptions extends Omit<FollowDragOptions, 'container' | 'handle' | 'dragStart'> {
  handle: DragHandle | null;
  dragStart: DragStart | null;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

/** Follows the active drag, if any. Returns the cleanup that stops following, or nothing when no drag is active. */
const followActiveDrag = ({ handle, dragStart, containerRef, ...options }: ActiveDragOptions) => {
  if (!handle || !dragStart) return;
  const container = containerRef.current;
  if (!container) return;

  return followDrag({ container, handle, dragStart, ...options });
};

const isBucketInRange = (bucket: HistogramBucket, range: NumericRange) =>
  bucket.start >= range[0] && bucket.end <= range[1];

const doesBucketOverlapRange = (bucket: HistogramBucket, range: NumericRange) =>
  bucket.end > range[0] && bucket.start < range[1];

const histogramBarClassName = (bucket: HistogramBucket, range: NumericRange) => {
  const isInRange = isBucketInRange(bucket, range);
  const isPartiallyInRange = doesBucketOverlapRange(bucket, range);
  const partialClassName = isPartiallyInRange && !isInRange ? 'partial' : '';
  return `pv-histogram-bar ${isInRange ? 'in-range' : ''} ${partialClassName}`;
};

const formatValue = (value: number) => {
  if (Number.isInteger(value)) return value.toString();
  return value.toFixed(1);
};

export function RangeHistogramFilter({
  values,
  min,
  max,
  buckets = 20,
  selectedRange,
  onChange,
}: RangeHistogramFilterProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState<DragHandle | null>(null);
  const [dragStart, setDragStart] = useState<DragStart | null>(null);

  const numericValues = useMemo(() => toNumericValues(values), [values]);

  const histogram = useMemo(
    () => buildHistogram(numericValues, { min, max }, buckets),
    [numericValues, min, max, buckets]
  );

  const currentRange: NumericRange = selectedRange ?? [min, max];

  const getPositionFromValue = useCallback(
    (value: number) => positionOfValue(value, { min, max }),
    [min, max]
  );

  const handleMouseDown = (
    e: React.MouseEvent,
    handle: DragHandle
  ) => {
    e.preventDefault?.();
    setIsDragging(handle);
    setDragStart({ x: e.clientX, range: [...currentRange] as [number, number] });
  };

  useEffect(() => {
    const handleMouseUp = () => {
      setIsDragging(null);
      setDragStart(null);
    };

    return followActiveDrag({ handle: isDragging, dragStart, containerRef, min, max, onChange, onRelease: handleMouseUp });
  }, [isDragging, dragStart, min, max, onChange]);

  const handleBarClick = (
    bucket: HistogramBucket,
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    onChange([bucket.start, bucket.end], {
      source: 'user',
      nativeEvent: event.nativeEvent,
    });
  };

  const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
    onChange(null, { source: 'user', nativeEvent: event.nativeEvent });
  };

  const leftPos = getPositionFromValue(currentRange[0]);
  const rightPos = getPositionFromValue(currentRange[1]);

  return (
    <div className="pv-range-histogram" ref={containerRef}>
      <div className="pv-histogram-bars">
        {histogram.map((bucket, i) => {
          const heightPercent = (bucket.count / bucket.maxCount) * 100;

          return (
            <button
              key={i}
              className={histogramBarClassName(bucket, currentRange)}
              style={{ height: `${heightPercent}%` }}
              onClick={(event) => handleBarClick(bucket, event)}
              title={`${formatValue(bucket.start)} - ${formatValue(bucket.end)}: ${bucket.count} items`}
              type="button"
            />
          );
        })}
      </div>

      <div className="pv-range-slider">
        <div className="pv-range-track" />
        <div
          className="pv-range-selection"
          style={{
            left: `${leftPos}%`,
            width: `${rightPos - leftPos}%`,
          }}
          onMouseDown={(e) => handleMouseDown(e, 'range')}
        />
        <div
          className="pv-range-handle pv-range-handle-left"
          style={{ left: `${leftPos}%` }}
          onMouseDown={(e) => handleMouseDown(e, 'left')}
        />
        <div
          className="pv-range-handle pv-range-handle-right"
          style={{ left: `${rightPos}%` }}
          onMouseDown={(e) => handleMouseDown(e, 'right')}
        />
      </div>

      <div className="pv-range-labels">
        <span className="pv-range-value">{formatValue(currentRange[0])}</span>
        <span className="pv-range-value">{formatValue(currentRange[1])}</span>
      </div>

      {selectedRange && (
        <button type="button" className="pv-range-clear" onClick={handleClear}>
          Clear Range
        </button>
      )}
    </div>
  );
}
