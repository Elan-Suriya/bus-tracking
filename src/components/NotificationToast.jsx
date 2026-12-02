import React from 'react';
import { BellRing, CheckCircle2, Info, X } from 'lucide-react';

export function NotificationToast({ notifications, onDismiss }) {
  if (!notifications?.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2 md:bottom-6">
      {notifications.slice(0, 3).map((item) => {
        const isArrival = item.type === 'arrival';
        const isSuccess = item.type === 'success';
        return (
          <div
            key={item.id}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md transition-all dark:border-slate-700 dark:bg-slate-900/95"
          >
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                isArrival
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  : isSuccess
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {isArrival ? (
                <BellRing className="h-4 w-4" />
              ) : isSuccess ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {item.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {item.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
