import React from 'react';
import {
  Bell,
  CheckCircle2,
  Database,
  Heart,
  Map,
  Moon,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { isFirebaseConfigured, isGoogleMapsConfigured } from '../firebase/config';

export function ProfilePage({
  user,
  routes,
  favoriteRouteIds,
  onToggleFavorite,
  arrivalAlerts,
  notifications,
  onClearNotifications,
  isDark,
  onToggleTheme,
  onOpenAuth,
  simulationEnabled,
  onToggleSimulation,
  mode,
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* User Profile Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 text-white">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {user?.name || 'Guest Passenger'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user?.email || 'Not signed in'} • Role:{' '}
              <strong className="uppercase text-blue-600 dark:text-blue-400">
                {user?.role || 'passenger'}
              </strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAuth}
          className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          Switch Account / Role
        </button>
      </div>

      {/* Preferences & Diagnostics */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Display & Simulation Controls
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <div className="flex items-center gap-2.5 text-xs font-semibold">
                {isDark ? (
                  <Moon className="h-4 w-4 text-blue-400" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-500" />
                )}
                <span>Dark Mode Theme</span>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  isDark
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {isDark ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            {mode !== 'firebase' && (
              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <span className="text-xs font-semibold">
                  Demo Bus Movement Simulation
                </span>
                <button
                  type="button"
                  onClick={() => onToggleSimulation(!simulationEnabled)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                    simulationEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  }`}
                >
                  {simulationEnabled ? 'Running' : 'Paused'}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Backend & Maps Configuration Status
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <span className="flex items-center gap-2 font-semibold">
                <Database className="h-4 w-4 text-blue-600" />
                Firebase Auth / Firestore / RTDB
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold ${
                  isFirebaseConfigured
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-blue-100 text-blue-700'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {isFirebaseConfigured ? 'Connected' : 'Demo Store Active'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <span className="flex items-center gap-2 font-semibold">
                <Map className="h-4 w-4 text-emerald-600" />
                Google Maps JS API
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold ${
                  isGoogleMapsConfigured
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-blue-100 text-blue-700'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {isGoogleMapsConfigured ? 'API Key Active' : 'Vector Demo Map'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Favourite Routes */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Heart className="h-4 w-4 text-rose-500" />
          Favourite Bus Routes ({favoriteRouteIds.length})
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {routes.map((r) => {
            const isFav = favoriteRouteIds.includes(r.routeId);
            return (
              <button
                key={r.routeId}
                type="button"
                onClick={() => onToggleFavorite(r.routeId)}
                className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                  isFav
                    ? 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50'
                }`}
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {r.routeName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {r.startingPoint} → {r.destination}
                  </p>
                </div>
                <Heart
                  className={`h-4 w-4 shrink-0 ${
                    isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Arrival Alerts & Recent Notifications */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Bell className="h-4 w-4 text-blue-600" />
            Arrival Alerts ({arrivalAlerts.length}) & Notifications ({notifications.length})
          </h3>
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={onClearNotifications}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Notifications
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-xs text-slate-500">
            No notifications yet. Click &ldquo;Notify&rdquo; on any bus card to get alerted when your bus is within 3 minutes.
          </p>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/70"
              >
                <p className="font-bold text-slate-900 dark:text-white">{n.title}</p>
                <p className="text-slate-600 dark:text-slate-300">{n.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
