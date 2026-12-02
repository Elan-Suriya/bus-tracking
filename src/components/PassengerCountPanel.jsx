import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Cpu,
  History,
  MinusCircle,
  PlusCircle,
  Users,
} from 'lucide-react';
import { CrowdBadge, CapacityProgressBar } from './CrowdIndicators';
import { formatRelativeTime } from '../utils/transitCalculations';
import {
  COUNTER_SOURCES,
  createPassengerCounterAdapter,
} from '../services/passengerCounterAdapter';

export function PassengerCountPanel({
  buses = [],
  stops = [],
  passengerUpdates = [],
  selectedBusId,
  onSelectBus,
  onUpdateCount,
  operatorName = 'Conductor',
  compact = false,
}) {
  const [feedback, setFeedback] = useState(null);
  const [selectedStopId, setSelectedStopId] = useState('');
  const [busy, setBusy] = useState(false);

  const bus = useMemo(
    () => buses.find((b) => b.busId === selectedBusId) || buses[0] || null,
    [buses, selectedBusId]
  );

  const sensorAdapter = useMemo(
    () => createPassengerCounterAdapter(COUNTER_SOURCES.MANUAL_CONDUCTOR),
    []
  );

  const effectiveStopId =
    selectedStopId || bus?.location?.currentStop || bus?.progress?.currentStop?.stopId || stops[0]?.stopId || '';

  const handleDelta = async (delta) => {
    if (!bus || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await onUpdateCount({
        busId: bus.busId,
        delta,
        stopId: effectiveStopId,
        updatedBy: operatorName,
        source: COUNTER_SOURCES.MANUAL_CONDUCTOR,
      });
      if (!res?.ok) {
        setFeedback({ type: 'error', text: res?.error || 'Update blocked.' });
      } else {
        setFeedback({
          type: 'success',
          text:
            delta > 0
              ? `Recorded +${delta} passenger boarded (${res.newCount}/${bus.capacity})`
              : `Recorded ${delta} passenger exited (${res.newCount}/${bus.capacity})`,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const recentLogs = useMemo(() => {
    if (!bus) return [];
    return passengerUpdates.filter((u) => u.busId === bus.busId).slice(0, 6);
  }, [passengerUpdates, bus]);

  if (!bus) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        No buses configured yet. Add a bus from the Admin Dashboard first.
      </div>
    );
  }

  const remainingSeats = Math.max(0, bus.capacity - bus.currentPassengers);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Users className="h-5 w-5 text-blue-600" />
            Passenger Count Management
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Instant real-time sync with passenger dashboard & live map
          </p>
        </div>

        <CrowdBadge
          currentPassengers={bus.currentPassengers}
          capacity={bus.capacity}
          size="lg"
        />
      </div>

      {/* Bus & Stop Selectors */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Assigned / Selected Bus
          </label>
          <select
            value={bus.busId}
            onChange={(e) => {
              onSelectBus?.(e.target.value);
              setSelectedStopId('');
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {buses.map((b) => (
              <option key={b.busId} value={b.busId}>
                {b.busNumber} — {b.route?.routeName || b.routeId}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Current Stop for Log Entry
          </label>
          <select
            value={effectiveStopId}
            onChange={(e) => setSelectedStopId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {stops.map((s) => (
              <option key={s.stopId} value={s.stopId}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Counter KPI Readout */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-blue-50 p-3.5 text-center dark:bg-blue-950/40">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
            Current Onboard
          </span>
          <span className="mt-1 block font-mono text-2xl font-extrabold text-blue-950 dark:text-white">
            {bus.currentPassengers}
          </span>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-3.5 text-center dark:bg-emerald-950/40">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Remaining Seats
          </span>
          <span className="mt-1 block font-mono text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {remainingSeats}
          </span>
        </div>
        <div className="rounded-2xl bg-slate-100 p-3.5 text-center dark:bg-slate-800">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Max Capacity
          </span>
          <span className="mt-1 block font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
            {bus.capacity}
          </span>
        </div>
      </div>

      <div className="mt-4">
        <CapacityProgressBar
          currentPassengers={bus.currentPassengers}
          capacity={bus.capacity}
          showLabels={false}
        />
      </div>

      {/* Primary Conductor Action Buttons */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={busy || bus.currentPassengers >= bus.capacity}
          onClick={() => handleDelta(1)}
          className="flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-5 py-4 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <PlusCircle className="h-6 w-6" />
          <span>PASSENGER BOARDED (+1)</span>
        </button>

        <button
          type="button"
          disabled={busy || bus.currentPassengers <= 0}
          onClick={() => handleDelta(-1)}
          className="flex items-center justify-center gap-2.5 rounded-2xl bg-blue-600 px-5 py-4 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MinusCircle className="h-6 w-6" />
          <span>PASSENGER EXITED (-1)</span>
        </button>
      </div>

      {/* Quick Batch Buttons for busy stops */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {[-3, -2, +2, +3, +5].map((step) => (
          <button
            key={step}
            type="button"
            disabled={
              busy ||
              (step > 0 && bus.currentPassengers + step > bus.capacity) ||
              (step < 0 && bus.currentPassengers + step < 0)
            }
            onClick={() => handleDelta(step)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {step > 0 ? `+${step} Group` : `${step} Group`}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`mt-3 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
            feedback.type === 'error'
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
          }`}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* Hardware / IoT Future Readiness Note */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <div>
          <span className="font-semibold">Automated Counting Ready:</span>{' '}
          {sensorAdapter.description}. Future IR door-beam counters, IoT MQTT gateways,
          or camera AI feeds connect directly to the same validated counter stream.
        </div>
      </div>

      {/* Recent Stop Updates */}
      {!compact && (
        <div className="mt-5">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <History className="h-3.5 w-3.5" />
            Recent Boarding / Exiting Log ({bus.busNumber})
          </h4>
          {recentLogs.length === 0 ? (
            <p className="text-xs text-slate-400">No updates logged for this bus yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {recentLogs.map((log) => (
                <div
                  key={log.updateId}
                  className="flex items-center justify-between px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex w-10 justify-center rounded-md py-0.5 font-mono font-bold ${
                        log.passengerChange > 0
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                      }`}
                    >
                      {log.passengerChange > 0
                        ? `+${log.passengerChange}`
                        : log.passengerChange}
                    </span>
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {log.stopName || 'En Route'}
                      </span>
                      <span className="ml-1.5 text-slate-400">
                        • Count: {log.currentCount}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {formatRelativeTime(log.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
