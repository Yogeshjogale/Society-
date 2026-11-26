import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { getMonthName, translations } from '../i18n/translations';
import {
  ExpenseCategory,
  Language,
  MaintenanceRecord,
  Member,
  SocietyExpense,
} from '../types/society';
import {
  computeMonthSummary,
  exportExpensesToCsv,
  formatINR,
} from '../utils/ledgerHelpers';

interface SocietyExpensesViewProps {
  expenses: SocietyExpense[];
  members: Member[];
  records: Record<string, MaintenanceRecord>;
  year: number;
  month: number;
  lang: Language;
  onAddExpense: () => void;
  onEditExpense: (expense: SocietyExpense) => void;
  onDeleteExpense: (expense: SocietyExpense) => void;
  onQuickMarkExpensePaid: (expense: SocietyExpense) => void;
}

export const SocietyExpensesView: React.FC<SocietyExpensesViewProps> = ({
  expenses,
  members,
  records,
  year,
  month,
  lang,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
  onQuickMarkExpensePaid,
}) => {
  const t = translations[lang];
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExpenseCategory>(
    'ALL'
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING'>(
    'ALL'
  );

  const getCategoryLabel = (cat: ExpenseCategory): string => {
    switch (cat) {
      case 'LIGHT_BILL':
        return t.catLightBill;
      case 'PLUMBING':
        return t.catPlumbing;
      case 'WATER_BILL':
        return t.catWaterBill;
      case 'LIFT_MAINTENANCE':
        return t.catLift;
      case 'CLEANING_SECURITY':
        return t.catCleaning;
      case 'REPAIR_CIVIL':
        return t.catRepair;
      default:
        return t.catOther;
    }
  };

  const monthCollection = useMemo(
    () => computeMonthSummary(members, records, year, month).collectedAmount,
    [members, records, year, month]
  );

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.year === year && e.month === month),
    [expenses, year, month]
  );

  const yearExpensesTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.year === year)
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, year]
  );

  const monthExpenseTotal = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + e.amount, 0),
    [monthExpenses]
  );

  const pendingExpenseCount = useMemo(
    () => monthExpenses.filter((e) => e.status === 'PENDING').length,
    [monthExpenses]
  );

  const netBalance = monthCollection - monthExpenseTotal;

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthExpenses
      .filter((item) => {
        if (categoryFilter !== 'ALL' && item.category !== categoryFilter) {
          return false;
        }
        if (statusFilter !== 'ALL' && item.status !== statusFilter) {
          return false;
        }
        if (q) {
          const matches =
            item.title.toLowerCase().includes(q) ||
            item.vendorName.toLowerCase().includes(q) ||
            item.notes.toLowerCase().includes(q);
          if (!matches) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [monthExpenses, categoryFilter, statusFilter, search]);

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {t.expensesTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t.expensesDesc}</p>
        </div>

        <button
          type="button"
          onClick={onAddExpense}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{t.addExpenseBtn}</span>
        </button>
      </div>

      {/* Financial Balance Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {t.collectedAmount} ({getMonthName(month, lang, true)})
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-emerald-700">
            {formatINR(monthCollection)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {t.expenseMonthlyTotal}
            {pendingExpenseCount > 0
              ? ` · ${pendingExpenseCount} ${t.statusPending}`
              : ''}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-red-700">
            {formatINR(monthExpenseTotal)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {t.expenseNetBalance}
          </div>
          <div
            className={`font-mono-num mt-1 text-2xl font-semibold ${
              netBalance >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatINR(netBalance)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {t.expenseYearlyTotal} ({year})
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-slate-900">
            {formatINR(yearExpensesTotal)}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      {monthExpenses.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'mr'
                    ? 'बिल, काम किंवा ठेकेदार शोधा...'
                    : 'Search work, bill, or vendor...'
                }
                className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'ALL' | ExpenseCategory)
              }
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
            >
              <option value="ALL">
                {t.filterAll} ({t.expenseCategoryLabel})
              </option>
              <option value="LIGHT_BILL">{t.catLightBill}</option>
              <option value="PLUMBING">{t.catPlumbing}</option>
              <option value="WATER_BILL">{t.catWaterBill}</option>
              <option value="LIFT_MAINTENANCE">{t.catLift}</option>
              <option value="CLEANING_SECURITY">{t.catCleaning}</option>
              <option value="REPAIR_CIVIL">{t.catRepair}</option>
              <option value="OTHER">{t.catOther}</option>
            </select>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  ['ALL', t.filterAll],
                  ['PAID', t.statusPaid],
                  ['PENDING', t.statusPending],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => exportExpensesToCsv(expenses, year, month, lang)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.exportCsvBtn}</span>
          </button>
        </div>
      )}

      {/* Expenses Table or Empty State */}
      {monthExpenses.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Wrench className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-slate-900">
            {t.expenseEmptyTitle}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            {t.expenseEmptyDesc}
          </p>
          <button
            type="button"
            onClick={onAddExpense}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t.expenseEmptyAction}</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              {getMonthName(month, lang)} {year} · {t.navExpenses}
            </h3>
            <span className="font-mono-num text-xs text-slate-500">
              {filteredExpenses.length} / {monthExpenses.length}
            </span>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-900">
                {t.emptyFilterTitle}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {t.emptyFilterDesc}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.expenseDateLabel}
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.expenseCategoryLabel}
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.expenseWorkTitleLabel}
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {lang === 'mr' ? 'ठेकेदार / व्यक्ती' : 'Vendor'}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.expenseAmountLabel}
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.colStatus}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colActions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredExpenses.map((item) => {
                    const isPaid = item.status === 'PAID';
                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="font-mono-num px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {item.date || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                          {getCategoryLabel(item.category)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {item.title}
                          </div>
                          {item.notes && (
                            <div className="text-xs text-slate-500">
                              {item.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {item.vendorName || '—'}
                        </td>
                        <td className="font-mono-num px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                          {formatINR(item.amount)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block rounded-md px-2.5 py-1 text-xs font-semibold ${
                              isPaid
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {isPaid ? t.statusPaid : t.statusPending}
                          </span>
                          {isPaid && item.paymentMode && (
                            <div className="font-mono-num mt-0.5 text-[11px] text-slate-500">
                              {item.paymentMode}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {!isPaid && (
                              <button
                                type="button"
                                onClick={() => onQuickMarkExpensePaid(item)}
                                className="inline-flex h-8 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{t.markPaid}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditExpense(item)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>{t.edit}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(item)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
