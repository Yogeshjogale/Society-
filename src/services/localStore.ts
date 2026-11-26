import {
  Language,
  MaintenanceRecord,
  Member,
  SocietyExpense,
  SocietySettings,
} from '../types/society';

const STORAGE_KEYS = {
  members: 'society_ledger_members_v1',
  records: 'society_ledger_records_v1',
  expenses: 'society_ledger_expenses_v1',
  settings: 'society_ledger_settings_v1',
  language: 'society_ledger_lang_v1',
};

export const DEFAULT_SETTINGS: SocietySettings = {
  societyName: 'माझी गृहनिर्माण सोसायटी',
  defaultMonthlyAmount: 1500,
  defaultPenaltyAmount: 200,
  paymentDueDay: 10,
  spreadsheetId: '',
  spreadsheetTitle: '',
  spreadsheetUrl: '',
  lastSyncedAt: '',
  driveFolderId: '',
  driveFolderName: '',
  driveFolderUrl: '',
  lastDriveBackupAt: '',
};

export function loadMembers(): Member[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.members);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMembers(members: Member[]): void {
  localStorage.setItem(STORAGE_KEYS.members, JSON.stringify(members));
}

export function loadRecords(): Record<string, MaintenanceRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.records);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveRecords(records: Record<string, MaintenanceRecord>): void {
  localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(records));
}

export function loadExpenses(): SocietyExpense[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.expenses);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveExpenses(expenses: SocietyExpense[]): void {
  localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
}

export function loadSettings(): SocietySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: SocietySettings): void {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function loadLanguage(): Language {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.language);
    return raw === 'en' ? 'en' : 'mr';
  } catch {
    return 'mr';
  }
}

export function saveLanguage(lang: Language): void {
  localStorage.setItem(STORAGE_KEYS.language, lang);
}
