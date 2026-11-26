import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  MessageCircle,
  Pencil,
} from 'lucide-react';
import { getMonthName, translations } from '../i18n/translations';
import {
  Language,
  MaintenanceRecord,
  Member,
  ReminderTarget,
} from '../types/society';
import { formatINR, getEffectiveRecord } from '../utils/ledgerHelpers';

interface PendingDuesViewProps {
  members: Member[];
  records: Record<string, MaintenanceRecord>;
  year: number;
  month: number;
  lang: Language;
  onQuickMarkPaid: (member: Member, record: MaintenanceRecord) => void;
  onOpenPaymentModal: (member: Member, record: MaintenanceRecord) => void;
  onOpenBulkPenalty: () => void;
  onSelectMonth: (month: number) => void;
  onSendReminder: (target: ReminderTarget) => void;
}

export const PendingDuesView: React.FC<PendingDuesViewProps> = ({
  members,
  records,
  year,
  month,
  lang,
  onQuickMarkPaid,
  onOpenPaymentModal,
  onOpenBulkPenalty,
  onSelectMonth,
  onSendReminder,
}) => {
  const t = translations[lang];
  const [scope, setScope] = useState<'month' | 'year'>('month');

  const activeMembers = useMemo(
    () => members.filter((m) => m.active),
    [members]
  );

  const monthPendingRows = useMemo(() => {
    return activeMembers
      .map((member) => ({
        member,
        record: getEffectiveRecord(records, member, year, month),
      }))
      .filter(({ record }) => record.status === 'PENDING');
  }, [activeMembers, records, year, month]);

  const yearPendingRows = useMemo(() => {
    return activeMembers
      .map((member) => {
        const pendingRecords: MaintenanceRecord[] = [];
        for (let mo = 1; mo <= 12; mo++) {
          const rec = getEffectiveRecord(records, member, year, mo);
          if (rec.status === 'PENDING') {
            pendingRecords.push(rec);
          }
        }
        const totalBase = pendingRecords.reduce((s, r) => s + r.baseAmount, 0);
        const totalPenalty = pendingRecords.reduce(
          (s, r) => s + r.penaltyAmount,
          0
        );
        return {
          member,
          pendingRecords,
          totalBase,
          totalPenalty,
          grandTotal: totalBase + totalPenalty,
        };
      })
      .filter((item) => item.pendingRecords.length > 0);
  }, [activeMembers, records, year]);

  const totalMonthPendingAmount = monthPendingRows.reduce(
    (sum, r) => sum + r.record.baseAmount + r.record.penaltyAmount,
    0
  );
  const totalYearPendingAmount = yearPendingRows.reduce(
    (sum, r) => sum + r.grandTotal,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {t.pendingViewTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t.pendingViewDesc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                scope === 'month'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.pendingSelectedMonth} ({getMonthName(month, lang, true)})
            </button>
            <button
              type="button"
              onClick={() => setScope('year')}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                scope === 'year'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.pendingWholeYear} ({year})
            </button>
          </div>

          {scope === 'month' && monthPendingRows.length > 0 && (
            <button
              type="button"
              onClick={onOpenBulkPenalty}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-red-700 px-4 text-xs font-medium text-white hover:bg-red-800 whitespace-nowrap shrink-0"
            >
              <AlertCircle className="h-4 w-4" />
              <span>{t.applyBulkPenalty}</span>
            </button>
          )}
        </div>
      </div>

      {scope === 'month' ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
            <div className="text-sm font-semibold text-slate-900">
              {getMonthName(month, lang)} {year} · {monthPendingRows.length}{' '}
              {t.pendingCount}
            </div>
            <div className="font-mono-num text-sm font-semibold text-red-700">
              {t.pendingAmount}: {formatINR(totalMonthPendingAmount)}
            </div>
          </div>

          {monthPendingRows.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                {t.noPendingTitle}
              </h3>
              <p className="mt-1 text-sm text-slate-600">{t.noPendingDesc}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 whitespace-nowrap">{t.colFlat}</th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.colMember}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colBase}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colPenalty}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colTotal}
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.penaltyReasonLabel}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colActions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {monthPendingRows.map(({ member, record }) => (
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
                      <td className="font-mono-num px-4 py-3 text-right font-medium text-red-700 whitespace-nowrap">
                        {record.penaltyAmount > 0
                          ? `+${formatINR(record.penaltyAmount)}`
                          : '₹0'}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                        {formatINR(record.baseAmount + record.penaltyAmount)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {record.penaltyReason || '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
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
                                totalDue:
                                  record.baseAmount + record.penaltyAmount,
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
                            onClick={() => onOpenPaymentModal(member, record)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 text-xs font-medium text-red-800 hover:bg-red-100 whitespace-nowrap"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>{t.addPenalty}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickMarkPaid(member, record)}
                            className="inline-flex h-8 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{t.markPaid}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
            <div className="text-sm font-semibold text-slate-900">
              {year} · {yearPendingRows.length} {t.pendingCount}
            </div>
            <div className="font-mono-num text-sm font-semibold text-red-700">
              {t.yearlyDueTotal}: {formatINR(totalYearPendingAmount)}
            </div>
          </div>

          {yearPendingRows.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-base font-semibold text-slate-900">
                {t.noPendingTitle}
              </p>
              <p className="mt-1 text-sm text-slate-600">{t.noPendingDesc}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 whitespace-nowrap">{t.colFlat}</th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.colMember}
                    </th>
                    <th className="px-4 py-3 whitespace-nowrap">
                      {t.monthsPending}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colBase}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colPenalty}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.yearlyDueTotal}
                    </th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">
                      {t.colActions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {yearPendingRows.map((item) => (
                    <tr
                      key={item.member.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="font-mono-num px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {item.member.flatNo}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.member.name}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {item.pendingRecords.map((rec) => (
                            <button
                              key={rec.recordId}
                              type="button"
                              onClick={() => {
                                onSelectMonth(rec.month);
                                onOpenPaymentModal(item.member, rec);
                              }}
                              className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                            >
                              {getMonthName(rec.month, lang, true)}
                              {rec.penaltyAmount > 0
                                ? ` (+${formatINR(rec.penaltyAmount)})`
                                : ''}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                        {formatINR(item.totalBase)}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-medium text-red-700 whitespace-nowrap">
                        {item.totalPenalty > 0
                          ? `+${formatINR(item.totalPenalty)}`
                          : '₹0'}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-semibold text-red-700 whitespace-nowrap">
                        {formatINR(item.grandTotal)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            const monthsText = item.pendingRecords
                              .map((r) => getMonthName(r.month, lang, true))
                              .join(', ');
                            const firstMonth =
                              item.pendingRecords[0]?.month || month;
                            onSendReminder({
                              member: item.member,
                              periodLabel: `${year} (${monthsText})`,
                              baseAmount: item.totalBase,
                              penaltyAmount: item.totalPenalty,
                              totalDue: item.grandTotal,
                              year,
                              month: firstMonth,
                            });
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>{t.sendReminderBtn}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
