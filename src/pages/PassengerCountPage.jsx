import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PassengerCountPanel } from '../components/PassengerCountPanel';

export function PassengerCountPage({
  user,
  enrichedBuses,
  stops,
  passengerUpdates,
  selectedBusId,
  onSelectBus,
  onUpdatePassengerCount,
  onQuickRoleLogin,
}) {
  const [busId, setBusId] = useState(
    user?.assignedBusId || selectedBusId || enrichedBuses[0]?.busId || 'bus-1'
  );
  const canOperate = user && ['driver', 'conductor', 'admin'].includes(user.role);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {!canOperate && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 shrink-0 text-amber-600" />
            <span>
              Viewing in preview mode. Switch to Conductor or Driver role to simulate
              live onboard boarding/exiting updates.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onQuickRoleLogin('conductor')}
            className="rounded-xl bg-amber-600 px-3.5 py-1.5 font-bold text-white hover:bg-amber-700"
          >
            Switch to Conductor
          </button>
        </div>
      )}

      <PassengerCountPanel
        buses={enrichedBuses}
        stops={stops}
        passengerUpdates={passengerUpdates}
        selectedBusId={busId}
        onSelectBus={(id) => {
          setBusId(id);
          onSelectBus?.(id);
        }}
        onUpdateCount={onUpdatePassengerCount}
        operatorName={user?.name || 'Conductor'}
      />
    </div>
  );
}
