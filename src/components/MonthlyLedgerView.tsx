import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  UserPlus,
} from 'lucide-react';
import { getMonthName, translations } from '../i18n/translations';
import {
  Language,
  MaintenanceRecord,
  Member,
  ReminderTarget,
  SocietyExpense,
} from '../types/society';
import {
  computeMonthSummary,
  exportLedgerToCsv,
  formatINR,
  getEffectiveRecord,
} from '../utils/ledgerHelpers';
import { CurrentMonthSummaryWidget } from './CurrentMonthSummaryWidget';

type FilterMode = 'all' | 'paid' | 'pending' | 'penalty';

interface MonthlyLedgerViewProps {
  members: Member[];
  records: Record<string, MaintenanceRecord>;
  expenses: SocietyExpense[];
  year: number;
  month: number;
  lang: Language;
  onQuickMarkPaid: (member: Member, record: MaintenanceRecord) => void;
  onOpenPaymentModal: (member: Member, record: MaintenanceRecord) => void;
  onOpenAddMember: () => void;
  onOpenBulkPenalty: () => void;
  onSendReminder: (target: ReminderTarget) => void;
  onViewExpenses: () => void;
}

export const MonthlyLedgerView: React.FC<MonthlyLedgerViewProps> = ({
  members,
  records,
  expenses,
  year,
  month,
  lang,
  onQuickMarkPaid,
  onOpenPaymentModal,
  onOpenAddMember,
  onOpenBulkPenalty,
  onSendReminder,
  onViewExpenses,
}) => {
  const t = translations[lang];
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');

  const activeMembers = useMemo(
    () => members.filter((m) => m.active),
    [members]
  );

  const summary = useMemo(
    () => computeMonthSummary(members, records, year, month),
    [members, records, year, month]
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeMembers
      .map((member) => ({
        member,
        record: getEffectiveRecord(records, member, year, month),
      }))
      .filter(({ member, record }) => {
        if (q) {
          const matchesQuery =
            member.name.toLowerCase().includes(q) ||
            member.flatNo.toLowerCase().includes(q) ||
            member.phone.toLowerCase().includes(q);
          if (!matchesQuery) return false;
        }
        if (filter === 'paid') return record.status === 'PAID';
        if (filter === 'pending') return record.status === 'PENDING';
        if (filter === 'penalty') return record.penaltyAmount > 0;
        return true;
      });
  }, [activeMembers, records, year, month, search, filter]);

  if (activeMembers.length === 0) {
    return (
      <div className="space-y-6">
        <CurrentMonthSummaryWidget
          members={members}
          records={records}
          expenses={expenses}
          lang={lang}
          onViewExpenses={onViewExpenses}
        />

        <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <UserPlus className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-slate-900">
            {t.emptyTitle}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            {t.emptyDesc}
          </p>
          <button
            type="button"
            onClick={onOpenAddMember}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{t.emptyAction}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <CurrentMonthSummaryWidget
        members={members}
        records={records}
        expenses={expenses}
        lang={lang}
        onViewExpenses={onViewExpenses}
      />

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-5 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {t.totalMembers}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-slate-900">
            {summary.totalActiveMembers}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">{t.paidCount}</div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-emerald-700">
            {summary.paidCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {t.pendingCount}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-amber-700">
            {summary.pendingCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">
            {t.collectedAmount}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-slate-900">
            {formatINR(summary.collectedAmount)}
          </div>
        </div>
        <div className="col-span-2 p-4 sm:col-span-1">
          <div className="text-xs font-medium text-slate-500">
            {t.pendingAmount}
          </div>
          <div className="font-mono-num mt-1 text-2xl font-semibold text-red-700">
            {formatINR(summary.pendingAmount)}
          </div>
        </div>
      </div>

      {/* Filter & Actions Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
            role="group"
            aria-label="Filter maintenance records"
          >
            {(
              [
                ['all', t.filterAll],
                ['paid', t.filterPaid],
                ['pending', t.filterPending],
                ['penalty', t.filterPenalty],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {summary.pendingCount > 0 && (
            <button
              type="button"
              onClick={onOpenBulkPenalty}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 text-xs font-medium text-red-800 hover:bg-red-100 whitespace-nowrap shrink-0"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{t.applyBulkPenalty}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportLedgerToCsv(members, records, year, month, lang)
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.exportCsvBtn}</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            {getMonthName(month, lang)} {year} · {t.navLedger}
          </h2>
          <span className="font-mono-num text-xs text-slate-500">
            {rows.length} / {activeMembers.length}
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              {t.emptyFilterTitle}
            </p>
            <p className="mt-1 text-xs text-slate-500">{t.emptyFilterDesc}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">{t.colFlat}</th>
                  <th className="px-4 py-3 whitespace-nowrap">{t.colMember}</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.colBase}
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.colPenalty}
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.colTotal}
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">{t.colStatus}</th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    {t.colPaymentInfo}
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.colActions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map(({ member, record }) => {
                  const total = record.baseAmount + record.penaltyAmount;
                  const isPaid = record.status === 'PAID';
                  return (
                    <tr
                      key={member.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="font-mono-num px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {member.flatNo}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {member.name}
                        </div>
                        {member.phone && (
                          <div className="font-mono-num text-xs text-slate-500">
                            {member.phone}
                          </div>
                        )}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                        {formatINR(record.baseAmount)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {record.penaltyAmount > 0 ? (
                          <div>
                            <span className="font-mono-num font-medium text-red-700">
                              +{formatINR(record.penaltyAmount)}
                            </span>
                            {record.penaltyReason && (
                              <div className="text-xs text-slate-500">
                                {record.penaltyReason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="font-mono-num text-slate-400">
                            ₹0
                          </span>
                        )}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {formatINR(total)}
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
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {isPaid ? (
                          <div className="space-y-0.5">
                            <div className="font-mono-num text-slate-700">
                              {record.paidDate || '—'}
                              {record.paymentMode
                                ? ` · ${record.paymentMode}`
                                : ''}
                            </div>
                            {record.notes && (
                              <div className="max-w-[180px] truncate text-slate-500">
                                {record.notes}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {!isPaid && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onSendReminder({
                                    member,
                                    periodLabel: `${getMonthName(
                                      month,
                                      lang,
                                      false
                                    )} ${year}`,
                                    baseAmount: record.baseAmount,
                                    penaltyAmount: record.penaltyAmount,
                                    totalDue: total,
                                    year,
                                    month,
                                  })
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>{t.sendReminderBtn}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onQuickMarkPaid(member, record)}
                                className="inline-flex h-8 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{t.markPaid}</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenPaymentModal(member, record)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>
                              {isPaid ? t.updatePayment : t.addPenalty}
                            </span>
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
    </div>
  );
};
