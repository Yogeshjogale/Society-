export type Language = 'mr' | 'en';

export type PaymentStatus = 'PAID' | 'PENDING';

export type PaymentMode = 'UPI' | 'CASH' | 'CHEQUE' | 'BANK' | '';

export interface Member {
  id: string;
  flatNo: string;
  name: string;
  phone: string;
  defaultMaintenance: number;
  active: boolean;
  createdAt: string;
}

export interface MaintenanceRecord {
  recordId: string; // `${year}-${month}-${memberId}`
  year: number;
  month: number; // 1 to 12
  memberId: string;
  baseAmount: number;
  penaltyAmount: number;
  penaltyReason: string;
  status: PaymentStatus;
  paidDate: string; // YYYY-MM-DD or ''
  paymentMode: PaymentMode;
  notes: string;
  updatedAt: string;
}

export interface SocietySettings {
  societyName: string;
  defaultMonthlyAmount: number;
  defaultPenaltyAmount: number;
  paymentDueDay: number;
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  lastSyncedAt: string;
  driveFolderId: string;
  driveFolderName: string;
  driveFolderUrl: string;
  lastDriveBackupAt: string;
}

export interface ReminderTarget {
  member: Member;
  periodLabel: string;
  baseAmount: number;
  penaltyAmount: number;
  totalDue: number;
  year: number;
  month: number;
}

export type ActiveTab =
  | 'ledger'
  | 'pending'
  | 'yearly'
  | 'expenses'
  | 'members_sheets';

export type ExpenseCategory =
  | 'LIGHT_BILL'
  | 'PLUMBING'
  | 'WATER_BILL'
  | 'LIFT_MAINTENANCE'
  | 'CLEANING_SECURITY'
  | 'REPAIR_CIVIL'
  | 'OTHER';

export type ExpenseStatus = 'PAID' | 'PENDING';

export interface SocietyExpense {
  id: string;
  year: number;
  month: number; // 1 to 12
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  title: string;
  vendorName: string;
  amount: number;
  status: ExpenseStatus;
  paymentMode: PaymentMode;
  notes: string;
  updatedAt: string;
}

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  message: string;
  details?: string[];
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}
