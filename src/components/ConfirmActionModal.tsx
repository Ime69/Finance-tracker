import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { PendingConfirmation } from '../types/finance';

interface ConfirmActionModalProps {
  confirmation: PendingConfirmation | null;
  isExecuting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  confirmation,
  isExecuting,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!confirmation) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExecuting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmation, isExecuting, onCancel]);

  if (!confirmation) return null;

  const isDanger = confirmation.intent === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 shrink-0 ${
                isDanger ? 'text-red-600' : 'text-teal-700'
              }`}
            >
              {isDanger ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2
                id="confirm-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {confirmation.title}
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {confirmation.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isExecuting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmation.details.length > 0 && (
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
            <dl className="divide-y divide-slate-200/70">
              {confirmation.details.map((item) => (
                <div
                  key={`${item.label}-${item.value}`}
                  className="py-2 flex items-baseline justify-between gap-4 text-xs"
                >
                  <dt className="text-slate-500 shrink-0">{item.label}</dt>
                  <dd className="text-slate-900 font-medium font-mono tabular-nums text-right truncate">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="px-6 py-4 flex items-center justify-end gap-3 bg-white">
          <button
            type="button"
            disabled={isExecuting}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isExecuting}
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-medium text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {isExecuting ? 'Updating Google Sheet...' : confirmation.actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
