import React from 'react';
import { getCrowdStatus } from '../utils/transitCalculations';

export function CrowdBadge({ currentPassengers, capacity, size = 'sm' }) {
  const crowd = getCrowdStatus(currentPassengers, capacity);
  const sizeClass =
    size === 'lg' ? 'px-3 py-1 text-xs font-bold' : 'px-2.5 py-0.5 text-[11px] font-semibold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${sizeClass} ${crowd.badgeClass}`}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: crowd.colorHex }}
      />
      {crowd.label} ({crowd.percentage}%)
    </span>
  );
}

export function CapacityProgressBar({ currentPassengers, capacity, showLabels = true }) {
  const safeCapacity = Math.max(1, Number(capacity) || 50);
  const safeCurrent = Math.min(safeCapacity, Math.max(0, Number(currentPassengers) || 0));
  const crowd = getCrowdStatus(safeCurrent, safeCapacity);

  return (
    <div className="w-full">
      {showLabels && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            Passengers:{' '}
            <strong className="text-slate-900 dark:text-white">
              {safeCurrent} / {safeCapacity}
            </strong>
          </span>
          <span className={`font-semibold ${crowd.textClass}`}>
            {crowd.availableSeats} {crowd.availableSeats === 1 ? 'seat' : 'seats'} free
          </span>
        </div>
      )}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${crowd.barClass}`}
          style={{ width: `${Math.min(100, crowd.percentage)}%` }}
        />
      </div>
    </div>
  );
}
