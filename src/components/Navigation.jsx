import React from 'react';
import {
  Bell,
  BusFront,
  Compass,
  History,
  LogIn,
  LogOut,
  Map,
  Moon,
  Shield,
  SlidersHorizontal,
  Sun,
  User,
  Users,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'passenger', label: 'Passenger', shortLabel: 'Buses', icon: BusFront },
  { id: 'map', label: 'Live Map', shortLabel: 'Map', icon: Map },
  { id: 'counter', label: 'Crowd Counter', shortLabel: 'Count', icon: Users },
  { id: 'driver', label: 'Driver / Crew', shortLabel: 'Driver', icon: Compass },
  { id: 'admin', label: 'Admin Panel', shortLabel: 'Admin', icon: Shield },
  { id: 'history', label: 'Trip History', shortLabel: 'Trips', icon: History },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: User },
];

export function Sidebar({ activeTab, onSelectTab, user, onOpenAuth, mode }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 dark:border-slate-800">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 text-white shadow-md shadow-blue-600/20">
          <BusFront className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
            SMART CITY
          </h1>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Bus Tracker
          </p>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/25'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer Status & User Card */}
      <div className="border-t border-slate-100 p-4 dark:border-slate-800">
        <div className="mb-3 rounded-xl bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/70">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Data Engine
            </span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                mode === 'firebase'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
              }`}
            >
              {mode === 'firebase' ? 'FIREBASE LIVE' : 'DEMO MODE'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAuth}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-2.5 text-left transition hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
              {user ? user.name : 'Guest Passenger'}
            </p>
            <p className="text-[10px] font-semibold uppercase text-blue-600 dark:text-blue-400">
              {user ? user.role : 'Click to sign in'}
            </p>
          </div>
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </div>
    </aside>
  );
}

export function Header({
  activeTab,
  mode,
  simulationEnabled,
  onToggleSimulation,
  isDark,
  onToggleTheme,
  user,
  onOpenAuth,
  onLogout,
  notificationCount,
  onSelectTab,
}) {
  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md md:px-6 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 text-white lg:hidden">
          <BusFront className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
            {currentNav?.label || 'Smart City Bus Tracker'}
          </h2>
          <p className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">
            Kaveripuram Municipal Transit • Real-Time Fleet & Crowd Telemetry
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {mode !== 'firebase' && (
          <button
            type="button"
            onClick={() => onToggleSimulation(!simulationEnabled)}
            title="Toggle Demo Bus Movement Simulation"
            className={`hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:inline-flex ${
              simulationEnabled
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                simulationEnabled ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            {simulationEnabled ? 'Demo Sim: ON' : 'Demo Sim: PAUSED'}
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          className="relative rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Notifications & Preferences"
        >
          <Bell className="h-4 w-4" />
          {notificationCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
              {notificationCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Toggle Dark Mode"
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>

        {user ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <span className="capitalize">{user.role}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-rose-600 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </button>
        )}
      </div>
    </header>
  );
}

export function MobileBottomNav({ activeTab, onSelectTab }) {
  const mobileItems = NAV_ITEMS.slice(0, 5); // Passenger, Map, Count, Driver, Admin

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
      {mobileItems.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`flex flex-col items-center justify-center rounded-xl py-1 text-[10px] font-semibold transition ${
              active
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Icon className={`mb-0.5 h-5 w-5 ${active ? 'scale-110' : ''}`} />
            <span>{item.shortLabel}</span>
          </button>
        );
      })}
    </nav>
  );
}
