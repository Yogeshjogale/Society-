import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { getMonthName, translations } from '../i18n/translations';
import {
  Language,
  MaintenanceRecord,
  Member,
  SocietyExpense,
} from '../types/society';
import { computeMonthSummary, formatINR } from '../utils/ledgerHelpers';

interface CurrentMonthSummaryWidgetProps {
  members: Member[];
  records: Record<string, MaintenanceRecord>;
  expenses: SocietyExpense[];
  lang: Language;
  onViewExpenses: () => void;
}

export const CurrentMonthSummaryWidget: React.FC<
  CurrentMonthSummaryWidgetProps
> = ({ members, records, expenses, lang, onViewExpenses }) => {
  const t = translations[lang];
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const maintenanceSummary = useMemo(
    () => computeMonthSummary(members, records, currentYear, currentMonth),
    [members, records, currentYear, currentMonth]
  );

  const currentMonthExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.year === currentYear && e.month === currentMonth
      ),
    [expenses, currentYear, currentMonth]
  );

  const totalExpenses = useMemo(
    () => currentMonthExpenses.reduce((sum, e) => sum + e.amount, 0),
    [currentMonthExpenses]
  );

  const collected = maintenanceSummary.collectedAmount;
  const netBalance = collected - totalExpenses;
  const maxBar = Math.max(collected, totalExpenses, 1);
  const collectedWidthPct = Math.round((collected / maxBar) * 100);
  const expensesWidthPct = Math.round((totalExpenses / maxBar) * 100);

  return (
    <section
      aria-label={t.currentMonthWidgetTitle}
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {t.currentMonthWidgetTitle}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {getMonthName(currentMonth, lang, false)} {currentYear}
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>{t.currentMonthLabel}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onViewExpenses}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <span>{t.viewExpensesBtn}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {t.currentMonthCollected}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-emerald-700">
            {formatINR(collected)}
          </div>
          <div className="font-mono-num mt-1 text-xs text-slate-500">
            {maintenanceSummary.paidCount} /{' '}
            {maintenanceSummary.totalActiveMembers} {t.paidCount}
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500">
            {t.currentMonthExpenses}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-red-700">
            {formatINR(totalExpenses)}
          </div>
          <div className="font-mono-num mt-1 text-xs text-slate-500">
            {currentMonthExpenses.length} {t.expenseEntriesLabel}
          </div>
        </div>

        <div>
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
          <div className="mt-1 text-xs text-slate-500">
            {netBalance >= 0 ? t.surplusLabel : t.deficitLabel}
          </div>
        </div>
      </div>

      {/* Proportion comparison bars */}
      <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-3">
          <span className="w-32 shrink-0 text-xs font-medium text-slate-600 truncate">
            {t.currentMonthCollected}
          </span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-200"
              style={{ width: `${collectedWidthPct}%` }}
            />
          </div>
          <span className="font-mono-num w-24 shrink-0 text-right text-xs font-semibold text-slate-800">
            {formatINR(collected)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="w-32 shrink-0 text-xs font-medium text-slate-600 truncate">
            {t.currentMonthExpenses}
          </span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-red-600 transition-all duration-200"
              style={{ width: `${expensesWidthPct}%` }}
            />
          </div>
          <span className="font-mono-num w-24 shrink-0 text-right text-xs font-semibold text-slate-800">
            {formatINR(totalExpenses)}
          </span>
        </div>
      </div>
    </section>
  );
};
