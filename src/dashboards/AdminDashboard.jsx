import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BusFront,
  CheckCircle2,
  Database,
  Edit3,
  MapPin,
  Plus,
  RotateCcw,
  Route as RouteIcon,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { CrowdBadge, CapacityProgressBar } from '../components/CrowdIndicators';
import { isFirebaseConfigured } from '../firebase/config';
import { formatRelativeTime } from '../utils/transitCalculations';

export function AdminDashboard({
  user,
  enrichedBuses,
  routes,
  stops,
  trips,
  passengerUpdates,
  onOpenAuth,
  onQuickAdminLogin,
  onSaveBus,
  onDeleteBus,
  onSaveRoute,
  onDeleteRoute,
  onSaveStop,
  onDeleteStop,
  onSeedFirebase,
  onResetDemoData,
}) {
  const [adminTab, setAdminTab] = useState('fleet'); // fleet | buses | routes | analytics
  const [notice, setNotice] = useState('');

  // Bus Form State
  const [editingBusId, setEditingBusId] = useState(null);
  const [busNumber, setBusNumber] = useState('');
  const [busRouteId, setBusRouteId] = useState(routes[0]?.routeId || 'route-101');
  const [busCapacity, setBusCapacity] = useState(50);
  const [busDriverName, setBusDriverName] = useState('');
  const [busConductorName, setBusConductorName] = useState('');
  const [busStatus, setBusStatus] = useState('active');

  // Route Form State
  const [editingRouteId, setEditingRouteId] = useState(null);
  const [routeName, setRouteName] = useState('');
  const [routeStart, setRouteStart] = useState('');
  const [routeDest, setRouteDest] = useState('');
  const [routeStops, setRouteStops] = useState([]);

  // Stop Form State
  const [stopName, setStopName] = useState('');
  const [stopLandmark, setStopLandmark] = useState('');
  const [stopZone, setStopZone] = useState('Central');
  const [stopLat, setStopLat] = useState('10.7945');
  const [stopLng, setStopLng] = useState('78.7055');

  const stats = useMemo(() => {
    const activeBuses = enrichedBuses.filter((b) => b.status === 'active').length;
    const activeTrips = trips.filter((t) => t.status === 'active').length;
    const totalPassengers = enrichedBuses.reduce(
      (sum, b) => sum + (b.currentPassengers || 0),
      0
    );
    const totalCapacity = enrichedBuses.reduce(
      (sum, b) => sum + (b.capacity || 0),
      0
    );
    const avgOccupancy = totalCapacity
      ? Math.round((totalPassengers / totalCapacity) * 100)
      : 0;

    return {
      totalBuses: enrichedBuses.length,
      activeBuses,
      activeTrips,
      completedTrips: trips.filter((t) => t.status === 'completed').length,
      totalPassengers,
      avgOccupancy,
    };
  }, [enrichedBuses, trips]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Administrator Access Required
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Sign in as an Administrator to manage buses, routes, stops, driver assignments,
          and city transit analytics.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
          >
            Admin Sign In
          </button>
          <button
            type="button"
            onClick={() => onQuickAdminLogin('admin')}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            Demo Admin Login
          </button>
        </div>
      </div>
    );
  }

  const handleSaveBusSubmit = async (e) => {
    e.preventDefault();
    if (!busNumber.trim()) return;
    await onSaveBus({
      busId: editingBusId,
      busNumber,
      routeId: busRouteId,
      capacity: Number(busCapacity),
      driverName: busDriverName || 'Assigned Driver',
      conductorName: busConductorName || 'Assigned Conductor',
      status: busStatus,
    });
    setNotice(
      editingBusId
        ? `Updated bus ${busNumber.toUpperCase()}.`
        : `Added new bus ${busNumber.toUpperCase()} to fleet.`
    );
    setEditingBusId(null);
    setBusNumber('');
    setBusDriverName('');
    setBusConductorName('');
    setBusCapacity(50);
  };

  const handleEditBus = (bus) => {
    setEditingBusId(bus.busId);
    setBusNumber(bus.busNumber);
    setBusRouteId(bus.routeId);
    setBusCapacity(bus.capacity);
    setBusDriverName(bus.driverName || '');
    setBusConductorName(bus.conductorName || '');
    setBusStatus(bus.status || 'active');
    setAdminTab('buses');
  };

  const handleSaveRouteSubmit = async (e) => {
    e.preventDefault();
    if (!routeName.trim() || routeStops.length < 2) {
      setNotice('Please provide a route name and select at least 2 bus stops.');
      return;
    }
    await onSaveRoute({
      routeId: editingRouteId,
      routeName,
      startingPoint: routeStart || stops.find((s) => s.stopId === routeStops[0])?.name || 'Start',
      destination:
        routeDest ||
        stops.find((s) => s.stopId === routeStops[routeStops.length - 1])?.name ||
        'End',
      stops: routeStops,
    });
    setNotice(`Saved route "${routeName}".`);
    setEditingRouteId(null);
    setRouteName('');
    setRouteStart('');
    setRouteDest('');
    setRouteStops([]);
  };

  const handleSaveStopSubmit = async (e) => {
    e.preventDefault();
    if (!stopName.trim()) return;
    await onSaveStop({
      name: stopName,
      landmark: stopLandmark,
      zone: stopZone,
      latitude: Number(stopLat),
      longitude: Number(stopLng),
    });
    setNotice(`Added new bus stop "${stopName}".`);
    setStopName('');
    setStopLandmark('');
  };

  return (
    <div className="space-y-5">
      {/* Admin KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Fleet</span>
            <BusFront className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.totalBuses}{' '}
            <span className="text-xs font-semibold text-emerald-600">
              ({stats.activeBuses} active)
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Trips Overview</span>
            <Activity className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.activeTrips}{' '}
            <span className="text-xs font-medium text-slate-400">
              active • {stats.completedTrips} done
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Passengers Onboard</span>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-blue-600 dark:text-blue-400">
            {stats.totalPassengers}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Fleet Occupancy</span>
            <BarChart3 className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.avgOccupancy}%
          </p>
        </div>
      </div>

      {/* Admin Navigation Tabs & Data Utilities */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'fleet', label: 'Live Fleet Monitor', icon: Shield },
            { id: 'buses', label: 'Buses & Crew', icon: BusFront },
            { id: 'routes', label: 'Routes & Stops', icon: RouteIcon },
            { id: 'analytics', label: 'Trips & Stats', icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAdminTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  adminTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {isFirebaseConfigured ? (
            <button
              type="button"
              onClick={async () => {
                await onSeedFirebase();
                setNotice('Sample data seeded to Firebase Firestore!');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Database className="h-3.5 w-3.5" />
              Seed Firestore Data
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setNotice('Reset demo fleet, routes, and stops to defaults.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* TAB 1: LIVE FLEET MONITOR */}
      {adminTab === 'fleet' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Bus & Crew</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Live Coordinates</th>
                  <th className="px-4 py-3">Passenger Load</th>
                  <th className="px-4 py-3">Crowd</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {enrichedBuses.map((bus) => (
                  <tr key={bus.busId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {bus.busNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Driver: {bus.driverName} • Cond: {bus.conductorName}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-blue-600 dark:text-blue-400">
                      {bus.route?.routeName || bus.routeId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {bus.location
                          ? `${bus.location.latitude.toFixed(4)}, ${bus.location.longitude.toFixed(4)}`
                          : 'N/A'}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {bus.isLiveGps ? 'Real GPS' : 'Demo Simulation'} •{' '}
                        {formatRelativeTime(bus.location?.timestamp)}
                      </div>
                    </td>
                    <td className="w-44 px-4 py-3">
                      <CapacityProgressBar
                        currentPassengers={bus.currentPassengers}
                        capacity={bus.capacity}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <CrowdBadge
                        currentPassengers={bus.currentPassengers}
                        capacity={bus.capacity}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleEditBus(bus)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                        title="Edit Bus"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBus(bus.busId);
                          setNotice(`Deleted bus ${bus.busNumber}.`);
                        }}
                        className="ml-1 rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                        title="Delete Bus"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MANAGE BUSES & CREW */}
      {adminTab === 'buses' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveBusSubmit}
            className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Plus className="h-4 w-4 text-blue-600" />
              {editingBusId ? 'Edit Bus & Crew Assignment' : 'Add New Bus'}
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Bus Number
              </label>
              <input
                type="text"
                required
                value={busNumber}
                onChange={(e) => setBusNumber(e.target.value)}
                placeholder="TN-45-SC-404"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm uppercase outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Assign Route
                </label>
                <select
                  value={busRouteId}
                  onChange={(e) => setBusRouteId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {routes.map((r) => (
                    <option key={r.routeId} value={r.routeId}>
                      {r.routeName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Max Capacity
                </label>
                <input
                  type="number"
                  min={15}
                  max={100}
                  value={busCapacity}
                  onChange={(e) => setBusCapacity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Assign Driver
                </label>
                <input
                  type="text"
                  value={busDriverName}
                  onChange={(e) => setBusDriverName(e.target.value)}
                  placeholder="Ramesh Kumar"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Assign Conductor
                </label>
                <input
                  type="text"
                  value={busConductorName}
                  onChange={(e) => setBusConductorName(e.target.value)}
                  placeholder="Suresh M."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Operational Status
              </label>
              <select
                value={busStatus}
                onChange={(e) => setBusStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="active">Active (In Service)</option>
                <option value="inactive">Inactive (Depot)</option>
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                {editingBusId ? 'Save Changes' : 'Add Bus to Fleet'}
              </button>
              {editingBusId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBusId(null);
                    setBusNumber('');
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {enrichedBuses.map((b) => (
              <div
                key={b.busId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {b.busNumber}
                    </span>
                    <CrowdBadge
                      currentPassengers={b.currentPassengers}
                      capacity={b.capacity}
                    />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {b.route?.routeName} • Cap: {b.capacity} • Driver: {b.driverName} •
                    Cond: {b.conductorName}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditBus(b)}
                    className="rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBus(b.busId)}
                    className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ROUTES & STOPS */}
      {adminTab === 'routes' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Manage Routes */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <RouteIcon className="h-4 w-4 text-blue-600" />
              Create / Manage Bus Routes
            </h3>
            <form onSubmit={handleSaveRouteSubmit} className="space-y-3">
              <input
                type="text"
                required
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="404 - University Ring Express"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={routeStart}
                  onChange={(e) => setRouteStart(e.target.value)}
                  placeholder="Starting Point"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="text"
                  value={routeDest}
                  onChange={(e) => setRouteDest(e.target.value)}
                  placeholder="Destination"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Select Route Stops (in order, min 2):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {stops.map((s) => {
                    const selected = routeStops.includes(s.stopId);
                    return (
                      <button
                        key={s.stopId}
                        type="button"
                        onClick={() =>
                          setRouteStops((prev) =>
                            selected
                              ? prev.filter((id) => id !== s.stopId)
                              : [...prev, s.stopId]
                          )
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          selected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-blue-600 py-2 text-sm font-bold text-white hover:bg-blue-700"
              >
                Save Bus Route
              </button>
            </form>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-3 dark:divide-slate-800 dark:border-slate-800">
              {routes.map((r) => (
                <div key={r.routeId} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {r.routeName}
                    </p>
                    <p className="text-slate-500">
                      {r.startingPoint} → {r.destination} ({r.stops?.length || 0} stops)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRoute(r.routeId)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Manage Stops */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <MapPin className="h-4 w-4 text-emerald-600" />
              Add & Manage Bus Stops ({stops.length})
            </h3>
            <form onSubmit={handleSaveStopSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={stopName}
                  onChange={(e) => setStopName(e.target.value)}
                  placeholder="Stop Name (e.g. Science Park)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="text"
                  value={stopZone}
                  onChange={(e) => setStopZone(e.target.value)}
                  placeholder="Zone (e.g. North)"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <input
                type="text"
                value={stopLandmark}
                onChange={(e) => setStopLandmark(e.target.value)}
                placeholder="Landmark"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={stopLat}
                  onChange={(e) => setStopLat(e.target.value)}
                  placeholder="Latitude"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={stopLng}
                  onChange={(e) => setStopLng(e.target.value)}
                  placeholder="Longitude"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2 text-sm font-bold text-white hover:bg-emerald-700"
              >
                Add Bus Stop
              </button>
            </form>

            <div className="max-h-72 space-y-2 overflow-y-auto border-t border-slate-100 pt-3 dark:border-slate-800">
              {stops.map((s) => (
                <div
                  key={s.stopId}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{s.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {s.zone} • {s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteStop(s.stopId)}
                    className="rounded-lg p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TRIPS & PASSENGER STATS */}
      {adminTab === 'analytics' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-base font-bold text-slate-900 dark:text-white">
              Passenger Load by Route
            </h3>
            <div className="space-y-4">
              {routes.map((route) => {
                const routeBuses = enrichedBuses.filter(
                  (b) => b.routeId === route.routeId
                );
                const passCount = routeBuses.reduce(
                  (sum, b) => sum + b.currentPassengers,
                  0
                );
                const capCount = routeBuses.reduce((sum, b) => sum + b.capacity, 0);
                return (
                  <div key={route.routeId}>
                    <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-800 dark:text-slate-200">
                        {route.routeName}
                      </span>
                      <span className="text-slate-500">
                        {routeBuses.length} buses • {passCount}/{capCount || 1} pax
                      </span>
                    </div>
                    <CapacityProgressBar
                      currentPassengers={passCount}
                      capacity={capCount || 1}
                      showLabels={false}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-base font-bold text-slate-900 dark:text-white">
              Recent Passenger Boarding / Exiting Events
            </h3>
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {passengerUpdates.slice(0, 12).map((u) => (
                <div
                  key={u.updateId}
                  className="flex items-center justify-between py-2 text-xs"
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
      )}
    </div>
  );
}
