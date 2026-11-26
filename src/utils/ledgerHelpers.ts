import { getMonthName } from '../i18n/translations';
import { Language, MaintenanceRecord, Member } from '../types/society';

export function makeRecordId(year: number, month: number, memberId: string): string {
  return `${year}-${month}-${memberId}`;
}

export function getEffectiveRecord(
  records: Record<string, MaintenanceRecord>,
  member: Member,
  year: number,
  month: number
): MaintenanceRecord {
  const recordId = makeRecordId(year, month, member.id);
  const existing = records[recordId];
  if (existing) {
    return existing;
  }
  return {
    recordId,
    year,
    month,
    memberId: member.id,
    baseAmount: member.defaultMaintenance,
    penaltyAmount: 0,
    penaltyReason: '',
    status: 'PENDING',
    paidDate: '',
    paymentMode: '',
    notes: '',
    updatedAt: '',
  };
}

export interface MonthSummary {
  totalActiveMembers: number;
  paidCount: number;
  pendingCount: number;
  collectedAmount: number;
  pendingAmount: number;
  penaltyTotal: number;
}

export function computeMonthSummary(
  members: Member[],
  records: Record<string, MaintenanceRecord>,
  year: number,
  month: number
): MonthSummary {
  const activeMembers = members.filter((m) => m.active);
  let paidCount = 0;
  let pendingCount = 0;
  let collectedAmount = 0;
  let pendingAmount = 0;
  let penaltyTotal = 0;

  for (const m of activeMembers) {
    const rec = getEffectiveRecord(records, m, year, month);
    const total = rec.baseAmount + rec.penaltyAmount;
    penaltyTotal += rec.penaltyAmount;
    if (rec.status === 'PAID') {
      paidCount += 1;
      collectedAmount += total;
    } else {
      pendingCount += 1;
      pendingAmount += total;
    }
  }

  return {
    totalActiveMembers: activeMembers.length,
    paidCount,
    pendingCount,
    collectedAmount,
    pendingAmount,
    penaltyTotal,
  };
}

export interface MemberYearlySummary {
  monthsPaid: number;
  monthsPending: number;
  totalPaid: number;
  totalPenalty: number;
  totalPendingDue: number;
}

export function computeMemberYearlySummary(
  member: Member,
  records: Record<string, MaintenanceRecord>,
  year: number
): MemberYearlySummary {
  let monthsPaid = 0;
  let monthsPending = 0;
  let totalPaid = 0;
  let totalPenalty = 0;
  let totalPendingDue = 0;

  for (let mo = 1; mo <= 12; mo++) {
    const rec = getEffectiveRecord(records, member, year, mo);
    const total = rec.baseAmount + rec.penaltyAmount;
    totalPenalty += rec.penaltyAmount;
    if (rec.status === 'PAID') {
      monthsPaid += 1;
      totalPaid += total;
    } else {
      monthsPending += 1;
      totalPendingDue += total;
    }
  }

  return {
    monthsPaid,
    monthsPending,
    totalPaid,
    totalPenalty,
    totalPendingDue,
  };
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function exportLedgerToCsv(
  members: Member[],
  records: Record<string, MaintenanceRecord>,
  year: number,
  month: number,
  lang: Language
): void {
  const activeMembers = members.filter((m) => m.active);
  const monthLabel = getMonthName(month, lang, false);
  const headers = [
    'Year',
    'Month',
    'FlatNo',
    'MemberName',
    'Phone',
    'BaseMaintenance',
    'PenaltyAmount',
    'PenaltyReason',
    'TotalPayable',
    'Status',
    'PaidDate',
    'PaymentMode',
    'Notes',
  ];

  const rows = activeMembers.map((m) => {
    const rec = getEffectiveRecord(records, m, year, month);
    return [
      year,
      monthLabel,
      m.flatNo,
      m.name,
      m.phone,
      rec.baseAmount,
      rec.penaltyAmount,
      rec.penaltyReason,
      rec.baseAmount + rec.penaltyAmount,
      rec.status,
      rec.paidDate,
      rec.paymentMode,
      rec.notes,
    ];
  });

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `society-maintenance-${year}-${String(month).padStart(2, '0')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExpensesToCsv(
  expenses: import('../types/society').SocietyExpense[],
  year: number,
  month: number,
  lang: Language
): void {
  const monthLabel = getMonthName(month, lang, false);
  const filtered = expenses.filter((e) => e.year === year && e.month === month);
  const headers = [
    'Year',
    'Month',
    'Date',
    'Category',
    'WorkOrBillTitle',
    'VendorName',
    'Amount',
    'Status',
    'PaymentMode',
    'Notes',
  ];

  const rows = filtered.map((e) => [
    e.year,
    monthLabel,
    e.date,
    e.category,
    e.title,
    e.vendorName,
    e.amount,
    e.status,
    e.paymentMode,
    e.notes,
  ]);

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `society-expenses-${year}-${String(month).padStart(2, '0')}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
