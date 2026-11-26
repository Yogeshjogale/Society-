import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CalendarRange,
  Check,
  FileSpreadsheet,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { BulkPenaltyModal } from './components/BulkPenaltyModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ExpenseModal } from './components/ExpenseModal';
import { MemberModal } from './components/MemberModal';
import { MembersAndSheetsView } from './components/MembersAndSheetsView';
import { MonthlyLedgerView } from './components/MonthlyLedgerView';
import { PaymentPenaltyModal } from './components/PaymentPenaltyModal';
import { PendingDuesView } from './components/PendingDuesView';
import { SocietyExpensesView } from './components/SocietyExpensesView';
import { WhatsAppReminderModal } from './components/WhatsAppReminderModal';
import { YearlyMatrixView } from './components/YearlyMatrixView';
import { getMonthName, translations } from './i18n/translations';
import {
  clearCachedToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  DriveFileItem,
  findOrCreateSocietyFolder,
  listAppDriveFiles,
  moveFileToFolder,
  uploadBackupToDrive,
} from './services/googleDrive';
import {
  createSocietySpreadsheet,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  pullFromGoogleSheets,
  syncAllToGoogleSheets,
  TAB_EXPENSES,
  TAB_LEDGER,
  TAB_MEMBERS,
  TAB_SUMMARY,
} from './services/googleSheets';
import {
  loadExpenses,
  loadLanguage,
  loadMembers,
  loadRecords,
  loadSettings,
  saveExpenses,
  saveLanguage,
  saveMembers,
  saveRecords,
  saveSettings,
} from './services/localStore';
import {
  ActiveTab,
  ConfirmDialogState,
  ExpenseCategory,
  ExpenseStatus,
  Language,
  MaintenanceRecord,
  Member,
  PaymentMode,
  ReminderTarget,
  SocietyExpense,
  SocietySettings,
} from './types/society';
import {
  computeMonthSummary,
  exportLedgerToCsv,
  getEffectiveRecord,
  makeRecordId,
} from './utils/ledgerHelpers';

const YEARS_LIST = [2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];

export default function App() {
  const now = new Date();
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [members, setMembers] = useState<Member[]>(() => loadMembers());
  const [records, setRecords] = useState<Record<string, MaintenanceRecord>>(
    () => loadRecords()
  );
  const [expenses, setExpenses] = useState<SocietyExpense[]>(() =>
    loadExpenses()
  );
  const [settings, setSettings] = useState<SocietySettings>(() =>
    loadSettings()
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('ledger');
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(
    now.getMonth() + 1
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Society name inline edit
  const [editingSocietyName, setEditingSocietyName] = useState(false);
  const [societyNameDraft, setSocietyNameDraft] = useState(
    settings.societyName
  );

  // Modals
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<SocietyExpense | null>(
    null
  );
  const [paymentModalTarget, setPaymentModalTarget] = useState<{
    member: Member;
    record: MaintenanceRecord;
  } | null>(null);
  const [bulkPenaltyOpen, setBulkPenaltyOpen] = useState(false);
  const [reminderTarget, setReminderTarget] = useState<ReminderTarget | null>(
    null
  );
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(
    null
  );

  // Google Auth & Sheets state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);

  const t = translations[lang];

  // Persist local state changes
  useEffect(() => {
    saveMembers(members);
  }, [members]);

  useEffect(() => {
    saveRecords(records);
  }, [records]);

  useEffect(() => {
    saveExpenses(expenses);
  }, [expenses]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveLanguage(lang);
  }, [lang]);

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
      },
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const monthSummary = useMemo(
    () => computeMonthSummary(members, records, selectedYear, selectedMonth),
    [members, records, selectedYear, selectedMonth]
  );

  const handleUpdateSettings = (patch: Partial<SocietySettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveMember = (
    data: {
      flatNo: string;
      name: string;
      phone: string;
      defaultMaintenance: number;
      active: boolean;
    },
    addAnother: boolean
  ) => {
    if (editingMember) {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === editingMember.id
            ? {
                ...m,
                ...data,
              }
            : m
        )
      );
      setEditingMember(null);
      setMemberModalOpen(false);
    } else {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? `M-${crypto.randomUUID().slice(0, 8)}`
          : `M-${Date.now()}`;
      const nextMember: Member = {
        id,
        flatNo: data.flatNo,
        name: data.name,
        phone: data.phone,
        defaultMaintenance: data.defaultMaintenance,
        active: data.active,
        createdAt: new Date().toISOString(),
      };
      setMembers((prev) => [...prev, nextMember]);
      if (!addAnother) {
        setMemberModalOpen(false);
      }
    }
  };

  const handleRequestDeleteMember = (member: Member) => {
    setConfirmDialog({
      isOpen: true,
      title: t.confirmDeleteMemberTitle,
      message: t.confirmDeleteMemberMsg,
      details: [`${member.flatNo} · ${member.name}`],
      confirmLabel: t.delete,
      cancelLabel: t.cancel,
      tone: 'danger',
      onConfirm: () => {
        setMembers((prev) => prev.filter((m) => m.id !== member.id));
        setRecords((prev) => {
          const next: Record<string, MaintenanceRecord> = {};
          for (const [key, rec] of Object.entries(prev)) {
            if (rec.memberId !== member.id) {
              next[key] = rec;
            }
          }
          return next;
        });
      },
    });
  };

  const handleQuickMarkPaid = (member: Member, record: MaintenanceRecord) => {
    const rid = makeRecordId(record.year, record.month, member.id);
    const updated: MaintenanceRecord = {
      ...record,
      recordId: rid,
      status: 'PAID',
      paidDate: record.paidDate || new Date().toISOString().slice(0, 10),
      paymentMode: record.paymentMode || 'UPI',
      updatedAt: new Date().toISOString(),
    };
    setRecords((prev) => ({ ...prev, [rid]: updated }));
  };

  const handleSavePaymentRecord = (updated: MaintenanceRecord) => {
    setRecords((prev) => ({ ...prev, [updated.recordId]: updated }));
    setPaymentModalTarget(null);
  };

  const handleSaveExpense = (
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
  ) => {
    const parsedDate = data.date ? new Date(data.date) : null;
    const itemYear =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.getFullYear()
        : selectedYear;
    const itemMonth =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.getMonth() + 1
        : selectedMonth;

    if (editingExpense) {
      setExpenses((prev) =>
        prev.map((ex) =>
          ex.id === editingExpense.id
            ? {
                ...ex,
                ...data,
                year: itemYear,
                month: itemMonth,
                updatedAt: new Date().toISOString(),
              }
            : ex
        )
      );
      setEditingExpense(null);
      setExpenseModalOpen(false);
    } else {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? `E-${crypto.randomUUID().slice(0, 8)}`
          : `E-${Date.now()}`;
      const nextExpense: SocietyExpense = {
        id,
        year: itemYear,
        month: itemMonth,
        ...data,
        updatedAt: new Date().toISOString(),
      };
      setExpenses((prev) => [nextExpense, ...prev]);
      if (!addAnother) {
        setExpenseModalOpen(false);
      }
    }
  };

  const handleQuickMarkExpensePaid = (expense: SocietyExpense) => {
    setExpenses((prev) =>
      prev.map((ex) =>
        ex.id === expense.id
          ? {
              ...ex,
              status: 'PAID',
              paymentMode: ex.paymentMode || 'UPI',
              updatedAt: new Date().toISOString(),
            }
          : ex
      )
    );
  };

  const handleRequestDeleteExpense = (expense: SocietyExpense) => {
    setConfirmDialog({
      isOpen: true,
      title: t.confirmDeleteExpenseTitle,
      message: t.confirmDeleteExpenseMsg,
      details: [`${expense.title} · ₹${expense.amount}`],
      confirmLabel: t.delete,
      cancelLabel: t.cancel,
      tone: 'danger',
      onConfirm: () => {
        setExpenses((prev) => prev.filter((ex) => ex.id !== expense.id));
      },
    });
  };

  const handleApplyBulkPenalty = (
    amount: number,
    reason: string,
    mode: 'add' | 'set'
  ) => {
    setBulkPenaltyOpen(false);
    const activeMembers = members.filter((m) => m.active);
    const pendingList = activeMembers
      .map((member) => ({
        member,
        rec: getEffectiveRecord(records, member, selectedYear, selectedMonth),
      }))
      .filter(({ rec }) => rec.status === 'PENDING');

    if (pendingList.length === 0) return;

    setConfirmDialog({
      isOpen: true,
      title: t.confirmBulkPenaltyTitle,
      message: t.confirmBulkPenaltyMsg,
      details: [
        `${getMonthName(selectedMonth, lang)} ${selectedYear}`,
        `${pendingList.length} ${t.pendingCount}`,
        `${t.penaltyAmountLabel}: ₹${amount}`,
      ],
      confirmLabel: t.confirm,
      cancelLabel: t.cancel,
      tone: 'danger',
      onConfirm: () => {
        const nowIso = new Date().toISOString();
        setRecords((prev) => {
          const next = { ...prev };
          for (const { member, rec } of pendingList) {
            const rid = makeRecordId(selectedYear, selectedMonth, member.id);
            const nextPenalty =
              mode === 'add' ? rec.penaltyAmount + amount : amount;
            next[rid] = {
              ...rec,
              recordId: rid,
              penaltyAmount: nextPenalty,
              penaltyReason: reason || rec.penaltyReason,
              updatedAt: nowIso,
            };
          }
          return next;
        });
      },
    });
  };

  // Google Auth handlers
  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setSyncNotice(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setNeedsAuth(false);
    } catch (err: any) {
      setSyncNotice({
        type: 'error',
        text: err?.message || 'Google Sign-In failed.',
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logout();
    setGoogleUser(null);
    setNeedsAuth(true);
    setSyncNotice(null);
  };

  const handleSheetsApiError = (err: any) => {
    if (err?.status === 401 || err?.status === 403) {
      clearCachedToken();
      setNeedsAuth(true);
    }
    setSyncNotice({
      type: 'error',
      text: err?.message || 'Google Sheets request failed.',
    });
  };

  const requireAccessToken = (): string | null => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setActiveTab('members_sheets');
      setSyncNotice({
        type: 'error',
        text: t.googleSignedOutDesc,
      });
      return null;
    }
    return token;
  };

  const handleRequestCreateSpreadsheet = () => {
    const token = requireAccessToken();
    if (!token) return;

    setConfirmDialog({
      isOpen: true,
      title: t.confirmCreateSheetTitle,
      message: t.confirmCreateSheetMsg,
      details: [
        `${settings.societyName} - Maintenance Ledger`,
        `Tabs: ${TAB_MEMBERS}, ${TAB_LEDGER}, ${TAB_SUMMARY}, ${TAB_EXPENSES}`,
        `${members.length} ${t.totalMembers} · ${expenses.length} ${t.navExpenses}`,
      ],
      confirmLabel: t.confirm,
      cancelLabel: t.cancel,
      tone: 'primary',
      onConfirm: async () => {
        const freshToken = requireAccessToken();
        if (!freshToken) return;
        setIsSyncing(true);
        setSyncNotice(null);
        try {
          const meta = await createSocietySpreadsheet(
            freshToken,
            settings.societyName
          );
          await syncAllToGoogleSheets(
            freshToken,
            meta.spreadsheetId,
            members,
            records,
            expenses,
            selectedYear
          );
          handleUpdateSettings({
            spreadsheetId: meta.spreadsheetId,
            spreadsheetTitle: meta.title,
            spreadsheetUrl: meta.spreadsheetUrl,
            lastSyncedAt: new Date().toISOString(),
          });
          setSyncNotice({ type: 'success', text: t.sheetCreateSuccess });
        } catch (err) {
          handleSheetsApiError(err);
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleLinkSpreadsheet = async (urlOrId: string) => {
    const token = requireAccessToken();
    if (!token) return;
    const spreadsheetId = extractSpreadsheetId(urlOrId);
    if (!spreadsheetId) return;

    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const meta = await getSpreadsheetMetadata(token, spreadsheetId);
      handleUpdateSettings({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
      });
      setSyncNotice({ type: 'success', text: t.sheetLinkSuccess });
    } catch (err) {
      handleSheetsApiError(err);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRequestSyncToSheets = () => {
    const token = requireAccessToken();
    if (!token || !settings.spreadsheetId) return;

    setConfirmDialog({
      isOpen: true,
      title: t.confirmSyncTitle,
      message: t.confirmSyncMsg,
      details: [
        `Sheet: ${settings.spreadsheetTitle || settings.spreadsheetId}`,
        `Tabs: ${TAB_MEMBERS}, ${TAB_LEDGER}, ${TAB_SUMMARY}, ${TAB_EXPENSES}`,
        `${members.length} ${t.totalMembers} · ${expenses.length} ${t.navExpenses}`,
      ],
      confirmLabel: t.confirm,
      cancelLabel: t.cancel,
      tone: 'primary',
      onConfirm: async () => {
        const freshToken = requireAccessToken();
        if (!freshToken) return;
        setIsSyncing(true);
        setSyncNotice(null);
        try {
          const meta = await syncAllToGoogleSheets(
            freshToken,
            settings.spreadsheetId,
            members,
            records,
            expenses,
            selectedYear
          );
          handleUpdateSettings({
            spreadsheetTitle: meta.title,
            spreadsheetUrl: meta.spreadsheetUrl,
            lastSyncedAt: new Date().toISOString(),
          });
          setSyncNotice({ type: 'success', text: t.sheetSyncSuccess });
        } catch (err) {
          handleSheetsApiError(err);
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleRequestPullFromSheets = () => {
    const token = requireAccessToken();
    if (!token || !settings.spreadsheetId) return;

    setConfirmDialog({
      isOpen: true,
      title: t.confirmPullTitle,
      message: t.confirmPullMsg,
      details: [
        `Sheet: ${settings.spreadsheetTitle || settings.spreadsheetId}`,
        `Tabs: ${TAB_MEMBERS}, ${TAB_LEDGER}, ${TAB_EXPENSES}`,
      ],
      confirmLabel: t.confirm,
      cancelLabel: t.cancel,
      tone: 'primary',
      onConfirm: async () => {
        const freshToken = requireAccessToken();
        if (!freshToken) return;
        setIsSyncing(true);
        setSyncNotice(null);
        try {
          const pulled = await pullFromGoogleSheets(
            freshToken,
            settings.spreadsheetId
          );
          setMembers(pulled.members);
          setRecords(pulled.records);
          if (pulled.expenses.length > 0) {
            setExpenses(pulled.expenses);
          }
          handleUpdateSettings({
            spreadsheetTitle: pulled.meta.title,
            spreadsheetUrl: pulled.meta.spreadsheetUrl,
            lastSyncedAt: new Date().toISOString(),
          });
          setSyncNotice({ type: 'success', text: t.sheetPullSuccess });
        } catch (err) {
          handleSheetsApiError(err);
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleRefreshDriveFiles = async (folderIdOverride?: string) => {
    const token = requireAccessToken();
    if (!token) return;
    const folderId = folderIdOverride || settings.driveFolderId || undefined;
    try {
      const files = await listAppDriveFiles(token, folderId);
      setDriveFiles(files);
    } catch (err) {
      handleSheetsApiError(err);
    }
  };

  const handleRequestSaveAllToDriveAndSheets = () => {
    const token = requireAccessToken();
    if (!token) return;

    const folderLabel =
      settings.driveFolderName ||
      `${settings.societyName.trim() || 'Society'} - Maintenance Data`;

    setConfirmDialog({
      isOpen: true,
      title: t.confirmDriveSaveAllTitle,
      message: t.confirmDriveSaveAllMsg,
      details: [
        `Google Drive Folder: ${folderLabel}`,
        `Google Sheet Tabs: ${TAB_MEMBERS}, ${TAB_LEDGER}, ${TAB_SUMMARY}, ${TAB_EXPENSES}`,
        `JSON Backup: ${members.length} ${t.totalMembers} · ${expenses.length} ${t.navExpenses}`,
      ],
      confirmLabel: t.confirm,
      cancelLabel: t.cancel,
      tone: 'primary',
      onConfirm: async () => {
        const freshToken = requireAccessToken();
        if (!freshToken) return;
        setIsSyncing(true);
        setSyncNotice(null);
        try {
          // 1. Ensure Google Drive Folder
          const folder = await findOrCreateSocietyFolder(
            freshToken,
            settings.societyName
          );

          // 2. Create or update Google Spreadsheet & move into folder
          let sheetId = settings.spreadsheetId;
          let sheetTitle = settings.spreadsheetTitle;
          let sheetUrl = settings.spreadsheetUrl;

          if (!sheetId) {
            const meta = await createSocietySpreadsheet(
              freshToken,
              settings.societyName
            );
            sheetId = meta.spreadsheetId;
            sheetTitle = meta.title;
            sheetUrl = meta.spreadsheetUrl;
          }

          await moveFileToFolder(freshToken, sheetId, folder.id);

          const syncedMeta = await syncAllToGoogleSheets(
            freshToken,
            sheetId,
            members,
            records,
            expenses,
            selectedYear
          );
          sheetTitle = syncedMeta.title;
          sheetUrl = syncedMeta.spreadsheetUrl;

          // 3. Upload JSON Backup to Google Drive Folder
          const nowIso = new Date().toISOString();
          const nextSettings: SocietySettings = {
            ...settings,
            spreadsheetId: sheetId,
            spreadsheetTitle: sheetTitle,
            spreadsheetUrl: sheetUrl,
            lastSyncedAt: nowIso,
            driveFolderId: folder.id,
            driveFolderName: folder.name,
            driveFolderUrl:
              folder.webViewLink ||
              `https://drive.google.com/drive/folders/${folder.id}`,
            lastDriveBackupAt: nowIso,
          };

          await uploadBackupToDrive(
            freshToken,
            folder.id,
            settings.societyName,
            {
              members,
              records,
              expenses,
              settings: nextSettings,
            }
          );

          handleUpdateSettings(nextSettings);
          const files = await listAppDriveFiles(freshToken, folder.id);
          setDriveFiles(files);
          setSyncNotice({ type: 'success', text: t.driveSaveAllSuccess });
        } catch (err) {
          handleSheetsApiError(err);
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleRequestSaveBackupToDrive = () => {
    const token = requireAccessToken();
    if (!token) return;

    const folderLabel =
      settings.driveFolderName ||
      `${settings.societyName.trim() || 'Society'} - Maintenance Data`;

    setConfirmDialog({
      isOpen: true,
      title: t.confirmDriveBackupTitle,
      message: t.confirmDriveBackupMsg,
      details: [
        `Google Drive Folder: ${folderLabel}`,
        `${members.length} ${t.totalMembers} · ${expenses.length} ${t.navExpenses}`,
      ],
      confirmLabel: t.confirm,
      cancelLabel: t.cancel,
      tone: 'primary',
      onConfirm: async () => {
        const freshToken = requireAccessToken();
        if (!freshToken) return;
        setIsSyncing(true);
        setSyncNotice(null);
        try {
          const folder = await findOrCreateSocietyFolder(
            freshToken,
            settings.societyName
          );
          const nowIso = new Date().toISOString();
          const nextSettings: SocietySettings = {
            ...settings,
            driveFolderId: folder.id,
            driveFolderName: folder.name,
            driveFolderUrl:
              folder.webViewLink ||
              `https://drive.google.com/drive/folders/${folder.id}`,
            lastDriveBackupAt: nowIso,
          };
          await uploadBackupToDrive(
            freshToken,
            folder.id,
            settings.societyName,
            {
              members,
              records,
              expenses,
              settings: nextSettings,
            }
          );
          handleUpdateSettings(nextSettings);
          const files = await listAppDriveFiles(freshToken, folder.id);
          setDriveFiles(files);
          setSyncNotice({ type: 'success', text: t.driveBackupSuccess });
        } catch (err) {
          handleSheetsApiError(err);
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'ledger',
      label: t.navLedger,
      icon: <BookOpenCheck className="h-4 w-4" />,
    },
    {
      id: 'pending',
      label: t.navPending,
      icon: <AlertCircle className="h-4 w-4" />,
      count: monthSummary.pendingCount,
    },
    {
      id: 'yearly',
      label: t.navYearly,
      icon: <CalendarRange className="h-4 w-4" />,
    },
    {
      id: 'expenses',
      label: t.navExpenses,
      icon: <Wrench className="h-4 w-4" />,
    },
    {
      id: 'members_sheets',
      label: t.navMembersSheets,
      icon: <FileSpreadsheet className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text element Brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileNavOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              {t.appTitle}
            </button>
          </div>

          {/* Zone 2: 4 concise single-line text navigation links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-5 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-teal-800 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="font-mono-num ml-1.5 text-xs text-amber-700">
                      ({item.count})
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-teal-700" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{t.addMemberBtn}</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex h-10 items-center justify-between rounded-lg px-3 text-sm font-medium ${
                    activeTab === item.id
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="font-mono-num text-xs font-semibold text-amber-700">
                      {item.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Workspace Frame */}
      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 sm:px-6">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col gap-5 lg:flex">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">
              {lang === 'mr' ? 'सोसायटीचे नाव' : 'Society Name'}
            </div>
            {editingSocietyName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleUpdateSettings({
                    societyName:
                      societyNameDraft.trim() || t.defaultSocietyName,
                  });
                  setEditingSocietyName(false);
                }}
                className="mt-2 space-y-2"
              >
                <input
                  type="text"
                  value={societyNameDraft}
                  onChange={(e) => setSocietyNameDraft(e.target.value)}
                  placeholder={t.societyNamePlaceholder}
                  autoFocus
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-teal-700 px-2.5 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{t.save}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSocietyName(false)}
                    className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    {t.cancel}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-1 flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-slate-900 leading-snug">
                  {settings.societyName}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSocietyNameDraft(settings.societyName);
                    setEditingSocietyName(true);
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label={t.editSocietyName}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <nav className="rounded-xl border border-slate-200 bg-white p-2">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex h-10 w-full items-center justify-between rounded-lg px-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="font-mono-num text-xs font-semibold text-amber-700">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sidebar Google Drive & Sheets quick status */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-teal-700" />
              <span>Google Drive & Sheets</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {settings.spreadsheetId
                ? settings.spreadsheetTitle || settings.spreadsheetId
                : lang === 'mr'
                  ? 'अद्याप Google Drive / Sheet जोडलेली नाही.'
                  : 'Not saved to Google Drive yet.'}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {!needsAuth ? (
                <button
                  type="button"
                  onClick={
                    settings.spreadsheetId
                      ? handleRequestSyncToSheets
                      : handleRequestSaveAllToDriveAndSheets
                  }
                  disabled={isSyncing}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {settings.spreadsheetId
                      ? t.syncToSheetsBtn
                      : t.saveAllDriveSheetsBtn}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('members_sheets')}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'mr'
                      ? 'Drive / Sheets जोडा'
                      : 'Connect Drive & Sheets'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="min-w-0 flex-1 space-y-6">
          {/* Workspace Period & Language Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="year-select"
                  className="text-xs font-medium text-slate-500 whitespace-nowrap"
                >
                  {t.yearLabel}
                </label>
                <select
                  id="year-select"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="font-mono-num h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {YEARS_LIST.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {activeTab !== 'yearly' && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="month-select"
                    className="text-xs font-medium text-slate-500 whitespace-nowrap"
                  >
                    {t.monthLabel}
                  </label>
                  <select
                    id="month-select"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 focus:border-teal-700 focus:outline-none"
                  >
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map(
                      (mo) => (
                        <option key={mo} value={mo}>
                          {getMonthName(mo, lang, false)}
                        </option>
                      )
                    )}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div
                className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
                role="group"
                aria-label="Language switch"
              >
                <button
                  type="button"
                  onClick={() => setLang('mr')}
                  className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    lang === 'mr'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  मराठी
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    lang === 'en'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          {/* Active View */}
          {activeTab === 'ledger' && (
            <MonthlyLedgerView
              members={members}
              records={records}
              expenses={expenses}
              year={selectedYear}
              month={selectedMonth}
              lang={lang}
              onQuickMarkPaid={handleQuickMarkPaid}
              onOpenPaymentModal={(member, record) =>
                setPaymentModalTarget({ member, record })
              }
              onOpenAddMember={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
              onOpenBulkPenalty={() => setBulkPenaltyOpen(true)}
              onSendReminder={setReminderTarget}
              onViewExpenses={() => setActiveTab('expenses')}
            />
          )}

          {activeTab === 'pending' && (
            <PendingDuesView
              members={members}
              records={records}
              year={selectedYear}
              month={selectedMonth}
              lang={lang}
              onQuickMarkPaid={handleQuickMarkPaid}
              onOpenPaymentModal={(member, record) =>
                setPaymentModalTarget({ member, record })
              }
              onOpenBulkPenalty={() => setBulkPenaltyOpen(true)}
              onSelectMonth={setSelectedMonth}
              onSendReminder={setReminderTarget}
            />
          )}

          {activeTab === 'yearly' && (
            <YearlyMatrixView
              members={members}
              records={records}
              year={selectedYear}
              lang={lang}
              onOpenPaymentModal={(member, record) =>
                setPaymentModalTarget({ member, record })
              }
              onOpenAddMember={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
            />
          )}

          {activeTab === 'expenses' && (
            <SocietyExpensesView
              expenses={expenses}
              members={members}
              records={records}
              year={selectedYear}
              month={selectedMonth}
              lang={lang}
              onAddExpense={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
              onEditExpense={(expense) => {
                setEditingExpense(expense);
                setExpenseModalOpen(true);
              }}
              onDeleteExpense={handleRequestDeleteExpense}
              onQuickMarkExpensePaid={handleQuickMarkExpensePaid}
            />
          )}

          {activeTab === 'members_sheets' && (
            <MembersAndSheetsView
              members={members}
              settings={settings}
              lang={lang}
              googleUser={googleUser}
              needsAuth={needsAuth}
              isLoggingIn={isLoggingIn}
              isSyncing={isSyncing}
              syncNotice={syncNotice}
              driveFiles={driveFiles}
              onGoogleLogin={handleGoogleLogin}
              onGoogleLogout={handleGoogleLogout}
              onSaveAllToDriveAndSheets={handleRequestSaveAllToDriveAndSheets}
              onSaveBackupToDrive={handleRequestSaveBackupToDrive}
              onRefreshDriveFiles={() => handleRefreshDriveFiles()}
              onCreateSpreadsheet={handleRequestCreateSpreadsheet}
              onLinkSpreadsheet={handleLinkSpreadsheet}
              onSyncToSheets={handleRequestSyncToSheets}
              onPullFromSheets={handleRequestPullFromSheets}
              onUpdateSettings={handleUpdateSettings}
              onOpenAddMember={() => {
                setEditingMember(null);
                setMemberModalOpen(true);
              }}
              onEditMember={(member) => {
                setEditingMember(member);
                setMemberModalOpen(true);
              }}
              onDeleteMember={handleRequestDeleteMember}
              onExportCsv={() =>
                exportLedgerToCsv(
                  members,
                  records,
                  selectedYear,
                  selectedMonth,
                  lang
                )
              }
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <MemberModal
        isOpen={memberModalOpen}
        editingMember={editingMember}
        defaultMonthlyAmount={settings.defaultMonthlyAmount}
        lang={lang}
        onClose={() => {
          setMemberModalOpen(false);
          setEditingMember(null);
        }}
        onSave={handleSaveMember}
      />

      <PaymentPenaltyModal
        isOpen={Boolean(paymentModalTarget)}
        member={paymentModalTarget?.member || null}
        record={paymentModalTarget?.record || null}
        defaultPenaltyAmount={settings.defaultPenaltyAmount}
        lang={lang}
        onClose={() => setPaymentModalTarget(null)}
        onSave={handleSavePaymentRecord}
      />

      <BulkPenaltyModal
        isOpen={bulkPenaltyOpen}
        year={selectedYear}
        month={selectedMonth}
        pendingCount={monthSummary.pendingCount}
        defaultPenaltyAmount={settings.defaultPenaltyAmount}
        lang={lang}
        onClose={() => setBulkPenaltyOpen(false)}
        onApply={handleApplyBulkPenalty}
      />

      <ExpenseModal
        isOpen={expenseModalOpen}
        editingExpense={editingExpense}
        year={selectedYear}
        month={selectedMonth}
        lang={lang}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
      />

      <WhatsAppReminderModal
        isOpen={Boolean(reminderTarget)}
        target={reminderTarget}
        societyName={settings.societyName}
        defaultDueDay={settings.paymentDueDay}
        lang={lang}
        onClose={() => setReminderTarget(null)}
      />

      <ConfirmModal
        dialog={confirmDialog}
        onClose={() => setConfirmDialog(null)}
      />
    </div>
  );
}
