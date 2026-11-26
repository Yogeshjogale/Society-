import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getMonthName, translations } from '../i18n/translations';
import {
  Language,
  MaintenanceRecord,
  Member,
  PaymentMode,
  PaymentStatus,
} from '../types/society';
import { formatINR } from '../utils/ledgerHelpers';

interface PaymentPenaltyModalProps {
  isOpen: boolean;
  member: Member | null;
  record: MaintenanceRecord | null;
  defaultPenaltyAmount: number;
  lang: Language;
  onClose: () => void;
  onSave: (updated: MaintenanceRecord) => void;
}

export const PaymentPenaltyModal: React.FC<PaymentPenaltyModalProps> = ({
  isOpen,
  member,
  record,
  defaultPenaltyAmount,
  lang,
  onClose,
  onSave,
}) => {
  const t = translations[lang];
  const [status, setStatus] = useState<PaymentStatus>('PENDING');
  const [baseAmount, setBaseAmount] = useState('0');
  const [penaltyAmount, setPenaltyAmount] = useState('0');
  const [penaltyReason, setPenaltyReason] = useState('');
  const [paidDate, setPaidDate] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen || !record) return;
    setStatus(record.status);
    setBaseAmount(String(record.baseAmount));
    setPenaltyAmount(String(record.penaltyAmount));
    setPenaltyReason(record.penaltyReason || '');
    setPaidDate(
      record.paidDate ||
        (record.status === 'PAID' ? new Date().toISOString().slice(0, 10) : '')
    );
    setPaymentMode(record.paymentMode || '');
    setNotes(record.notes || '');
  }, [isOpen, record]);

  if (!isOpen || !member || !record) return null;

  const baseNum = Math.max(0, Number(baseAmount) || 0);
  const penaltyNum = Math.max(0, Number(penaltyAmount) || 0);
  const totalPayable = baseNum + penaltyNum;

  const handleStatusChange = (nextStatus: PaymentStatus) => {
    setStatus(nextStatus);
    if (nextStatus === 'PAID' && !paidDate) {
      setPaidDate(new Date().toISOString().slice(0, 10));
      if (!paymentMode) setPaymentMode('UPI');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...record,
      baseAmount: baseNum,
      penaltyAmount: penaltyNum,
      penaltyReason: penaltyReason.trim(),
      status,
      paidDate: status === 'PAID' ? paidDate || new Date().toISOString().slice(0, 10) : '',
      paymentMode: status === 'PAID' ? paymentMode : '',
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2
              id="payment-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              {t.paymentModalTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              <span className="font-mono-num font-medium text-slate-900">
                {member.flatNo}
              </span>{' '}
              · {member.name} · {getMonthName(record.month, lang)} {record.year}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.paymentStatusLabel}
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleStatusChange('PAID')}
                className={`h-9 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  status === 'PAID'
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.statusPaid}
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange('PENDING')}
                className={`h-9 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  status === 'PENDING'
                    ? 'bg-white text-amber-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.statusPending}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.baseAmountLabel}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={baseAmount}
                onChange={(e) => setBaseAmount(e.target.value)}
                className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-slate-700">
                  {t.penaltyAmountLabel}
                </label>
                {defaultPenaltyAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPenaltyAmount(String(defaultPenaltyAmount));
                      if (!penaltyReason) {
                        setPenaltyReason(
                          lang === 'mr' ? 'उशिरा भरणा दंड' : 'Late payment fee'
                        );
                      }
                    }}
                    className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
                  >
                    +{formatINR(defaultPenaltyAmount)}
                  </button>
                )}
              </div>
              <input
                type="number"
                min="0"
                step="1"
                value={penaltyAmount}
                onChange={(e) => setPenaltyAmount(e.target.value)}
                className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.penaltyReasonLabel}
            </label>
            <input
              type="text"
              value={penaltyReason}
              onChange={(e) => setPenaltyReason(e.target.value)}
              placeholder={t.penaltyReasonPlaceholder}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          {status === 'PAID' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {t.paidDateLabel}
                </label>
                <input
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {t.paymentModeLabel}
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="">{t.modeNone}</option>
                  <option value="UPI">{t.modeUPI}</option>
                  <option value="CASH">{t.modeCASH}</option>
                  <option value="CHEQUE">{t.modeCHEQUE}</option>
                  <option value="BANK">{t.modeBANK}</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.notesLabel}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.notesPlaceholder}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-sm font-medium text-slate-700">
              {t.colTotal}
            </span>
            <span className="font-mono-num text-lg font-semibold text-slate-900">
              {formatINR(totalPayable)}
            </span>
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
              className="h-10 rounded-lg bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              {t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
