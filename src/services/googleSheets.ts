import { MONTHS_EN } from '../i18n/translations';
import {
  ExpenseCategory,
  ExpenseStatus,
  MaintenanceRecord,
  Member,
  PaymentMode,
  PaymentStatus,
  SocietyExpense,
} from '../types/society';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const TAB_MEMBERS = 'Members';
export const TAB_LEDGER = 'Maintenance_Ledger';
export const TAB_SUMMARY = 'Yearly_Summary';
export const TAB_EXPENSES = 'Society_Expenses';

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetTitles: string[];
  sheetIdsByTitle: Record<string, number>;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed;
}

async function sheetsFetch(url: string, accessToken: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let errMessage = `Google Sheets API error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        errMessage = errJson.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    const err = new Error(errMessage) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const data = await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title)`,
    accessToken
  );

  const sheetsList: Array<{ properties: { sheetId: number; title: string } }> =
    data.sheets || [];
  const sheetTitles: string[] = [];
  const sheetIdsByTitle: Record<string, number> = {};

  for (const s of sheetsList) {
    const title = s.properties?.title;
    if (title) {
      sheetTitles.push(title);
      sheetIdsByTitle[title] = s.properties.sheetId;
    }
  }

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Society Maintenance Ledger',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheetTitles,
    sheetIdsByTitle,
  };
}

export async function createSocietySpreadsheet(
  accessToken: string,
  societyName: string
): Promise<SpreadsheetMeta> {
  const title = `${societyName.trim() || 'Society'} - Maintenance Ledger`;
  const created = await sheetsFetch(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: TAB_MEMBERS,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: TAB_LEDGER,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: TAB_SUMMARY,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: TAB_EXPENSES,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const meta = await getSpreadsheetMetadata(accessToken, created.spreadsheetId);

  // Format header rows bold with subtle neutral fill
  const formatRequests = [TAB_MEMBERS, TAB_LEDGER, TAB_SUMMARY, TAB_EXPENSES]
    .map((tabName) => meta.sheetIdsByTitle[tabName])
    .filter((sheetId): sheetId is number => typeof sheetId === 'number')
    .map((sheetId) => ({
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 0,
          endRowIndex: 1,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.94, green: 0.96, blue: 0.98 },
            textFormat: { bold: true },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    }));

  if (formatRequests.length > 0) {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(meta.spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests: formatRequests }),
      }
    );
  }

  return meta;
}

export async function ensureRequiredTabs(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const missingTabs = [
    TAB_MEMBERS,
    TAB_LEDGER,
    TAB_SUMMARY,
    TAB_EXPENSES,
  ].filter((tab) => !meta.sheetTitles.includes(tab));

  if (missingTabs.length === 0) {
    return meta;
  }

  const requests = missingTabs.map((title) => ({
    addSheet: {
      properties: {
        title,
        gridProperties: { frozenRowCount: 1 },
      },
    },
  }));

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );

  return getSpreadsheetMetadata(accessToken, spreadsheetId);
}

export async function syncAllToGoogleSheets(
  accessToken: string,
  spreadsheetId: string,
  members: Member[],
  records: Record<string, MaintenanceRecord>,
  expenses: SocietyExpense[],
  selectedYear: number
): Promise<SpreadsheetMeta> {
  const meta = await ensureRequiredTabs(accessToken, spreadsheetId);

  // Build Members rows
  const memberHeader = [
    'MemberID',
    'FlatNo',
    'Name',
    'Phone',
    'DefaultMaintenance',
    'Active',
    'CreatedAt',
  ];
  const memberRows = members.map((m) => [
    m.id,
    m.flatNo,
    m.name,
    m.phone,
    m.defaultMaintenance,
    m.active ? 'TRUE' : 'FALSE',
    m.createdAt,
  ]);

  // Determine all tracked years (always include selectedYear plus any year present in records)
  const yearsSet = new Set<number>([selectedYear]);
  Object.values(records).forEach((rec) => {
    if (rec.year) yearsSet.add(rec.year);
  });
  const sortedYears = Array.from(yearsSet).sort((a, b) => a - b);

  // Build Maintenance_Ledger rows (include explicit rows for all active members in tracked years so Pending & Paid are both visible in Sheets/AppSheet!)
  const memberMap = new Map<string, Member>();
  members.forEach((m) => memberMap.set(m.id, m));

  const ledgerHeader = [
    'RecordID',
    'Year',
    'Month',
    'MonthName',
    'MemberID',
    'FlatNo',
    'MemberName',
    'BaseAmount',
    'PenaltyAmount',
    'PenaltyReason',
    'TotalPayable',
    'Status',
    'PaidDate',
    'PaymentMode',
    'Notes',
    'UpdatedAt',
  ];

  const ledgerRows: Array<Array<string | number>> = [];
  const emittedIds = new Set<string>();

  for (const yr of sortedYears) {
    for (let mo = 1; mo <= 12; mo++) {
      for (const m of members) {
        if (!m.active) continue;
        const rid = `${yr}-${mo}-${m.id}`;
        const existing = records[rid];
        const base = existing ? existing.baseAmount : m.defaultMaintenance;
        const penalty = existing ? existing.penaltyAmount : 0;
        const status: PaymentStatus = existing ? existing.status : 'PENDING';
        emittedIds.add(rid);

        ledgerRows.push([
          rid,
          yr,
          mo,
          MONTHS_EN[mo - 1],
          m.id,
          m.flatNo,
          m.name,
          base,
          penalty,
          existing?.penaltyReason || '',
          base + penalty,
          status,
          existing?.paidDate || '',
          existing?.paymentMode || '',
          existing?.notes || '',
          existing?.updatedAt || '',
        ]);
      }
    }
  }

  // Also include any historical records for inactive members if saved
  Object.values(records).forEach((rec) => {
    if (emittedIds.has(rec.recordId)) return;
    const m = memberMap.get(rec.memberId);
    if (!m) return;
    ledgerRows.push([
      rec.recordId,
      rec.year,
      rec.month,
      MONTHS_EN[Math.max(0, Math.min(11, rec.month - 1))],
      m.id,
      m.flatNo,
      m.name,
      rec.baseAmount,
      rec.penaltyAmount,
      rec.penaltyReason,
      rec.baseAmount + rec.penaltyAmount,
      rec.status,
      rec.paidDate,
      rec.paymentMode,
      rec.notes,
      rec.updatedAt,
    ]);
  });

  // Build Yearly_Summary rows across all tracked years
  const summaryHeader = [
    'SummaryID',
    'Year',
    'MemberID',
    'FlatNo',
    'MemberName',
    'MonthsPaid',
    'MonthsPending',
    'TotalPaid',
    'TotalPenalty',
    'TotalPendingDue',
  ];
  const summaryRows: Array<Array<string | number>> = [];

  for (const yr of sortedYears) {
    for (const m of members) {
      if (!m.active) continue;
      let monthsPaid = 0;
      let monthsPending = 0;
      let totalPaid = 0;
      let totalPenalty = 0;
      let totalPendingDue = 0;

      for (let mo = 1; mo <= 12; mo++) {
        const rid = `${yr}-${mo}-${m.id}`;
        const rec = records[rid];
        const base = rec ? rec.baseAmount : m.defaultMaintenance;
        const penalty = rec ? rec.penaltyAmount : 0;
        const status: PaymentStatus = rec ? rec.status : 'PENDING';
        totalPenalty += penalty;
        if (status === 'PAID') {
          monthsPaid += 1;
          totalPaid += base + penalty;
        } else {
          monthsPending += 1;
          totalPendingDue += base + penalty;
        }
      }

      summaryRows.push([
        `${yr}-${m.id}`,
        yr,
        m.id,
        m.flatNo,
        m.name,
        monthsPaid,
        monthsPending,
        totalPaid,
        totalPenalty,
        totalPendingDue,
      ]);
    }
  }

  // Build Society_Expenses rows
  const expensesHeader = [
    'ExpenseID',
    'Year',
    'Month',
    'MonthName',
    'Date',
    'Category',
    'Title',
    'VendorName',
    'Amount',
    'Status',
    'PaymentMode',
    'Notes',
    'UpdatedAt',
  ];
  const expensesRows = expenses.map((ex) => [
    ex.id,
    ex.year,
    ex.month,
    MONTHS_EN[Math.max(0, Math.min(11, ex.month - 1))],
    ex.date,
    ex.category,
    ex.title,
    ex.vendorName,
    ex.amount,
    ex.status,
    ex.paymentMode,
    ex.notes,
    ex.updatedAt,
  ]);

  // Clear existing ranges first so deleted rows don't linger
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [
          `'${TAB_MEMBERS}'!A:Z`,
          `'${TAB_LEDGER}'!A:Z`,
          `'${TAB_SUMMARY}'!A:Z`,
          `'${TAB_EXPENSES}'!A:Z`,
        ],
      }),
    }
  );

  // Write fresh values
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `'${TAB_MEMBERS}'!A1`,
            values: [memberHeader, ...memberRows],
          },
          {
            range: `'${TAB_LEDGER}'!A1`,
            values: [ledgerHeader, ...ledgerRows],
          },
          {
            range: `'${TAB_SUMMARY}'!A1`,
            values: [summaryHeader, ...summaryRows],
          },
          {
            range: `'${TAB_EXPENSES}'!A1`,
            values: [expensesHeader, ...expensesRows],
          },
        ],
      }),
    }
  );

  return meta;
}

export async function pullFromGoogleSheets(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  meta: SpreadsheetMeta;
  members: Member[];
  records: Record<string, MaintenanceRecord>;
  expenses: SocietyExpense[];
}> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);

  const membersTab = meta.sheetTitles.includes(TAB_MEMBERS)
    ? TAB_MEMBERS
    : meta.sheetTitles[0];
  const ledgerTab = meta.sheetTitles.includes(TAB_LEDGER) ? TAB_LEDGER : null;
  const expensesTab = meta.sheetTitles.includes(TAB_EXPENSES)
    ? TAB_EXPENSES
    : null;

  const ranges: string[] = [];
  let ledgerIdx = -1;
  let expensesIdx = -1;

  if (membersTab) ranges.push(`'${membersTab}'!A1:G5000`);
  if (ledgerTab) {
    ledgerIdx = ranges.length;
    ranges.push(`'${ledgerTab}'!A1:P20000`);
  }
  if (expensesTab) {
    expensesIdx = ranges.length;
    ranges.push(`'${expensesTab}'!A1:M10000`);
  }

  if (ranges.length === 0) {
    return { meta, members: [], records: {}, expenses: [] };
  }

  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const data = await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query}`,
    accessToken
  );

  const valueRanges: Array<{ values?: string[][] }> = data.valueRanges || [];
  const memberValues = valueRanges[0]?.values || [];
  const ledgerValues =
    ledgerIdx >= 0 ? valueRanges[ledgerIdx]?.values || [] : [];
  const expenseValues =
    expensesIdx >= 0 ? valueRanges[expensesIdx]?.values || [] : [];

  const members: Member[] = [];
  for (let i = 1; i < memberValues.length; i++) {
    const row = memberValues[i];
    if (!row || !row[0] || !row[2]) continue;
    members.push({
      id: String(row[0]).trim(),
      flatNo: String(row[1] || '').trim(),
      name: String(row[2]).trim(),
      phone: String(row[3] || '').trim(),
      defaultMaintenance: Number(row[4]) || 0,
      active: String(row[5] || 'TRUE').toUpperCase() !== 'FALSE',
      createdAt: String(row[6] || new Date().toISOString()),
    });
  }

  const records: Record<string, MaintenanceRecord> = {};
  for (let i = 1; i < ledgerValues.length; i++) {
    const row = ledgerValues[i];
    if (!row || !row[0]) continue;
    const year = Number(row[1]);
    const month = Number(row[2]);
    const memberId = String(row[4] || '').trim();
    if (!year || !month || !memberId) continue;

    const recordId = `${year}-${month}-${memberId}`;
    const rawStatus = String(row[11] || 'PENDING').toUpperCase();
    const status: PaymentStatus = rawStatus === 'PAID' ? 'PAID' : 'PENDING';
    const rawMode = String(row[13] || '').toUpperCase();
    const paymentMode: PaymentMode =
      rawMode === 'UPI' || rawMode === 'CASH' || rawMode === 'CHEQUE' || rawMode === 'BANK'
        ? rawMode
        : '';

    records[recordId] = {
      recordId,
      year,
      month,
      memberId,
      baseAmount: Number(row[7]) || 0,
      penaltyAmount: Number(row[8]) || 0,
      penaltyReason: String(row[9] || ''),
      status,
      paidDate: String(row[12] || ''),
      paymentMode,
      notes: String(row[14] || ''),
      updatedAt: String(row[15] || new Date().toISOString()),
    };
  }

  const validCats: ExpenseCategory[] = [
    'LIGHT_BILL',
    'PLUMBING',
    'WATER_BILL',
    'LIFT_MAINTENANCE',
    'CLEANING_SECURITY',
    'REPAIR_CIVIL',
    'OTHER',
  ];
  const expenses: SocietyExpense[] = [];
  for (let i = 1; i < expenseValues.length; i++) {
    const row = expenseValues[i];
    if (!row || !row[0] || !row[6]) continue;
    const year = Number(row[1]);
    const month = Number(row[2]);
    if (!year || !month) continue;
    const rawCat = String(row[5] || 'OTHER').toUpperCase() as ExpenseCategory;
    const category: ExpenseCategory = validCats.includes(rawCat)
      ? rawCat
      : 'OTHER';
    const rawStatus = String(row[9] || 'PAID').toUpperCase();
    const status: ExpenseStatus =
      rawStatus === 'PENDING' ? 'PENDING' : 'PAID';
    const rawMode = String(row[10] || '').toUpperCase();
    const paymentMode: PaymentMode =
      rawMode === 'UPI' || rawMode === 'CASH' || rawMode === 'CHEQUE' || rawMode === 'BANK'
        ? rawMode
        : '';

    expenses.push({
      id: String(row[0]).trim(),
      year,
      month,
      date: String(row[4] || ''),
      category,
      title: String(row[6] || '').trim(),
      vendorName: String(row[7] || '').trim(),
      amount: Number(row[8]) || 0,
      status,
      paymentMode,
      notes: String(row[11] || ''),
      updatedAt: String(row[12] || new Date().toISOString()),
    });
  }

  return { meta, members, records, expenses };
}
