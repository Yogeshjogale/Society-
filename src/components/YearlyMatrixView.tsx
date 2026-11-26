import React, { useMemo } from 'react';
import { Plus, UserPlus } from 'lucide-react';
import { getMonthName, translations } from '../i18n/translations';
import { Language, MaintenanceRecord, Member } from '../types/society';
import {
  computeMemberYearlySummary,
  formatINR,
  getEffectiveRecord,
} from '../utils/ledgerHelpers';

interface YearlyMatrixViewProps {
  members: Member[];
  records: Record<string, MaintenanceRecord>;
  year: number;
  lang: Language;
  onOpenPaymentModal: (member: Member, record: MaintenanceRecord) => void;
  onOpenAddMember: () => void;
}

export const YearlyMatrixView: React.FC<YearlyMatrixViewProps> = ({
  members,
  records,
  year,
  lang,
  onOpenPaymentModal,
  onOpenAddMember,
}) => {
  const t = translations[lang];
  const activeMembers = useMemo(
    () => members.filter((m) => m.active),
    [members]
  );

  const monthIndices = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const memberSummaries = useMemo(() => {
    return activeMembers.map((member) => ({
      member,
      summary: computeMemberYearlySummary(member, records, year),
    }));
  }, [activeMembers, records, year]);

  const grandTotals = useMemo(() => {
    return memberSummaries.reduce(
      (acc, item) => {
        acc.paid += item.summary.totalPaid;
        acc.due += item.summary.totalPendingDue;
        acc.penalty += item.summary.totalPenalty;
        return acc;
      },
      { paid: 0, due: 0, penalty: 0 }
    );
  }, [memberSummaries]);

  if (activeMembers.length === 0) {
    return (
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
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {t.yearlyViewTitle} · {year}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t.yearlyViewDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-6 border-t border-slate-200 pt-3 sm:border-t-0 sm:pt-0">
          <div>
            <div className="text-xs text-slate-500">{t.yearlyPaidTotal}</div>
            <div className="font-mono-num text-lg font-semibold text-emerald-700">
              {formatINR(grandTotals.paid)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.penaltyTotal}</div>
            <div className="font-mono-num text-lg font-semibold text-slate-900">
              {formatINR(grandTotals.penalty)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t.yearlyDueTotal}</div>
            <div className="font-mono-num text-lg font-semibold text-red-700">
              {formatINR(grandTotals.due)}
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-3 whitespace-nowrap">
                  {t.colFlat}
                </th>
                <th className="px-3 py-3 whitespace-nowrap">{t.colMember}</th>
                {monthIndices.map((mo) => (
                  <th
                    key={mo}
                    className="px-2 py-3 text-center whitespace-nowrap"
                  >
                    {getMonthName(mo, lang, true)}
                  </th>
                ))}
                <th className="px-3 py-3 text-right whitespace-nowrap">
                  {t.yearlyPaidTotal}
                </th>
                <th className="px-3 py-3 text-right whitespace-nowrap">
                  {t.yearlyDueTotal}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {memberSummaries.map(({ member, summary }) => (
                <tr key={member.id} className="hover:bg-slate-50/70">
                  <td className="font-mono-num sticky left-0 z-10 bg-white px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                    {member.flatNo}
                  </td>
                  <td className="max-w-[160px] truncate px-3 py-2.5 text-sm font-medium text-slate-900">
                    {member.name}
                  </td>
                  {monthIndices.map((mo) => {
                    const rec = getEffectiveRecord(records, member, year, mo);
                    const isPaid = rec.status === 'PAID';
                    const hasPenalty = rec.penaltyAmount > 0;
                    const total = rec.baseAmount + rec.penaltyAmount;

                    return (
                      <td key={mo} className="px-1.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => onOpenPaymentModal(member, rec)}
                          title={`${member.flatNo} · ${getMonthName(
                            mo,
                            lang
                          )} ${year} — ${formatINR(total)}`}
                          className={`font-mono-num inline-flex h-8 min-w-[54px] flex-col items-center justify-center rounded border px-1.5 text-[11px] font-medium transition-colors ${
                            isPaid
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : hasPenalty
                                ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                                : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          }`}
                        >
                          <span>
                            {isPaid
                              ? lang === 'mr'
                                ? 'भरले'
                                : 'Paid'
                              : lang === 'mr'
                                ? 'बाकी'
                                : 'Due'}
                          </span>
                          {hasPenalty && (
                            <span className="text-[10px] font-semibold leading-none">
                              +{rec.penaltyAmount}
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                  <td className="font-mono-num px-3 py-2.5 text-right text-sm font-semibold text-emerald-700 whitespace-nowrap">
                    {formatINR(summary.totalPaid)}
                  </td>
                  <td className="font-mono-num px-3 py-2.5 text-right text-sm font-semibold text-red-700 whitespace-nowrap">
                    {formatINR(summary.totalPendingDue)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <td className="sticky left-0 z-10 bg-slate-50 px-3 py-3" colSpan={14}>
                  {year} · {activeMembers.length} {t.totalMembers}
                </td>
                <td className="font-mono-num px-3 py-3 text-right text-sm text-emerald-800 whitespace-nowrap">
                  {formatINR(grandTotals.paid)}
                </td>
                <td className="font-mono-num px-3 py-3 text-right text-sm text-red-800 whitespace-nowrap">
                  {formatINR(grandTotals.due)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
