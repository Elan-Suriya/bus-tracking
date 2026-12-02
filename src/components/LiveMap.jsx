import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  LocateFixed,
  MapPin,
  Navigation,
  Radio,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { googleMapsApiKey, isGoogleMapsConfigured } from '../firebase/config';
import { CITY_CENTER } from '../services/demoData';
import {
  calculateDistanceKm,
  estimateEtaMinutes,
  findNearestStop,
  formatDistance,
  formatEtaLabel,
} from '../utils/transitCalculations';
import { CrowdBadge, CapacityProgressBar } from './CrowdIndicators';

// Geographic bounding box for Kaveripuram demo vector map
const BOUNDS = {
  minLat: 10.769,
  maxLat: 10.825,
  minLng: 78.679,
  maxLng: 78.727,
};

function projectToPercent(lat, lng) {
  const x = ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 100;
  const y = (1 - (lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 100;
  return {
    x: Math.max(4, Math.min(96, x)),
    y: Math.max(6, Math.min(94, y)),
  };
}

let googleMapsPromise = null;
function loadGoogleMapsScript(apiKey) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleMapsPromise) return googleMapsPromise;

  googleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google.maps);
    script.onerror = () => reject(new Error('Failed to load Google Maps API'));
    document.head.appendChild(script);
  });

  return googleMapsPromise;
}

export function LiveMap({
  buses = [],
  routes = [],
  stops = [],
  stopsMap = {},
  selectedBusId,
  onSelectBus,
  boardingStopId,
  destinationStopId,
  onSelectStop,
  simulationEnabled = true,
  heightClass = 'h-[420px] md:h-[500px]',
}) {
  const [mapEngine, setMapEngine] = useState(
    isGoogleMapsConfigured ? 'google' : 'demo'
  );
  const [mapsLoadError, setMapsLoadError] = useState('');
  const [userPosition, setUserPosition] = useState(null);
  const [geoMessage, setGeoMessage] = useState('');
  const [visibleRouteFilter, setVisibleRouteFilter] = useState('all');

  const googleMapContainerRef = useRef(null);
  const googleMapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const polylinesRef = useRef([]);
  const infoWindowRef = useRef(null);

  const selectedBus = useMemo(
    () => buses.find((b) => b.busId === selectedBusId) || buses[0] || null,
    [buses, selectedBusId]
  );

  const nearestStopInfo = useMemo(() => {
    if (userPosition) {
      return findNearestStop(userPosition.lat, userPosition.lng, stops);
    }
    if (selectedBus?.location) {
      return findNearestStop(
        selectedBus.location.latitude,
        selectedBus.location.longitude,
        stops
      );
    }
    return { stop: stops[0] || null, distanceKm: 0 };
  }, [userPosition, selectedBus, stops]);

  const filteredRoutes = useMemo(
    () =>
      visibleRouteFilter === 'all'
        ? routes
        : routes.filter((r) => r.routeId === visibleRouteFilter),
    [routes, visibleRouteFilter]
  );

  const filteredBuses = useMemo(
    () =>
      visibleRouteFilter === 'all'
        ? buses
        : buses.filter((b) => b.routeId === visibleRouteFilter),
    [buses, visibleRouteFilter]
  );

  const handleLocateUser = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation unavailable in this browser.');
      return;
    }
    setGeoMessage('Detecting your nearest bus stop...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserPosition(coords);
        const nearest = findNearestStop(coords.lat, coords.lng, stops);
        if (nearest.stop) {
          setGeoMessage(
            `Nearest stop: ${nearest.stop.name} (${formatDistance(nearest.distanceKm)})`
          );
          onSelectStop?.(nearest.stop.stopId);
        }
        if (googleMapInstanceRef.current) {
          googleMapInstanceRef.current.panTo(coords);
        }
      },
      () => {
        setGeoMessage('Location permission denied. Using Kaveripuram city center.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Initialize & update Google Maps when active
  useEffect(() => {
    if (mapEngine !== 'google' || !isGoogleMapsConfigured) return undefined;
    let cancelled = false;

    loadGoogleMapsScript(googleMapsApiKey)
      .then((gmaps) => {
        if (cancelled || !googleMapContainerRef.current) return;

        if (!googleMapInstanceRef.current) {
          googleMapInstanceRef.current = new gmaps.Map(googleMapContainerRef.current, {
            center: { lat: CITY_CENTER.lat, lng: CITY_CENTER.lng },
            zoom: 13,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
          });
          infoWindowRef.current = new gmaps.InfoWindow();
        }

        const map = googleMapInstanceRef.current;

        // Clear previous polylines
        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];

        // Draw route polylines (and use Google Maps Directions API for the selected route)
        filteredRoutes.forEach((route) => {
          const path = (route.stops || [])
            .map((id) => stopsMap[id])
            .filter(Boolean)
            .map((s) => ({ lat: s.latitude, lng: s.longitude }));

          if (path.length >= 2) {
            const poly = new gmaps.Polyline({
              path,
              geodesic: true,
              strokeColor: route.color || '#2563eb',
              strokeOpacity: 0.85,
              strokeWeight: 4,
              map,
            });
            polylinesRef.current.push(poly);

            // Request road-snapped route geometry via Directions API for the active selected bus route
            if (selectedBus?.routeId === route.routeId && path.length <= 10) {
              const directionsService = new gmaps.DirectionsService();
              const origin = path[0];
              const destination = path[path.length - 1];
              const waypoints = path.slice(1, -1).map((loc) => ({
                location: loc,
                stopover: true,
              }));
              directionsService.route(
                {
                  origin,
                  destination,
                  waypoints,
                  travelMode: gmaps.TravelMode.DRIVING,
                },
                (result, status) => {
                  if (status === 'OK' && result?.routes?.[0]?.overview_path) {
                    poly.setPath(result.routes[0].overview_path);
                  }
                }
              );
            }
          }
        });

        // Stop markers
        stops.forEach((stop) => {
          const key = `stop_${stop.stopId}`;
          if (!markersRef.current[key]) {
            const marker = new gmaps.Marker({
              position: { lat: stop.latitude, lng: stop.longitude },
              map,
              title: stop.name,
              icon: {
                path: gmaps.SymbolPath.CIRCLE,
                scale: 6,
                fillColor: '#ffffff',
                fillOpacity: 1,
                strokeColor: '#1d4ed8',
                strokeWeight: 2.5,
              },
            });
            marker.addListener('click', () => {
              onSelectStop?.(stop.stopId);
              infoWindowRef.current?.setContent(
                `<div style="font-family:Inter,sans-serif;padding:4px"><strong>${stop.name}</strong><br/><span style="font-size:12px;color:#475569">${stop.landmark || ''}</span></div>`
              );
              infoWindowRef.current?.open(map, marker);
            });
            markersRef.current[key] = marker;
          }
        });

        // Moving bus markers
        filteredBuses.forEach((bus) => {
          if (!bus.location) return;
          const key = `bus_${bus.busId}`;
          const pos = {
            lat: bus.location.latitude,
            lng: bus.location.longitude,
          };

          if (markersRef.current[key]) {
            markersRef.current[key].setPosition(pos);
          } else {
            const marker = new gmaps.Marker({
              position: pos,
              map,
              title: `${bus.busNumber} (${bus.crowd.label})`,
              label: {
                text: bus.busNumber.slice(-3),
                color: '#ffffff',
                fontSize: '11px',
                fontWeight: 'bold',
              },
              icon: {
                path: gmaps.SymbolPath.FORWARD_CLOSED_ARROW,
                scale: 6,
                fillColor: bus.crowd.colorHex,
                fillOpacity: 1,
                strokeColor: '#0f172a',
                strokeWeight: 1.5,
                rotation: bus.location.heading || 0,
              },
            });
            marker.addListener('click', () => {
              onSelectBus?.(bus.busId);
              infoWindowRef.current?.setContent(
                `<div style="font-family:Inter,sans-serif;padding:4px;min-width:170px">
                  <strong>${bus.busNumber}</strong><br/>
                  <span style="font-size:12px;color:#2563eb">${bus.route?.routeName || ''}</span><br/>
                  <span style="font-size:12px">Passengers: <b>${bus.currentPassengers}/${bus.capacity}</b> (${bus.crowd.availableSeats} free)</span><br/>
                  <span style="font-size:12px">Next Stop: <b>${bus.progress?.nextStop?.name || 'En route'}</b></span>
                </div>`
              );
              infoWindowRef.current?.open(map, marker);
            });
            markersRef.current[key] = marker;
          }
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setMapsLoadError(err.message);
          setMapEngine('demo');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mapEngine, filteredBuses, filteredRoutes, stops, stopsMap, onSelectBus, onSelectStop]);

  const highlightedNextStopId = selectedBus?.progress?.nextStop?.stopId || null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Map Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              mapEngine === 'google'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
            }`}
          >
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            {mapEngine === 'google'
              ? 'GOOGLE MAPS LIVE'
              : simulationEnabled
                ? 'DEMO SIMULATION MODE'
                : 'DEMO MAP (PAUSED)'}
          </span>

          {nearestStopInfo.stop && (
            <span className="hidden items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200 sm:inline-flex dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              Nearest: {nearestStopInfo.stop.name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={visibleRouteFilter}
            onChange={(e) => setVisibleRouteFilter(e.target.value)}
            aria-label="Filter routes on map"
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All Routes ({routes.length})</option>
            {routes.map((r) => (
              <option key={r.routeId} value={r.routeId}>
                {r.routeName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleLocateUser}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
            Near Me
          </button>

          {isGoogleMapsConfigured && (
            <button
              type="button"
              onClick={() =>
                setMapEngine((prev) => (prev === 'google' ? 'demo' : 'google'))
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {mapEngine === 'google' ? 'Vector Map' : 'Google Maps'}
            </button>
          )}
        </div>
      </div>

      {geoMessage && (
        <div className="border-b border-blue-100 bg-blue-50/70 px-4 py-1.5 text-xs font-medium text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300">
          {geoMessage}
        </div>
      )}

      {mapsLoadError && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
          Google Maps unavailable ({mapsLoadError}). Showing Interactive Demo Transit Map.
        </div>
      )}

      {/* Map Viewport */}
      <div className={`relative w-full ${heightClass}`}>
        {mapEngine === 'google' && isGoogleMapsConfigured ? (
          <div ref={googleMapContainerRef} className="h-full w-full" />
        ) : (
          <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-sky-50 via-slate-50 to-emerald-50/70 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
            {/* City Grid & River Backdrop */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <pattern
                  id="cityGrid"
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 8 0 L 0 0 0 8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.15"
                    className="text-slate-300/60 dark:text-slate-700/40"
                  />
                </pattern>
                <marker
                  id="routeArrow"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="3.5"
                  markerHeight="3.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#2563eb" opacity="0.7" />
                </marker>
              </defs>

              <rect width="100" height="100" fill="url(#cityGrid)" />

              {/* Kaveri Canal / River */}
              <path
                d="M -2 64 Q 26 56, 52 63 T 104 54"
                fill="none"
                stroke="#38bdf8"
                strokeOpacity="0.32"
                strokeWidth="3.8"
                strokeLinecap="round"
              />

              {/* Major City Roads */}
              <path
                d="M 10 20 L 90 82 M 15 80 L 88 22 M 50 5 L 50 95 M 6 50 L 95 50"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.9"
                strokeDasharray="1.5 1"
                className="text-slate-300 dark:text-slate-700"
              />

              {/* Route Polylines */}
              {filteredRoutes.map((route) => {
                const pts = (route.stops || [])
                  .map((id) => stopsMap[id])
                  .filter(Boolean)
                  .map((s) => projectToPercent(s.latitude, s.longitude));

                if (pts.length < 2) return null;
                const d = pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
                  .join(' ');

                const isSelectedRoute = selectedBus?.routeId === route.routeId;

                return (
                  <g key={route.routeId}>
                    <path
                      d={d}
                      fill="none"
                      stroke={route.color || '#2563eb'}
                      strokeWidth={isSelectedRoute ? '1.35' : '0.85'}
                      strokeOpacity={isSelectedRoute ? 0.92 : 0.45}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      markerMid="url(#routeArrow)"
                    />
                  </g>
                );
              })}
            </svg>

            {/* City Watermark */}
            <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-sm backdrop-blur dark:bg-slate-900/80 dark:text-slate-300">
              {CITY_CENTER.name} Smart Transit Grid • Live Vector View
            </div>

            {/* Bus Stop Markers */}
            {stops.map((stop) => {
              const pos = projectToPercent(stop.latitude, stop.longitude);
              const isBoarding = boardingStopId === stop.stopId;
              const isDestination = destinationStopId === stop.stopId;
              const isNextStop = highlightedNextStopId === stop.stopId;

              return (
                <button
                  key={stop.stopId}
                  type="button"
                  onClick={() => onSelectStop?.(stop.stopId)}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                  title={`${stop.name} (${stop.landmark})`}
                >
                  <span
                    className={`relative flex h-4 w-4 items-center justify-center rounded-full border-2 shadow-sm transition-transform group-hover:scale-125 ${
                      isBoarding
                        ? 'border-white bg-blue-600 ring-4 ring-blue-400/40'
                        : isDestination
                          ? 'border-white bg-emerald-600 ring-4 ring-emerald-400/40'
                          : isNextStop
                            ? 'border-white bg-amber-500 ring-4 ring-amber-400/50'
                            : 'border-blue-700 bg-white dark:bg-slate-900'
                    }`}
                  >
                    {isNextStop && (
                      <span className="bus-beacon absolute inset-0 rounded-full bg-amber-400" />
                    )}
                  </span>
                  <span
                    className={`mt-1 block whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-semibold shadow-sm transition ${
                      isBoarding || isDestination || isNextStop
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white/90 text-slate-700 opacity-90 group-hover:opacity-100 dark:bg-slate-900/90 dark:text-slate-200'
                    }`}
                  >
                    {stop.name}
                    {isBoarding ? ' (Board)' : isDestination ? ' (Dest)' : isNextStop ? ' (Next)' : ''}
                  </span>
                </button>
              );
            })}

            {/* User Location Marker */}
            {userPosition && (
              <div
                style={{
                  left: `${projectToPercent(userPosition.lat, userPosition.lng).x}%`,
                  top: `${projectToPercent(userPosition.lat, userPosition.lng).y}%`,
                }}
                className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-cyan-500 shadow-lg ring-4 ring-cyan-400/35" />
              </div>
            )}

            {/* Moving Bus Markers */}
            {filteredBuses.map((bus) => {
              if (!bus.location) return null;
              const pos = projectToPercent(
                bus.location.latitude,
                bus.location.longitude
              );
              const isSelected = selectedBus?.busId === bus.busId;
              const isActive = bus.status === 'active';

              return (
                <button
                  key={bus.busId}
                  type="button"
                  onClick={() => onSelectBus?.(bus.busId)}
                  style={{
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transition: 'left 1.8s linear, top 1.8s linear, transform 0.25s ease',
                  }}
                  className={`absolute z-30 -translate-x-1/2 -translate-y-1/2 focus:outline-none ${
                    isSelected ? 'scale-110' : 'hover:scale-105'
                  }`}
                >
                  <div className="relative flex flex-col items-center">
                    {isActive && (
                      <span
                        className="bus-beacon absolute -inset-1 rounded-full"
                        style={{ backgroundColor: bus.crowd.colorHex }}
                      />
                    )}
                    <div
                      className={`relative flex items-center gap-1 rounded-full border-2 px-2 py-1 text-[11px] font-bold text-white shadow-lg ${
                        isSelected
                          ? 'border-slate-900 ring-2 ring-white dark:border-white'
                          : 'border-white'
                      }`}
                      style={{
                        backgroundColor: isActive ? bus.crowd.colorHex : '#64748b',
                      }}
                    >
                      <Navigation
                        className="h-3 w-3 shrink-0"
                        style={{
                          transform: `rotate(${bus.location.heading || 0}deg)`,
                        }}
                      />
                      <span>{bus.busNumber.slice(-3)}</span>
                    </div>
                    <span className="mt-0.5 rounded bg-slate-900/85 px-1.5 py-0.5 text-[9px] font-medium text-white">
                      {bus.crowd.availableSeats} free
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Selected Bus Floating Details Card */}
        {selectedBus && (
          <div className="absolute bottom-3 left-3 right-3 z-40 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-xl backdrop-blur-md sm:left-auto sm:w-80 dark:border-slate-700 dark:bg-slate-900/95">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {selectedBus.busNumber}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      selectedBus.isLiveGps
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    }`}
                  >
                    {selectedBus.isLiveGps ? 'LIVE GPS' : 'SIMULATED'}
                  </span>
                </div>
                <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                  {selectedBus.route?.routeName}
                </p>
              </div>
              <CrowdBadge
                currentPassengers={selectedBus.currentPassengers}
                capacity={selectedBus.capacity}
              />
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/80">
                <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                  Next Stop
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedBus.progress?.nextStop?.name || 'Terminal'}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800/80">
                <span className="block text-[10px] uppercase tracking-wide text-slate-400">
                  {boardingStopId && stopsMap[boardingStopId] ? 'ETA to Your Stop' : 'Next Stop ETA'}
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {(() => {
                    if (boardingStopId && stopsMap[boardingStopId] && selectedBus.location) {
                      const d = calculateDistanceKm(
                        selectedBus.location.latitude,
                        selectedBus.location.longitude,
                        stopsMap[boardingStopId].latitude,
                        stopsMap[boardingStopId].longitude
                      );
                      return `${formatEtaLabel(
                        estimateEtaMinutes(d, selectedBus.location.speedKmh)
                      )} (${formatDistance(d)})`;
                    }
                    return selectedBus.progress?.nextStop?.etaLabel || 'Arriving';
                  })()}
                </span>
              </div>
            </div>

            <div className="mt-2.5">
              <CapacityProgressBar
                currentPassengers={selectedBus.currentPassengers}
                capacity={selectedBus.capacity}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Compass className="h-3.5 w-3.5 text-blue-500" />
                {selectedBus.location?.speedKmh || 25} km/h
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-emerald-500" />
                {selectedBus.crowd.availableSeats} seats available
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Low Crowd (0-40%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Moderate (41-75%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            High Crowd (76-100%)
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          Click any bus or stop marker to inspect live telemetry
        </span>
      </div>
    </div>
  );
}
