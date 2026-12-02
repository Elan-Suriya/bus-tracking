import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  MapPin,
  Play,
  Radio,
  Satellite,
  ShieldAlert,
  Square,
  StepForward,
} from 'lucide-react';
import { PassengerCountPanel } from '../components/PassengerCountPanel';
import { useDriverGps } from '../hooks/useDriverGps';
import { formatRelativeTime } from '../utils/transitCalculations';

export function DriverDashboard({
  user,
  enrichedBuses,
  stops,
  trips,
  passengerUpdates,
  onOpenAuth,
  onQuickDriverLogin,
  onStartTrip,
  onEndTrip,
  onPushLocation,
  onAdvanceStop,
  onUpdatePassengerCount,
}) {
  const isCrew =
    user && ['driver', 'conductor', 'admin'].includes(user.role);

  const [selectedBusId, setSelectedBusId] = useState(
    user?.assignedBusId || enrichedBuses[0]?.busId || 'bus-1'
  );
  const [useRealGps, setUseRealGps] = useState(true);
  const [shareLocationActive, setShareLocationActive] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const simFallbackTimerRef = useRef(null);

  const bus = useMemo(
    () =>
      enrichedBuses.find((b) => b.busId === selectedBusId) ||
      enrichedBuses[0] ||
      null,
    [enrichedBuses, selectedBusId]
  );

  const activeTrip = useMemo(
    () =>
      trips.find((t) => t.busId === bus?.busId && t.status === 'active') || null,
    [trips, bus]
  );

  const handleGpsUpdate = useCallback(
    async (coords) => {
      if (!bus || !shareLocationActive) return;
      await onPushLocation({
        busId: bus.busId,
        latitude: coords.latitude,
        longitude: coords.longitude,
        speedKmh: coords.speedKmh,
        heading: coords.heading,
        source: 'DRIVER_GPS',
      });
    },
    [bus, shareLocationActive, onPushLocation]
  );

  const { gpsStatus, errorMessage, lastCoords, startTracking, stopTracking } =
    useDriverGps({ onPositionUpdate: handleGpsUpdate });

  // Clean up simulated driver movement if driver uses fallback simulation
  useEffect(() => {
    if (simFallbackTimerRef.current) {
      clearInterval(simFallbackTimerRef.current);
      simFallbackTimerRef.current = null;
    }

    if (shareLocationActive && !useRealGps && bus) {
      simFallbackTimerRef.current = setInterval(() => {
        onAdvanceStop(bus.busId);
      }, 4000);
    }

    return () => {
      if (simFallbackTimerRef.current) {
        clearInterval(simFallbackTimerRef.current);
      }
    };
  }, [shareLocationActive, useRealGps, bus, onAdvanceStop]);

  const handleStartTrip = async () => {
    if (!bus) return;
    await onStartTrip({
      busId: bus.busId,
      driverId: user?.userId || bus.driverId,
      driverName: user?.name || bus.driverName,
      useRealGps,
    });
    setShareLocationActive(true);
    if (useRealGps) {
      const started = startTracking();
      if (!started) {
        setStatusNotice(
          'Browser GPS unavailable. Switched telemetry notice — you can enable Demo GPS Fallback below.'
        );
      } else {
        setStatusNotice(`Trip started for ${bus.busNumber}. Sharing live GPS updates.`);
      }
    } else {
      setStatusNotice(
        `Trip started in DEMO SIMULATION MODE for ${bus.busNumber}.`
      );
    }
  };

  const handleEndTrip = async () => {
    if (!bus) return;
    stopTracking();
    setShareLocationActive(false);
    await onEndTrip({ busId: bus.busId, tripId: activeTrip?.tripId });
    setStatusNotice(`Trip ended for ${bus.busNumber}. Location sharing stopped.`);
  };

  const handleToggleLocationShare = () => {
    if (!bus) return;
    if (shareLocationActive) {
      stopTracking();
      setShareLocationActive(false);
      setStatusNotice('Live location sharing paused.');
    } else {
      setShareLocationActive(true);
      if (useRealGps) {
        startTracking();
      }
      setStatusNotice(
        useRealGps
          ? 'Live GPS sharing enabled.'
          : 'Demo simulated GPS sharing enabled.'
      );
    }
  };

  if (!isCrew) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Driver & Conductor Login Required
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          You are currently signed in as{' '}
          <strong className="capitalize text-slate-800 dark:text-slate-200">
            {user?.role || 'Guest'}
          </strong>
          . Sign in with Driver or Conductor credentials to start trips, share GPS, and
          manage onboard passenger counts.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            Sign In with Email
          </button>
          <button
            type="button"
            onClick={() => onQuickDriverLogin('driver')}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            Demo Driver Login
          </button>
          <button
            type="button"
            onClick={() => onQuickDriverLogin('conductor')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Demo Conductor Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Assigned Bus & Trip Control Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Compass className="h-3.5 w-3.5" />
              {user.role} Console • {user.name}
            </span>
            <h2 className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-white">
              {bus ? `${bus.busNumber} — ${bus.route?.routeName}` : 'Select Assigned Bus'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bus?.busId || ''}
              onChange={(e) => setSelectedBusId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {enrichedBuses.map((b) => (
                <option key={b.busId} value={b.busId}>
                  {b.busNumber} ({b.route?.routeCode || b.routeId})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Trip & GPS Action Buttons */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={handleStartTrip}
            disabled={!bus || bus.status === 'active' && shareLocationActive}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            Start Trip
          </button>

          <button
            type="button"
            onClick={handleEndTrip}
            disabled={!bus || (bus.status !== 'active' && !activeTrip)}
            className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
          >
            <Square className="h-4 w-4" />
            End Trip
          </button>

          <button
            type="button"
            onClick={handleToggleLocationShare}
            disabled={!bus}
            className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
              shareLocationActive
                ? 'bg-blue-600 text-white shadow-sm hover:bg-blue-700'
                : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
            }`}
          >
            <Radio className={`h-4 w-4 ${shareLocationActive ? 'animate-pulse' : ''}`} />
            {shareLocationActive ? 'Sharing Location (ON)' : 'Share Live Location'}
          </button>

          <button
            type="button"
            onClick={() => bus && onAdvanceStop(bus.busId)}
            disabled={!bus}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <StepForward className="h-4 w-4 text-blue-600" />
            Next Stop Reached
          </button>
        </div>

        {/* GPS Mode & Status Telemetry */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                gpsStatus === 'active'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  : gpsStatus === 'denied' || gpsStatus === 'unavailable' || gpsStatus === 'error'
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
              }`}
            >
              <Satellite className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                GPS Tracking Status:{' '}
                <span className="uppercase text-blue-600 dark:text-blue-400">
                  {useRealGps ? gpsStatus : 'demo_simulation'}
                </span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lastCoords
                  ? `Lat ${lastCoords.latitude.toFixed(5)}, Lng ${lastCoords.longitude.toFixed(5)} • ±${lastCoords.accuracy}m • ${lastCoords.speedKmh} km/h`
                  : bus?.location
                    ? `Active Position: ${bus.location.latitude.toFixed(4)}, ${bus.location.longitude.toFixed(4)} (${formatRelativeTime(bus.location.timestamp)})`
                    : 'Waiting for trip start...'}
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <input
              type="checkbox"
              checked={!useRealGps}
              onChange={(e) => {
                const demoMode = e.target.checked;
                setUseRealGps(!demoMode);
                if (demoMode) stopTracking();
              }}
              className="h-4 w-4 rounded accent-blue-600"
            />
            Use Demo Simulation Mode (No GPS)
          </label>
        </div>

        {errorMessage && useRealGps && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {errorMessage}
            </span>
            <button
              type="button"
              onClick={() => setUseRealGps(false)}
              className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 font-bold text-white"
            >
              Switch to Demo Mode
            </button>
          </div>
        )}

        {statusNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {statusNotice}
          </div>
        )}
      </div>

      {/* Main Split: Passenger Count Management + Route Details */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <PassengerCountPanel
            buses={enrichedBuses}
            stops={stops}
            passengerUpdates={passengerUpdates}
            selectedBusId={bus?.busId}
            onSelectBus={setSelectedBusId}
            onUpdateCount={onUpdatePassengerCount}
            operatorName={user.name}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <MapPin className="h-5 w-5 text-emerald-600" />
            Route & Next Stop Details
          </h3>

          {bus && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                  <span className="block text-[10px] font-semibold uppercase text-slate-400">
                    Current Stop
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-slate-900 dark:text-white">
                    {bus.progress?.currentStop?.name || 'Central Stand'}
                  </span>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-900 dark:bg-blue-950/40">
                  <span className="block text-[10px] font-semibold uppercase text-blue-600 dark:text-blue-400">
                    Next Stop
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-blue-900 dark:text-blue-200">
                    {bus.progress?.nextStop?.name || 'Terminal'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Full Route Sequence ({bus.route?.startingPoint} → {bus.route?.destination})
                </span>
                {(bus.progress?.orderedStops || []).map((stop, idx) => {
                  const isNext = bus.progress?.nextStop?.stopId === stop.stopId;
                  const isCurr = bus.progress?.currentStop?.stopId === stop.stopId;
                  return (
                    <div
                      key={stop.stopId}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                        isNext
                          ? 'bg-blue-600 font-bold text-white'
                          : isCurr
                            ? 'bg-emerald-100 font-semibold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
                            : 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <span>
                        {idx + 1}. {stop.name}
                      </span>
                      <span className="text-[11px] opacity-85">
                        {isCurr ? 'Current' : isNext ? 'Next Stop' : stop.zone}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
