import React, { useState } from 'react';
import { LiveMap } from '../components/LiveMap';
import { CrowdBadge } from '../components/CrowdIndicators';

export function LiveMapPage({
  enrichedBuses,
  routes,
  stops,
  stopsMap,
  selectedBusId,
  onSelectBus,
  simulationEnabled,
}) {
  const [boardingStopId, setBoardingStopId] = useState('stop-1');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Kaveripuram Live Transit Map
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any stop marker to set your boarding point, or click a bus to inspect live occupancy.
          </p>
        </div>

        <select
          value={boardingStopId}
          onChange={(e) => setBoardingStopId(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="">No Boarding Stop Selected</option>
          {stops.map((s) => (
            <option key={s.stopId} value={s.stopId}>
              My Stop: {s.name}
            </option>
          ))}
        </select>
      </div>

      <LiveMap
        buses={enrichedBuses}
        routes={routes}
        stops={stops}
        stopsMap={stopsMap}
        selectedBusId={selectedBusId}
        onSelectBus={onSelectBus}
        boardingStopId={boardingStopId}
        onSelectStop={setBoardingStopId}
        simulationEnabled={simulationEnabled}
        heightClass="h-[480px] md:h-[580px]"
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {enrichedBuses.map((b) => (
          <button
            key={b.busId}
            type="button"
            onClick={() => onSelectBus(b.busId)}
            className={`rounded-2xl border p-3 text-left transition ${
              selectedBusId === b.busId
                ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/30'
                : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                {b.busNumber}
              </span>
              <span className="text-[11px] font-bold text-emerald-600">
                {b.crowd.availableSeats} free
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-500">
              Next: {b.progress?.nextStop?.name || 'Terminal'}
            </p>
            <div className="mt-2">
              <CrowdBadge
                currentPassengers={b.currentPassengers}
                capacity={b.capacity}
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
