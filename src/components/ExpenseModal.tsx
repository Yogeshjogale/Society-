import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { translations } from '../i18n/translations';
import {
  ExpenseCategory,
  ExpenseStatus,
  Language,
  PaymentMode,
  SocietyExpense,
} from '../types/society';

interface ExpenseModalProps {
  isOpen: boolean;
  editingExpense: SocietyExpense | null;
  year: number;
  month: number;
  lang: Language;
  onClose: () => void;
  onSave: (
    data: {
      date: string;
      category: ExpenseCategory;
      title: string;
      vendorName: string;
      amount: number;
      status: ExpenseStatus;
      paymentMode: PaymentMode;
      notes: string;
    },
    addAnother: boolean
  ) => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  editingExpense,
  year,
  month,
  lang,
  onClose,
  onSave,
}) => {
  const t = translations[lang];
  const defaultDate = `${year}-${String(month).padStart(2, '0')}-${String(
    new Date().getDate()
  ).padStart(2, '0')}`;

  const [category, setCategory] = useState<ExpenseCategory>('LIGHT_BILL');
  const [title, setTitle] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState<ExpenseStatus>('PAID');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingExpense) {
      setCategory(editingExpense.category);
      setTitle(editingExpense.title);
      setVendorName(editingExpense.vendorName);
      setDate(editingExpense.date || defaultDate);
      setAmount(String(editingExpense.amount));
      setStatus(editingExpense.status);
      setPaymentMode(editingExpense.paymentMode || '');
      setNotes(editingExpense.notes || '');
    } else {
      setCategory('LIGHT_BILL');
      setTitle('');
      setVendorName('');
      setDate(defaultDate);
      setAmount('');
      setStatus('PAID');
      setPaymentMode('UPI');
      setNotes('');
    }
    setError('');
  }, [isOpen, editingExpense, defaultDate]);

  if (!isOpen) return null;

  const categories: Array<{ id: ExpenseCategory; label: string }> = [
    { id: 'LIGHT_BILL', label: t.catLightBill },
    { id: 'PLUMBING', label: t.catPlumbing },
    { id: 'WATER_BILL', label: t.catWaterBill },
    { id: 'LIFT_MAINTENANCE', label: t.catLift },
    { id: 'CLEANING_SECURITY', label: t.catCleaning },
    { id: 'REPAIR_CIVIL', label: t.catRepair },
    { id: 'OTHER', label: t.catOther },
  ];

  const submitForm = (addAnother: boolean) => {
    const numAmt = Number(amount);
    if (!title.trim() || Number.isNaN(numAmt) || numAmt < 0 || amount === '') {
      setError(
        lang === 'mr'
          ? 'कृपया कामाचे नाव आणि योग्य रक्कम भरा.'
          : 'Please enter a valid work/bill description and amount.'
      );
      return;
    }

    onSave(
      {
        date: date || defaultDate,
        category,
        title: title.trim(),
        vendorName: vendorName.trim(),
        amount: numAmt,
        status,
        paymentMode: status === 'PAID' ? paymentMode : '',
        notes: notes.trim(),
      },
      addAnother
    );

    if (addAnother) {
      setTitle('');
      setVendorName('');
      setAmount('');
      setNotes('');
      setError('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2
            id="expense-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            {editingExpense ? t.expenseModalEditTitle : t.expenseModalAddTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitForm(false);
          }}
          className="mt-5 space-y-4"
        >
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.expenseCategoryLabel}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.expenseDateLabel}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.expenseWorkTitleLabel} *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.expenseWorkTitlePlaceholder}
              autoFocus
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.expenseVendorLabel}
              </label>
              <input
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder={t.expenseVendorPlaceholder}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.expenseAmountLabel} *
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.paymentStatusLabel}
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setStatus('PAID')}
                  className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    status === 'PAID'
                      ? 'bg-white text-emerald-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.statusPaid}
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('PENDING')}
                  className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    status === 'PENDING'
                      ? 'bg-white text-amber-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.statusPending}
                </button>
              </div>
            </div>

            {status === 'PAID' && (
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
            )}
          </div>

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

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {t.cancel}
            </button>
            {!editingExpense && (
              <button
                type="button"
                onClick={() => submitForm(true)}
                className="h-10 rounded-lg border border-teal-700 bg-teal-50 px-4 text-sm font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap"
              >
                {t.saveAndAddNext}
              </button>
            )}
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
