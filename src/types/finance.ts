export type TransactionType = 'revenue' | 'expense' | 'transfer';

export type NavSection =
  | 'overview'
  | 'accounts'
  | 'advisor'
  | 'transactions'
  | 'categories'
  | 'setup';

export type TimeframeKey = '3m' | '6m' | '12m' | 'ytd' | 'all';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'NGN';

export interface Transaction {
  id: string;
  rowNumber: number; // 1-based row index in Google Sheets
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: string;
  description: string;
  amount: number; // Always positive magnitude
  account: string; // Primary account (or source account for transfers)
  toAccount: string; // Destination account for interbank transfers
  notes: string;
}

export interface TransactionDraft {
  date: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  account: string;
  toAccount: string;
  notes: string;
  transferFee?: number; // Optional bank transfer fee logged as a paired expense row
}

export interface BankAccount {
  id: string;
  rowNumber: number; // 1-based row index in Accounts tab (0 if inferred only from transactions)
  name: string;
  institution: string;
  accountType: string;
  openingBalance: number;
  notes: string;
  isTrackedInSheet: boolean;
}

export interface BankAccountDraft {
  name: string;
  institution: string;
  accountType: string;
  openingBalance: number;
  notes: string;
}

export interface AccountSummary {
  account: BankAccount;
  currentBalance: number;
  totalRevenue: number;
  totalExpenses: number;
  transfersIn: number;
  transfersOut: number;
  netTransfers: number;
  transactionCount: number;
  lastActivityDate: string | null;
}

export interface SheetTab {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetInfo {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTab[];
}

export interface ColumnMapping {
  date: number; // 0-based column index, -1 if unused
  type: number;
  category: number;
  description: number;
  amount: number;
  revenueAmount: number; // Optional separate revenue column
  expenseAmount: number; // Optional separate expense column
  account: number;
  toAccount: number; // Destination account column for interbank transfers
  notes: number;
}

export interface RecentSheetRecord {
  spreadsheetId: string;
  title: string;
  lastTab?: string;
  lastOpenedAt: string;
}

export interface MonthlyMetric {
  monthKey: string; // YYYY-MM
  label: string; // e.g., "Jan 2026"
  shortLabel: string; // e.g., "Jan '26"
  revenue: number;
  expenses: number;
  transfers: number;
  net: number;
  cumulativeNet: number;
  savingsRate: number;
  transactionCount: number;
}

export interface CategoryMetric {
  category: string;
  type: 'revenue' | 'expense';
  total: number;
  share: number; // 0 to 100
  count: number;
  average: number;
  latestDate: string;
}

export interface KpiSummary {
  totalRevenue: number;
  totalExpenses: number;
  totalTransfers: number;
  netCashFlow: number;
  savingsRate: number;
  avgMonthlyRevenue: number;
  avgMonthlyExpenses: number;
  revenueMomDelta: number | null; // percentage change latest vs prior month
  expenseMomDelta: number | null;
  netMomDelta: number | null;
  monthCount: number;
  transactionCount: number;
  latestMonthLabel: string | null;
}

export interface ConfirmationDetailItem {
  label: string;
  value: string;
}

export interface PendingConfirmation {
  title: string;
  description: string;
  actionLabel: string;
  intent: 'primary' | 'danger';
  details: ConfirmationDetailItem[];
  onConfirm: () => Promise<void>;
}
