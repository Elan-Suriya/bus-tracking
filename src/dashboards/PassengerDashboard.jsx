import React, { useMemo, useState } from 'react';
import {
  BusFront,
  Compass,
  Filter,
  Heart,
  LocateFixed,
  MapPin,
  Route as RouteIcon,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { LiveMap } from '../components/LiveMap';
import { BusCard } from '../components/BusCard';
import { EmptyState, LoadingSkeleton } from '../components/StatusStates';
import {
  calculateDistanceKm,
  findNearestStop,
  formatDistance,
} from '../utils/transitCalculations';

export function PassengerDashboard({
  enrichedBuses,
  routes,
  stops,
  stopsMap,
  loading,
  error,
  selectedBusId,
  onSelectBus,
  favoriteRouteIds,
  arrivalAlerts,
  onToggleFavorite,
  onToggleAlert,
  simulationEnabled,
  onOpenFullMap,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [boardingStopId, setBoardingStopId] = useState('stop-2');
  const [destinationStopId, setDestinationStopId] = useState('');
  const [routeFilter, setRouteFilter] = useState('all');
  const [crowdFilter, setCrowdFilter] = useState('all'); // all | low | available
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [nearbySorted, setNearbySorted] = useState(false);
  const [nearbyBanner, setNearbyBanner] = useState('');

  const boardingStop = stopsMap[boardingStopId] || null;
  const destinationStop = stopsMap[destinationStopId] || null;

  const handleFindNearby = () => {
    if (!navigator.geolocation) {
      setNearbySorted(true);
      setNearbyBanner(
        boardingStop
          ? `Sorted buses by distance to ${boardingStop.name}.`
          : 'Sorted buses near city center.'
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = findNearestStop(
          pos.coords.latitude,
          pos.coords.longitude,
          stops
        );
        if (nearest.stop) {
          setBoardingStopId(nearest.stop.stopId);
          setNearbySorted(true);
          setNearbyBanner(
            `Nearest stop detected: ${nearest.stop.name} (${formatDistance(
              nearest.distanceKm
            )} away). Showing closest buses first.`
          );
        }
      },
      () => {
        setNearbySorted(true);
        setNearbyBanner(
          boardingStop
            ? `GPS unavailable — showing closest buses to ${boardingStop.name}.`
            : 'GPS unavailable — showing closest buses to Central Bus Stand.'
        );
      },
      { timeout: 6000 }
    );
  };

  const filteredBuses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = enrichedBuses.filter((bus) => {
      if (routeFilter !== 'all' && bus.routeId !== routeFilter) return false;
      if (favoritesOnly && !favoriteRouteIds.includes(bus.routeId)) return false;

      if (crowdFilter === 'low' && bus.crowd.level !== 'low') return false;
      if (crowdFilter === 'available' && bus.crowd.availableSeats <= 0) return false;

      // Filter by boarding/destination stops if both or either selected
      if (boardingStopId && bus.route?.stops?.length) {
        if (!bus.route.stops.includes(boardingStopId)) return false;
      }
      if (destinationStopId && bus.route?.stops?.length) {
        if (!bus.route.stops.includes(destinationStopId)) return false;
      }

      if (q) {
        const stopNames = (bus.route?.stops || [])
          .map((id) => stopsMap[id]?.name || '')
          .join(' ')
          .toLowerCase();
        const haystack = [
          bus.busNumber,
          bus.route?.routeName,
          bus.route?.startingPoint,
          bus.route?.destination,
          bus.progress?.currentStop?.name,
          bus.progress?.nextStop?.name,
          stopNames,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (nearbySorted || boardingStop) {
      const refPoint = boardingStop || stops[0];
      if (refPoint) {
        return [...list].sort((a, b) => {
          const da = a.location
            ? calculateDistanceKm(
                a.location.latitude,
                a.location.longitude,
                refPoint.latitude,
                refPoint.longitude
              )
            : 999;
          const db = b.location
            ? calculateDistanceKm(
                b.location.latitude,
                b.location.longitude,
                refPoint.latitude,
                refPoint.longitude
              )
            : 999;
          return da - db;
        });
      }
    }

    return list;
  }, [
    enrichedBuses,
    routeFilter,
    favoritesOnly,
    favoriteRouteIds,
    crowdFilter,
    boardingStopId,
    destinationStopId,
    searchQuery,
    stopsMap,
    nearbySorted,
    boardingStop,
    stops,
  ]);

  const activeBusCount = enrichedBuses.filter((b) => b.status === 'active').length;
  const totalAvailableSeats = enrichedBuses.reduce(
    (sum, b) => sum + b.crowd.availableSeats,
    0
  );
  const selectedBus =
    enrichedBuses.find((b) => b.busId === selectedBusId) || filteredBuses[0] || null;

  if (loading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return (
      <EmptyState
        title="Unable to load live transit data"
        description={error}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Top KPI Summary Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Active Buses</span>
            <BusFront className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {activeBusCount}
            <span className="ml-1 text-xs font-medium text-slate-400">
              / {enrichedBuses.length}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Free Seats Fleet</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {totalAvailableSeats}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>City Routes</span>
            <RouteIcon className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {routes.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Saved Routes</span>
            <Heart className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {favoriteRouteIds.length}
          </p>
        </div>
      </div>

      {/* Search & Journey Planner Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search bus #, route, start, or destination..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={boardingStopId}
              onChange={(e) => setBoardingStopId(e.target.value)}
              aria-label="Boarding Stop"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Any Boarding Stop</option>
              {stops.map((s) => (
                <option key={s.stopId} value={s.stopId}>
                  Board: {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={destinationStopId}
              onChange={(e) => setDestinationStopId(e.target.value)}
              aria-label="Destination Stop"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Any Destination Stop</option>
              {stops.map((s) => (
                <option key={s.stopId} value={s.stopId}>
                  To: {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleFindNearby}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <LocateFixed className="h-4 w-4" />
              Nearby
            </button>
          </div>
        </div>

        {/* Secondary Filter Chips */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Filter className="h-3.5 w-3.5" />
            Filters:
          </span>

          <select
            value={routeFilter}
            onChange={(e) => setRouteFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All Routes</option>
            {routes.map((r) => (
              <option key={r.routeId} value={r.routeId}>
                {r.routeName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              setCrowdFilter((prev) => (prev === 'low' ? 'all' : 'low'))
            }
            className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
              crowdFilter === 'low'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Low Crowd Only
          </button>

          <button
            type="button"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
              favoritesOnly
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Heart className={`h-3 w-3 ${favoritesOnly ? 'fill-current' : ''}`} />
            Favourites
          </button>

          {(searchQuery ||
            boardingStopId ||
            destinationStopId ||
            routeFilter !== 'all' ||
            crowdFilter !== 'all' ||
            favoritesOnly) && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setBoardingStopId('');
                setDestinationStopId('');
                setRouteFilter('all');
                setCrowdFilter('all');
                setFavoritesOnly(false);
                setNearbySorted(false);
                setNearbyBanner('');
              }}
              className="ml-auto text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Reset all filters
            </button>
          )}
        </div>

        {nearbyBanner && (
          <div className="mt-2.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            {nearbyBanner}
          </div>
        )}
      </div>

      {/* Live Map + Selected Bus Route Timeline */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <LiveMap
            buses={enrichedBuses}
            routes={routes}
            stops={stops}
            stopsMap={stopsMap}
            selectedBusId={selectedBus?.busId}
            onSelectBus={onSelectBus}
            boardingStopId={boardingStopId}
            destinationStopId={destinationStopId}
            onSelectStop={(stopId) => setBoardingStopId(stopId)}
            simulationEnabled={simulationEnabled}
            heightClass="h-[390px] sm:h-[450px]"
          />
        </div>

        {/* Route & Upcoming Stops Spotlight */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          {selectedBus ? (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                    Route & Stop Progress
                  </span>
                  <h3 className="font-mono text-base font-bold text-slate-900 dark:text-white">
                    {selectedBus.busNumber}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedBus.route?.routeName}
                  </p>
                </div>
                {onOpenFullMap && (
                  <button
                    type="button"
                    onClick={onOpenFullMap}
                    className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Expand Map
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2.5">
                {(selectedBus.progress?.orderedStops || []).map((stop, idx) => {
                  const isCurrent =
                    selectedBus.progress?.currentStop?.stopId === stop.stopId;
                  const isNext =
                    selectedBus.progress?.nextStop?.stopId === stop.stopId;
                  const upcomingMatch = selectedBus.progress?.upcomingStops?.find(
                    (u) => u.stopId === stop.stopId
                  );
                  const isUserBoard = boardingStopId === stop.stopId;
                  const isUserDest = destinationStopId === stop.stopId;

                  return (
                    <div
                      key={stop.stopId}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 transition ${
                        isNext
                          ? 'border border-blue-200 bg-blue-50/80 dark:border-blue-800 dark:bg-blue-950/40'
                          : isCurrent
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                            : 'bg-slate-50/60 dark:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                            isNext
                              ? 'bg-blue-600 text-white ring-4 ring-blue-500/20'
                              : isCurrent
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                            {stop.name}
                          </p>
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            {isCurrent && (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                Current Stop
                              </span>
                            )}
                            {isNext && (
                              <span className="font-bold text-blue-700 dark:text-blue-300">
                                Next Stop
                              </span>
                            )}
                            {isUserBoard && (
                              <span className="rounded bg-blue-600 px-1 text-white">
                                Your Boarding
                              </span>
                            )}
                            {isUserDest && (
                              <span className="rounded bg-emerald-600 px-1 text-white">
                                Your Dest
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right text-[11px]">
                        {upcomingMatch ? (
                          <span className="font-bold text-blue-600 dark:text-blue-400">
                            {upcomingMatch.etaLabel}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {isCurrent ? 'At stop' : 'Scheduled'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Compass}
              title="Select a bus"
              description="Click any bus card or map marker to inspect its upcoming stops."
            />
          )}

          <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
            <Sparkles className="h-4 w-4 shrink-0 text-blue-600" />
            <span>
              ETAs and seat availability refresh automatically in real time as buses move.
            </span>
          </div>
        </div>
      </div>

      {/* Live Bus Cards Grid */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <MapPin className="h-4 w-4 text-blue-600" />
            Available Buses ({filteredBuses.length})
          </h3>
          {boardingStop && (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Showing ETA to <strong className="text-slate-800 dark:text-slate-200">{boardingStop.name}</strong>
            </span>
          )}
        </div>

        {filteredBuses.length === 0 ? (
          <EmptyState
            title="No buses match your current filter"
            description="Try clearing your boarding/destination stop selection or search keyword."
            actionLabel="Show All Buses"
            onAction={() => {
              setSearchQuery('');
              setBoardingStopId('');
              setDestinationStopId('');
              setRouteFilter('all');
              setCrowdFilter('all');
              setFavoritesOnly(false);
            }}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredBuses.map((bus) => {
              const targetStop = boardingStop || bus.progress?.nextStop;
              const hasAlert = Boolean(
                targetStop &&
                  arrivalAlerts.some(
                    (a) => a.busId === bus.busId && a.stopId === targetStop.stopId
                  )
              );

              return (
                <BusCard
                  key={bus.busId}
                  bus={bus}
                  boardingStop={boardingStop}
                  isSelected={selectedBus?.busId === bus.busId}
                  isFavoriteRoute={favoriteRouteIds.includes(bus.routeId)}
                  hasArrivalAlert={hasAlert}
                  onSelect={onSelectBus}
                  onToggleFavorite={onToggleFavorite}
                  onToggleAlert={onToggleAlert}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
