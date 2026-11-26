import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getMonthName, translations } from '../i18n/translations';
import { Language } from '../types/society';
import { formatINR } from '../utils/ledgerHelpers';

interface BulkPenaltyModalProps {
  isOpen: boolean;
  year: number;
  month: number;
  pendingCount: number;
  defaultPenaltyAmount: number;
  lang: Language;
  onClose: () => void;
  onApply: (amount: number, reason: string, mode: 'add' | 'set') => void;
}

export const BulkPenaltyModal: React.FC<BulkPenaltyModalProps> = ({
  isOpen,
  year,
  month,
  pendingCount,
  defaultPenaltyAmount,
  lang,
  onClose,
  onApply,
}) => {
  const t = translations[lang];
  const [amount, setAmount] = useState(String(defaultPenaltyAmount || 200));
  const [reason, setReason] = useState(
    lang === 'mr' ? 'उशिरा भरणा दंड' : 'Late payment fee'
  );
  const [mode, setMode] = useState<'add' | 'set'>('set');

  useEffect(() => {
    if (!isOpen) return;
    setAmount(String(defaultPenaltyAmount || 200));
    setReason(lang === 'mr' ? 'उशिरा भरणा दंड' : 'Late payment fee');
    setMode('set');
  }, [isOpen, defaultPenaltyAmount, lang]);

  if (!isOpen) return null;

  const parsedAmount = Math.max(0, Number(amount) || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-penalty-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2
              id="bulk-penalty-title"
              className="text-lg font-semibold text-slate-900"
            >
              {t.bulkPenaltyTitle}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {getMonthName(month, lang)} {year} · {pendingCount}{' '}
              {t.pendingCount}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onApply(parsedAmount, reason.trim(), mode);
          }}
          className="mt-4 space-y-4"
        >
          <p className="text-sm leading-relaxed text-slate-600">
            {t.bulkPenaltyDesc}
          </p>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.penaltyAmountLabel}
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.penaltyReasonLabel}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.bulkPenaltyModeLabel}
            </label>
            <div className="mt-2 space-y-2 text-sm text-slate-700">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="radio"
                  name="penaltyMode"
                  checked={mode === 'set'}
                  onChange={() => setMode('set')}
                  className="text-teal-700 focus:ring-teal-700"
                />
                <span>
                  {t.bulkPenaltySet} ({formatINR(parsedAmount)})
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="radio"
                  name="penaltyMode"
                  checked={mode === 'add'}
                  onChange={() => setMode('add')}
                  className="text-teal-700 focus:ring-teal-700"
                />
                <span>
                  {t.bulkPenaltyAdd} (+{formatINR(parsedAmount)})
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={pendingCount === 0}
              className="h-10 rounded-lg bg-red-700 px-4 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
            >
              {t.applyBulkPenalty}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
