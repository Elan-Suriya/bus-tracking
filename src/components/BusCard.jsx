import React from 'react';
import {
  Bell,
  BellRing,
  Clock,
  Heart,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Users,
} from 'lucide-react';
import {
  calculateDistanceKm,
  estimateEtaMinutes,
  formatDistance,
  formatEtaLabel,
  formatRelativeTime,
} from '../utils/transitCalculations';
import { CrowdBadge, CapacityProgressBar } from './CrowdIndicators';

export function BusCard({
  bus,
  boardingStop,
  isSelected = false,
  isFavoriteRoute = false,
  hasArrivalAlert = false,
  onSelect,
  onToggleFavorite,
  onToggleAlert,
}) {
  const { route, location, crowd, progress } = bus;

  // Calculate distance & ETA to user's selected boarding stop (or next stop)
  const targetStop = boardingStop || progress?.nextStop;
  const distanceKm =
    location && targetStop
      ? calculateDistanceKm(
          location.latitude,
          location.longitude,
          targetStop.latitude,
          targetStop.longitude
        )
      : 0;
  const etaMinutes = estimateEtaMinutes(distanceKm, location?.speedKmh || 25);

  return (
    <div
      className={`group rounded-2xl border bg-white p-4 shadow-sm transition-all duration-200 hover:shadow-md dark:bg-slate-900 ${
        isSelected
          ? 'border-blue-500 ring-2 ring-blue-500/20 dark:border-blue-400'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Top Row: Bus Number, Live/Sim Badge, Crowd Status, Favorite */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
              {bus.busNumber}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                bus.status === 'active'
                  ? bus.isLiveGps
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  bus.status === 'active' ? 'animate-pulse bg-current' : 'bg-slate-400'
                }`}
              />
              {bus.status === 'active'
                ? bus.isLiveGps
                  ? 'Live GPS'
                  : 'Demo Sim'
                : 'Off Duty'}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <RouteIcon className="h-3.5 w-3.5" />
            {route?.routeName || 'Unassigned Route'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <CrowdBadge
            currentPassengers={bus.currentPassengers}
            capacity={bus.capacity}
          />
          {route && onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(route.routeId)}
              title={isFavoriteRoute ? 'Remove from favourite routes' : 'Save route to favourites'}
              className={`rounded-xl p-1.5 transition ${
                isFavoriteRoute
                  ? 'bg-rose-50 text-rose-500 dark:bg-rose-950/60'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-slate-800'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavoriteRoute ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Location & Arrival Highlights */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
            Current Area
          </span>
          <span className="mt-0.5 block truncate text-xs font-semibold text-slate-900 dark:text-white">
            {progress?.currentStop?.name || 'Kaveripuram'}
          </span>
        </div>

        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-2.5 dark:border-blue-900/50 dark:bg-blue-950/30">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-blue-600 dark:text-blue-400">
            Next Stop
          </span>
          <span className="mt-0.5 block truncate text-xs font-bold text-blue-900 dark:text-blue-200">
            {progress?.nextStop?.name || 'Terminal'}
          </span>
        </div>

        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
            Destination
          </span>
          <span className="mt-0.5 block truncate text-xs font-semibold text-slate-900 dark:text-white">
            {progress?.destinationStop?.name || route?.destination || 'City Center'}
          </span>
        </div>

        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <span className="block text-[10px] font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            {boardingStop ? `ETA @ ${boardingStop.name.split(' ')[0]}` : 'Next Stop ETA'}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <Clock className="h-3 w-3 shrink-0" />
            {formatEtaLabel(etaMinutes)} • {formatDistance(distanceKm)}
          </span>
        </div>
      </div>

      {/* Passenger Count & Live Progress Bar */}
      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
        <CapacityProgressBar
          currentPassengers={bus.currentPassengers}
          capacity={bus.capacity}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-blue-500" />
            Capacity: <strong className="text-slate-700 dark:text-slate-200">{bus.capacity}</strong> •
            Onboard: <strong className="text-slate-700 dark:text-slate-200">{bus.currentPassengers}</strong> •
            Available: <strong className={crowd.textClass}>{crowd.availableSeats}</strong>
          </span>
          <span>Updated {formatRelativeTime(location?.timestamp)}</span>
        </div>
      </div>

      {/* Next 3 Upcoming Stops */}
      {progress?.upcomingStops?.length > 0 && (
        <div className="mt-3">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Next 3 Upcoming Stops
          </span>
          <div className="flex flex-wrap gap-1.5">
            {progress.upcomingStops.map((stop, idx) => (
              <span
                key={stop.stopId}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${
                  idx === 0
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <MapPin className="h-3 w-3" />
                {stop.name} ({stop.etaLabel})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onSelect?.(bus.busId)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            isSelected
              ? 'bg-blue-600 text-white'
              : 'bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60'
          }`}
        >
          <Navigation className="h-3.5 w-3.5" />
          {isSelected ? 'Tracking on Map' : 'Track Live'}
        </button>

        {targetStop && onToggleAlert && (
          <button
            type="button"
            onClick={() => onToggleAlert(bus, targetStop)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              hasArrivalAlert
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {hasArrivalAlert ? (
              <>
                <BellRing className="h-3.5 w-3.5" />
                Alert Active
              </>
            ) : (
              <>
                <Bell className="h-3.5 w-3.5" />
                Notify @ {targetStop.name.split(' ')[0]}
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
