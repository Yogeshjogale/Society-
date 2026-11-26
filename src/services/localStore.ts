import {
  Language,
  MaintenanceRecord,
  Member,
  SocietyExpense,
  SocietySettings,
} from '../types/society';

const STORAGE_KEYS = {
  members: 'society_ledger_members_v1',
  seededMembersV2: 'society_ledger_seeded_members_v2',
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

const PRESET_MEMBERS: Member[] = [
  {
    id: 'M-yogesh-a1-101',
    flatNo: 'A1-101',
    name: 'Yogesh Jogale',
    phone: '8655858363',
    defaultMaintenance: DEFAULT_SETTINGS.defaultMonthlyAmount,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'M-ritesh-301',
    flatNo: '301',
    name: 'Ritesh Bendre',
    phone: '8655345789',
    defaultMaintenance: DEFAULT_SETTINGS.defaultMonthlyAmount,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export function loadMembers(): Member[] {
  let existing: Member[] = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.members);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        existing = parsed;
      }
    }
  } catch {
    existing = [];
  }

  try {
    if (!localStorage.getItem(STORAGE_KEYS.seededMembersV2)) {
      const merged = [...existing];
      for (const preset of PRESET_MEMBERS) {
        const alreadyExists = merged.some(
          (m) =>
            m.flatNo.trim().toLowerCase() === preset.flatNo.toLowerCase() ||
            (m.phone && m.phone.trim() === preset.phone)
        );
        if (!alreadyExists) {
          merged.push(preset);
        }
      }
      localStorage.setItem(STORAGE_KEYS.members, JSON.stringify(merged));
      localStorage.setItem(STORAGE_KEYS.seededMembersV2, '1');
      return merged;
    }
  } catch {
    // Ignore storage errors and return parsed list
  }

  return existing;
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
