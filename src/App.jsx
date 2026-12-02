import React, { useState } from 'react';
import { Sidebar, Header, MobileBottomNav } from './components/Navigation';
import { NotificationToast } from './components/NotificationToast';
import { AuthModal } from './components/AuthModal';
import { PassengerDashboard } from './dashboards/PassengerDashboard';
import { DriverDashboard } from './dashboards/DriverDashboard';
import { AdminDashboard } from './dashboards/AdminDashboard';
import { LiveMapPage } from './pages/LiveMapPage';
import { PassengerCountPage } from './pages/PassengerCountPage';
import { TripHistoryPage } from './pages/TripHistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { useTransitData } from './hooks/useTransitData';
import { useAuth } from './hooks/useAuth';
import { useFavoritesAndAlerts } from './hooks/useFavoritesAndAlerts';
import { useTheme } from './hooks/useTheme';

export default function App() {
  const [activeTab, setActiveTab] = useState('passenger');
  const [selectedBusId, setSelectedBusId] = useState('bus-1');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const { isDark, toggleTheme } = useTheme();
  const { user, login, register, loginAsDemoRole, logout } = useAuth();
  const {
    enrichedBuses,
    routes,
    stops,
    stopsMap,
    routesMap,
    trips,
    passengerUpdates,
    simulationEnabled,
    mode,
    loading,
    error,
    setSimulationEnabled,
    resetDemoData,
    updatePassengerCount,
    pushBusLocation,
    advanceBusStop,
    startBusTrip,
    endBusTrip,
    saveBus,
    deleteBus,
    saveRoute,
    deleteRoute,
    saveStop,
    deleteStop,
    seedFirebaseSampleData,
  } = useTransitData();

  const {
    favoriteRouteIds,
    arrivalAlerts,
    notifications,
    toggleFavoriteRoute,
    toggleArrivalAlert,
    dismissNotification,
    clearAllNotifications,
  } = useFavoritesAndAlerts(enrichedBuses, stopsMap);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        mode={mode}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeTab={activeTab}
          mode={mode}
          simulationEnabled={simulationEnabled}
          onToggleSimulation={setSimulationEnabled}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          user={user}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLogout={logout}
          notificationCount={notifications.length}
          onSelectTab={setActiveTab}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-5 md:px-6 lg:pb-8">
          {activeTab === 'passenger' && (
            <PassengerDashboard
              enrichedBuses={enrichedBuses}
              routes={routes}
              stops={stops}
              stopsMap={stopsMap}
              loading={loading}
              error={error}
              selectedBusId={selectedBusId}
              onSelectBus={setSelectedBusId}
              favoriteRouteIds={favoriteRouteIds}
              arrivalAlerts={arrivalAlerts}
              onToggleFavorite={toggleFavoriteRoute}
              onToggleAlert={toggleArrivalAlert}
              simulationEnabled={simulationEnabled}
              onOpenFullMap={() => setActiveTab('map')}
            />
          )}

          {activeTab === 'map' && (
            <LiveMapPage
              enrichedBuses={enrichedBuses}
              routes={routes}
              stops={stops}
              stopsMap={stopsMap}
              selectedBusId={selectedBusId}
              onSelectBus={setSelectedBusId}
              simulationEnabled={simulationEnabled}
            />
          )}

          {activeTab === 'counter' && (
            <PassengerCountPage
              user={user}
              enrichedBuses={enrichedBuses}
              stops={stops}
              passengerUpdates={passengerUpdates}
              selectedBusId={selectedBusId}
              onSelectBus={setSelectedBusId}
              onUpdatePassengerCount={updatePassengerCount}
              onQuickRoleLogin={loginAsDemoRole}
            />
          )}

          {activeTab === 'driver' && (
            <DriverDashboard
              user={user}
              enrichedBuses={enrichedBuses}
              stops={stops}
              trips={trips}
              passengerUpdates={passengerUpdates}
              onOpenAuth={() => setAuthModalOpen(true)}
              onQuickDriverLogin={loginAsDemoRole}
              onStartTrip={startBusTrip}
              onEndTrip={endBusTrip}
              onPushLocation={pushBusLocation}
              onAdvanceStop={advanceBusStop}
              onUpdatePassengerCount={updatePassengerCount}
            />
          )}

          {activeTab === 'admin' && (
            <AdminDashboard
              user={user}
              enrichedBuses={enrichedBuses}
              routes={routes}
              stops={stops}
              trips={trips}
              passengerUpdates={passengerUpdates}
              onOpenAuth={() => setAuthModalOpen(true)}
              onQuickAdminLogin={loginAsDemoRole}
              onSaveBus={saveBus}
              onDeleteBus={deleteBus}
              onSaveRoute={saveRoute}
              onDeleteRoute={deleteRoute}
              onSaveStop={saveStop}
              onDeleteStop={deleteStop}
              onSeedFirebase={seedFirebaseSampleData}
              onResetDemoData={resetDemoData}
            />
          )}

          {activeTab === 'history' && (
            <TripHistoryPage
              trips={trips}
              routesMap={routesMap}
              passengerUpdates={passengerUpdates}
            />
          )}

          {activeTab === 'profile' && (
            <ProfilePage
              user={user}
              routes={routes}
              favoriteRouteIds={favoriteRouteIds}
              onToggleFavorite={toggleFavoriteRoute}
              arrivalAlerts={arrivalAlerts}
              notifications={notifications}
              onClearNotifications={clearAllNotifications}
              isDark={isDark}
              onToggleTheme={toggleTheme}
              onOpenAuth={() => setAuthModalOpen(true)}
              simulationEnabled={simulationEnabled}
              onToggleSimulation={setSimulationEnabled}
              mode={mode}
            />
          )}
        </main>
      </div>

      <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <NotificationToast
        notifications={notifications}
        onDismiss={dismissNotification}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLogin={login}
        onRegister={register}
        onQuickRole={loginAsDemoRole}
      />
    </div>
  );
}
