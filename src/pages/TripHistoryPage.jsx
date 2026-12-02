import React, { useState } from 'react';
import { CheckCircle2, Clock, History, Users } from 'lucide-react';
import { EmptyState } from '../components/StatusStates';
import { formatRelativeTime } from '../utils/transitCalculations';

export function TripHistoryPage({ trips = [], routesMap = {}, passengerUpdates = [] }) {
  const [filterStatus, setFilterStatus] = useState('all');

  const filteredTrips = trips.filter((t) =>
    filterStatus === 'all' ? true : t.status === filterStatus
  );

  const formatDuration = (start, end) => {
    const endMs = end || Date.now();
    const mins = Math.max(1, Math.round((endMs - start) / 60000));
    return `${mins} mins`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <History className="h-5 w-5 text-blue-600" />
            Trip History & Telemetry Logs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track active routes, completed shifts, and passenger load history
          </p>
        </div>

        <div className="flex gap-1.5">
          {['all', 'active', 'completed'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                filterStatus === status
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {filteredTrips.length === 0 ? (
        <EmptyState
          icon={History}
          title="No trips recorded for this filter"
          description="Start a trip from the Driver Dashboard to see live trip records here."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Bus & Driver</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Peak Load</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTrips.map((trip) => (
                  <tr key={trip.tripId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {trip.busNumber || trip.busId}
                      </span>
                      <p className="text-[11px] text-slate-500">{trip.driverName}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-blue-600 dark:text-blue-400">
                      {routesMap[trip.routeId]?.routeName || trip.routeId}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatRelativeTime(trip.startTime)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200">
                      {formatDuration(trip.startTime, trip.endTime)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                        <Users className="h-3.5 w-3.5 text-emerald-600" />
                        {trip.peakPassengers ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          trip.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {trip.status === 'active' ? (
                          <Clock className="h-3 w-3 animate-pulse" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {trip.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Latest Passenger Updates */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
          Latest Passenger Count Audit Stream
        </h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {passengerUpdates.slice(0, 8).map((u) => (
            <div
              key={u.updateId}
              className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
            >
              <div>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {u.busNumber || u.busId}
                </span>{' '}
                <span
                  className={`font-bold ${
                    u.passengerChange > 0 ? 'text-emerald-600' : 'text-blue-600'
                  }`}
                >
                  {u.passengerChange > 0
                    ? `+${u.passengerChange}`
                    : u.passengerChange}
                </span>{' '}
                <span className="text-slate-500">@ {u.stopName}</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {formatRelativeTime(u.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
