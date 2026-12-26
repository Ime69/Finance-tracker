import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Compass,
  ExternalLink,
  FolderKanban,
  ListOrdered,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  BankAccount,
  BankAccountDraft,
  ColumnMapping,
  CurrencyCode,
  NavSection,
  PendingConfirmation,
  RecentSheetRecord,
  SpreadsheetInfo,
  TimeframeKey,
  Transaction,
  TransactionDraft,
  TransactionType,
} from './types/finance';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
import {
  ACCOUNT_HEADERS,
  ACCOUNTS_TAB_NAME,
  STANDARD_HEADERS,
  SheetsApiError,
  addToAccountHeaderColumn,
  appendBankAccountRow,
  appendTransactionRow,
  clearLastConnectedSheet,
  createAccountsTab,
  createFinanceSpreadsheet,
  deleteBankAccountRow,
  deleteTransactionRow,
  detectColumnMapping,
  detectCurrencyFromRows,
  fetchBankAccounts,
  fetchSheetRows,
  fetchSpreadsheetMetadata,
  initializeHeaderRow,
  loadLastConnectedSheet,
  loadRecentSheets,
  loadSavedColumnMapping,
  parseSheetTransactions,
  removeRecentSheet,
  saveColumnMapping,
  saveRecentSheet,
  updateBankAccountRow,
  updateTransactionRow,
} from './services/sheets';
import {
  computeAccountSummaries,
  computeCategoryMetrics,
  computeKpiSummary,
  computeMonthlyMetrics,
  filterTransactionsByAccount,
  filterTransactionsByTimeframe,
  formatCurrency,
  formatDisplayDate,
} from './utils/analytics';
import {
  AdvisorRules,
  DEFAULT_ADVISOR_RULES,
  TransferPrefill,
  computeCashAdvisorReport,
  loadAdvisorRules,
  saveAdvisorRules,
} from './utils/cashAdvisor';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SheetConnector } from './components/SheetConnector';
import { OverviewView } from './components/OverviewView';
import { AccountsView } from './components/AccountsView';
import { CashAdvisorView } from './components/CashAdvisorView';
import { TransactionsView } from './components/TransactionsView';
import { CategoriesView } from './components/CategoriesView';
import { SheetSetupView } from './components/SheetSetupView';
import { TransactionModal } from './components/TransactionModal';
import { AccountModal } from './components/AccountModal';
import { ConfirmActionModal } from './components/ConfirmActionModal';

const STANDARD_COLUMN_MAPPING: ColumnMapping = {
  date: 0,
  type: 1,
  category: 2,
  description: 3,
  amount: 4,
  revenueAmount: -1,
  expenseAmount: -1,
  account: 5,
  toAccount: 6,
  notes: 7,
};

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'accounts', label: 'Bank Accounts', icon: Building2 },
  { id: 'advisor', label: 'Cash Advisor', icon: Compass },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'setup', label: 'Sheet Setup', icon: SlidersHorizontal },
];

export default function App() {
  // Auth state (gated strictly behind isCheckingAuth and needsAuth)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [needsSheetsReconnect, setNeedsSheetsReconnect] = useState(false);
  const [isReconnectingSheets, setIsReconnectingSheets] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Connected Google Sheet state
  const [spreadsheet, setSpreadsheet] = useState<SpreadsheetInfo | null>(null);
  const [activeTab, setActiveTab] = useState<string>('');
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>(STANDARD_COLUMN_MAPPING);
  const [recentSheets, setRecentSheets] = useState<RecentSheetRecord[]>(() =>
    loadRecentSheets()
  );

  // Multi-Bank Accounts state (synced with Accounts tab in Google Sheets)
  const [sheetAccounts, setSheetAccounts] = useState<BankAccount[]>([]);
  const [hasAccountsTab, setHasAccountsTab] = useState(false);
  const [accountsTabTitle, setAccountsTabTitle] = useState<string | null>(null);
  const [accountsTabId, setAccountsTabId] = useState<number | null>(null);
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>('all');

  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Navigation & View Preferences
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('12m');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cash Movement Advisor formula rules (local preference)
  const [advisorRules, setAdvisorRules] = useState<AdvisorRules>(() =>
    loadAdvisorRules()
  );

  // Modals (Transaction form, Bank Account form, Mandatory Confirmation dialog)
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txModalInitialType, setTxModalInitialType] =
    useState<TransactionType>('expense');
  const [txModalInitialFromAccount, setTxModalInitialFromAccount] = useState<
    string | undefined
  >(undefined);
  const [txModalInitialToAccount, setTxModalInitialToAccount] = useState<
    string | undefined
  >(undefined);
  const [txModalInitialAmount, setTxModalInitialAmount] = useState<
    number | undefined
  >(undefined);
  const [txModalInitialDescription, setTxModalInitialDescription] = useState<
    string | undefined
  >(undefined);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);

  const [pendingConfirmation, setPendingConfirmation] =
    useState<PendingConfirmation | null>(null);
  const [isConfirmExecuting, setIsConfirmExecuting] = useState(false);

  const handleApiError = useCallback((err: unknown, fallbackMessage: string) => {
    if (err instanceof SheetsApiError && err.status === 401) {
      clearAccessToken();
      setToken(null);
      setNeedsSheetsReconnect(true);
      setPendingConfirmation(null);
      setTxModalOpen(false);
      setAccountModalOpen(false);
      setSheetError(null);
      return;
    }
    const msg = err instanceof Error ? err.message : fallbackMessage;
    setSheetError(msg);
  }, []);

  const ensureSheetsToken = useCallback(async (): Promise<string | null> => {
    if (token) return token;
    setIsReconnectingSheets(true);
    setSheetError(null);
    try {
      const result = await googleSignIn();
      if (result.status === 'success') {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setNeedsSheetsReconnect(false);
        return result.accessToken;
      }
      if (result.status === 'cancelled') {
        setSheetError(
          'Google sign-in pop-up closed before completing. Try clicking again, or open the app in a full browser tab if pop-ups are restricted here.'
        );
        return null;
      }
      if (result.status === 'blocked') {
        setSheetError(
          'Your browser blocked the Google sign-in pop-up. Allow pop-ups for this site or open the app in a new tab and try again.'
        );
        return null;
      }
      setSheetError(result.message);
      return null;
    } finally {
      setIsReconnectingSheets(false);
    }
  }, [token]);

  const syncBankAccounts = useCallback(
    async (sheetInfo: SpreadsheetInfo, accessToken: string) => {
      const result = await fetchBankAccounts(sheetInfo, accessToken);
      setHasAccountsTab(result.hasAccountsTab);
      setAccountsTabTitle(result.accountsTabTitle);
      setAccountsTabId(result.accountsTabId);
      setSheetAccounts(result.accounts);
    },
    []
  );

  const loadTabData = useCallback(
    async (
      sheetInfo: SpreadsheetInfo,
      tabTitle: string,
      accessToken: string,
      options?: { preserveCurrency?: boolean }
    ) => {
      setIsSyncing(true);
      setSheetError(null);
      try {
        const [rows] = await Promise.all([
          fetchSheetRows(sheetInfo.spreadsheetId, tabTitle, accessToken),
          syncBankAccounts(sheetInfo, accessToken),
        ]);
        setRawRows(rows);
        setActiveTab(tabTitle);

        const savedMap = loadSavedColumnMapping(sheetInfo.spreadsheetId, tabTitle);
        if (savedMap) {
          // If the sheet now has a To Account header that wasn't mapped in an older saved mapping, auto-detect it
          if (savedMap.toAccount < 0 && rows.length > 0 && rows[0].length > 0) {
            const detected = detectColumnMapping(rows[0]);
            if (detected.toAccount >= 0) {
              const upgraded = { ...savedMap, toAccount: detected.toAccount };
              saveColumnMapping(sheetInfo.spreadsheetId, tabTitle, upgraded);
              setMapping(upgraded);
            } else {
              setMapping(savedMap);
            }
          } else {
            setMapping(savedMap);
          }
        } else if (rows.length > 0 && rows[0].length > 0) {
          setMapping(detectColumnMapping(rows[0]));
        } else {
          setMapping(STANDARD_COLUMN_MAPPING);
        }

        if (!options?.preserveCurrency && rows.length > 1) {
          setCurrency(detectCurrencyFromRows(rows));
        }

        const updatedRecent = saveRecentSheet({
          spreadsheetId: sheetInfo.spreadsheetId,
          title: sheetInfo.title,
          lastTab: tabTitle,
          lastOpenedAt: new Date().toISOString(),
        });
        setRecentSheets(updatedRecent);
        setLastSyncedAt(new Date());
      } catch (err) {
        handleApiError(err, 'Failed to read rows from the selected sheet tab.');
      } finally {
        setIsSyncing(false);
      }
    },
    [handleApiError, syncBankAccounts]
  );

  const connectSpreadsheetById = useCallback(
    async (
      spreadsheetId: string,
      accessTokenOverride?: string,
      preferredTab?: string
    ) => {
      const activeToken = accessTokenOverride ?? (await ensureSheetsToken());
      if (!activeToken) {
        return;
      }

      setIsSyncing(true);
      setSheetError(null);
      setStatusBanner(null);

      try {
        const meta = await fetchSpreadsheetMetadata(spreadsheetId, activeToken);
        setSpreadsheet(meta);
        setSelectedAccountFilter('all');

        const matchingTab = preferredTab
          ? meta.sheets.find((s) => s.title === preferredTab)?.title
          : undefined;
        // Prefer a non-Accounts tab as the primary transactions tab
        const defaultTxTab =
          meta.sheets.find(
            (s) => s.title.trim().toLowerCase() !== ACCOUNTS_TAB_NAME.toLowerCase()
          )?.title ?? meta.sheets[0]?.title ?? '';
        const chosenTab = matchingTab ?? defaultTxTab;

        if (chosenTab) {
          await loadTabData(meta, chosenTab, activeToken);
        } else {
          setRawRows([]);
          setActiveTab('');
          await syncBankAccounts(meta, activeToken);
        }
      } catch (err) {
        handleApiError(err, 'Could not connect to that Google Sheet.');
      } finally {
        setIsSyncing(false);
      }
    },
    [ensureSheetsToken, loadTabData, syncBankAccounts, handleApiError]
  );

  // Initialize Firebase Auth listener (keeps user persistently signed in across reloads)
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setNeedsSheetsReconnect(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setNeedsSheetsReconnect(false);
        setIsCheckingAuth(false);
      },
      (signedInUser) => {
        setUser(signedInUser);
        setToken(null);
        setNeedsAuth(false);
        setNeedsSheetsReconnect(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  // Auto-reconnect last used spreadsheet once authenticated with an active Sheets token
  useEffect(() => {
    if (needsAuth || !token || spreadsheet) return;
    const last = loadLastConnectedSheet();
    if (last?.spreadsheetId) {
      void connectSpreadsheetById(last.spreadsheetId, token, last.lastTab);
    }
  }, [needsAuth, token, spreadsheet, connectSpreadsheetById]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result.status === 'success') {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setNeedsSheetsReconnect(false);
        const last = loadLastConnectedSheet();
        if (last?.spreadsheetId) {
          void connectSpreadsheetById(
            last.spreadsheetId,
            result.accessToken,
            last.lastTab
          );
        }
      } else if (result.status === 'cancelled') {
        setAuthNotice(
          'Sign-in pop-up was closed before finishing. Click Sign in with Google whenever you are ready.'
        );
      } else if (result.status === 'blocked') {
        setAuthNotice(
          'Your browser blocked the sign-in pop-up. Please allow pop-ups for this site and try again.'
        );
      } else {
        setAuthNotice(result.message);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleReconnectSheets = async () => {
    const freshToken = await ensureSheetsToken();
    if (!freshToken) return;
    if (spreadsheet && activeTab) {
      await loadTabData(spreadsheet, activeTab, freshToken, {
        preserveCurrency: true,
      });
      setStatusBanner('Google Sheets sync reconnected.');
    } else {
      const last = loadLastConnectedSheet();
      if (last?.spreadsheetId) {
        await connectSpreadsheetById(
          last.spreadsheetId,
          freshToken,
          last.lastTab
        );
      }
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setSpreadsheet(null);
    setRawRows([]);
    setSheetAccounts([]);
    setHasAccountsTab(false);
    setAccountsTabTitle(null);
    setAccountsTabId(null);
    setSelectedAccountFilter('all');
    setActiveTab('');
    setNeedsAuth(true);
    setNeedsSheetsReconnect(false);
    setStatusBanner(null);
    setSheetError(null);
  };

  const handleRefreshSheet = async () => {
    if (!spreadsheet || !activeTab) return;
    const activeToken = await ensureSheetsToken();
    if (!activeToken) return;
    setStatusBanner(null);
    const freshMeta = await fetchSpreadsheetMetadata(
      spreadsheet.spreadsheetId,
      activeToken
    );
    setSpreadsheet(freshMeta);
    await loadTabData(freshMeta, activeTab, activeToken, {
      preserveCurrency: true,
    });
  };

  const handleSelectTab = async (tabTitle: string) => {
    if (!spreadsheet) return;
    const activeToken = await ensureSheetsToken();
    if (!activeToken) return;
    setStatusBanner(null);
    await loadTabData(spreadsheet, tabTitle, activeToken, {
      preserveCurrency: true,
    });
  };

  const handleUpdateMapping = (next: ColumnMapping) => {
    setMapping(next);
    if (spreadsheet && activeTab) {
      saveColumnMapping(spreadsheet.spreadsheetId, activeTab, next);
    }
  };

  const handleResetAutoMapping = () => {
    if (rawRows.length > 0 && rawRows[0].length > 0) {
      const detected = detectColumnMapping(rawRows[0]);
      handleUpdateMapping(detected);
    } else {
      handleUpdateMapping(STANDARD_COLUMN_MAPPING);
    }
  };

  const handleDisconnectSheet = () => {
    clearLastConnectedSheet();
    setSpreadsheet(null);
    setActiveTab('');
    setRawRows([]);
    setSheetAccounts([]);
    setHasAccountsTab(false);
    setAccountsTabTitle(null);
    setAccountsTabId(null);
    setSelectedAccountFilter('all');
    setSheetError(null);
    setStatusBanner(null);
    setActiveNav('overview');
  };

  const handleRemoveRecent = (spreadsheetId: string) => {
    setRecentSheets(removeRecentSheet(spreadsheetId));
  };

  // Derived Transactions, Multi-Bank Balances & Financial Analytics
  const allTransactions = useMemo(
    () => parseSheetTransactions(rawRows, mapping),
    [rawRows, mapping]
  );

  const accountSummaries = useMemo(
    () => computeAccountSummaries(sheetAccounts, allTransactions),
    [sheetAccounts, allTransactions]
  );

  const availableAccounts = useMemo(
    () => accountSummaries.map((a) => a.account.name),
    [accountSummaries]
  );

  const accountFilteredTransactions = useMemo(
    () => filterTransactionsByAccount(allTransactions, selectedAccountFilter),
    [allTransactions, selectedAccountFilter]
  );

  const timeframeTransactions = useMemo(
    () => filterTransactionsByTimeframe(accountFilteredTransactions, timeframe),
    [accountFilteredTransactions, timeframe]
  );

  const monthlyMetrics = useMemo(
    () => computeMonthlyMetrics(timeframeTransactions),
    [timeframeTransactions]
  );

  const kpiSummary = useMemo(
    () => computeKpiSummary(timeframeTransactions, monthlyMetrics),
    [timeframeTransactions, monthlyMetrics]
  );

  const expenseCategories = useMemo(
    () => computeCategoryMetrics(timeframeTransactions, 'expense'),
    [timeframeTransactions]
  );

  const revenueCategories = useMemo(
    () => computeCategoryMetrics(timeframeTransactions, 'revenue'),
    [timeframeTransactions]
  );

  const existingCategories = useMemo(() => {
    const rev = new Set<string>();
    const exp = new Set<string>();
    for (const tx of allTransactions) {
      if (tx.type === 'revenue') rev.add(tx.category);
      else if (tx.type === 'expense') exp.add(tx.category);
    }
    return {
      revenue: Array.from(rev).sort(),
      expense: Array.from(exp).sort(),
    };
  }, [allTransactions]);

  const allMonthlyMetrics = useMemo(
    () => computeMonthlyMetrics(allTransactions),
    [allTransactions]
  );

  const cashAdvisorReport = useMemo(
    () =>
      computeCashAdvisorReport(
        accountSummaries,
        allTransactions,
        allMonthlyMetrics,
        advisorRules
      ),
    [accountSummaries, allTransactions, allMonthlyMetrics, advisorRules]
  );

  const advisorPriorityCount = useMemo(
    () =>
      cashAdvisorReport.recommendations.filter(
        (r) => r.severity === 'action' || r.severity === 'opportunity'
      ).length,
    [cashAdvisorReport.recommendations]
  );

  const handleUpdateAdvisorRules = (next: AdvisorRules) => {
    setAdvisorRules(next);
    saveAdvisorRules(next);
  };

  const handleResetAdvisorRules = () => {
    setAdvisorRules(DEFAULT_ADVISOR_RULES);
    saveAdvisorRules(DEFAULT_ADVISOR_RULES);
  };

  const openNewTransactionModal = (
    type: TransactionType = 'expense',
    fromAccount?: string
  ) => {
    setEditingTx(null);
    setTxModalInitialType(type);
    setTxModalInitialFromAccount(
      fromAccount ??
        (selectedAccountFilter !== 'all' ? selectedAccountFilter : undefined)
    );
    setTxModalInitialToAccount(undefined);
    setTxModalInitialAmount(undefined);
    setTxModalInitialDescription(undefined);
    setTxModalOpen(true);
  };

  const openPrefilledTransfer = (prefill: TransferPrefill) => {
    setEditingTx(null);
    setTxModalInitialType('transfer');
    setTxModalInitialFromAccount(prefill.fromAccount);
    setTxModalInitialToAccount(prefill.toAccount);
    setTxModalInitialAmount(prefill.amount);
    setTxModalInitialDescription(prefill.description);
    setTxModalOpen(true);
  };

  // Confirmation-Gated Mutating Google Sheets Operations
  const requestCreateSpreadsheet = (title: string) => {
    const cleanTitle = title.trim() || 'Personal Finance Ledger';
    setPendingConfirmation({
      title: 'Create New Google Sheet?',
      description:
        'A new spreadsheet will be created in your Google account with a Transactions tab and an Accounts tab for multi-bank tracking and interbank transfers.',
      actionLabel: 'Confirm & Create Sheet',
      intent: 'primary',
      details: [
        { label: 'Spreadsheet Title', value: cleanTitle },
        { label: 'Tabs Created', value: 'Transactions, Accounts' },
        { label: 'Transaction Columns', value: STANDARD_HEADERS.join(', ') },
        { label: 'Account Columns', value: ACCOUNT_HEADERS.join(', ') },
      ],
      onConfirm: async () => {
        const activeToken = await ensureSheetsToken();
        if (!activeToken) return;
        const created = await createFinanceSpreadsheet(cleanTitle, activeToken);
        setSpreadsheet(created);
        setActiveNav('overview');
        await loadTabData(
          created,
          created.sheets[0]?.title ?? 'Transactions',
          activeToken,
          { preserveCurrency: true }
        );
        setStatusBanner(
          `Created "${created.title}" with Transactions and Accounts tabs in Google Sheets.`
        );
      },
    });
  };

  const requestCreateAccountsTab = () => {
    if (!spreadsheet) return;
    setPendingConfirmation({
      title: 'Create Accounts Tab in Google Sheets?',
      description: `This will add a new "${ACCOUNTS_TAB_NAME}" tab to "${spreadsheet.title}" so you can track multiple bank accounts and opening balances.`,
      actionLabel: 'Confirm & Create Accounts Tab',
      intent: 'primary',
      details: [
        { label: 'Spreadsheet', value: spreadsheet.title },
        { label: 'New Tab Name', value: ACCOUNTS_TAB_NAME },
        { label: 'Columns (A1:E1)', value: ACCOUNT_HEADERS.join(', ') },
      ],
      onConfirm: async () => {
        const activeToken = await ensureSheetsToken();
        if (!activeToken) return;
        await createAccountsTab(spreadsheet.spreadsheetId, activeToken);
        const freshMeta = await fetchSpreadsheetMetadata(
          spreadsheet.spreadsheetId,
          activeToken
        );
        setSpreadsheet(freshMeta);
        await syncBankAccounts(freshMeta, activeToken);
        setStatusBanner(`Created the "${ACCOUNTS_TAB_NAME}" tab in "${spreadsheet.title}".`);
      },
    });
  };

  const handleReviewAccountDraft = (
    draft: BankAccountDraft,
    editingTrackedAccount?: BankAccount
  ) => {
    if (!spreadsheet) return;
    setAccountModalOpen(false);

    if (editingTrackedAccount && editingTrackedAccount.isTrackedInSheet) {
      const targetTab = accountsTabTitle ?? ACCOUNTS_TAB_NAME;
      setPendingConfirmation({
        title: `Update "${editingTrackedAccount.name}" in Google Sheets?`,
        description: `This will update row ${editingTrackedAccount.rowNumber} in "${targetTab}" inside "${spreadsheet.title}".`,
        actionLabel: 'Confirm & Update Account',
        intent: 'primary',
        details: [
          { label: 'Spreadsheet / Tab', value: `${spreadsheet.title} / ${targetTab}` },
          { label: 'Target Row', value: `Row ${editingTrackedAccount.rowNumber}` },
          { label: 'Account Name', value: draft.name },
          { label: 'Institution', value: draft.institution || '—' },
          { label: 'Account Type', value: draft.accountType },
          {
            label: 'Opening Balance',
            value: formatCurrency(draft.openingBalance, currency),
          },
        ],
        onConfirm: async () => {
          const activeToken = await ensureSheetsToken();
          if (!activeToken) return;
          await updateBankAccountRow(
            spreadsheet.spreadsheetId,
            targetTab,
            editingTrackedAccount.rowNumber,
            draft,
            activeToken
          );
          await syncBankAccounts(spreadsheet, activeToken);
          setEditingAccount(null);
          setStatusBanner(`Updated bank account "${draft.name}" in Google Sheets.`);
        },
      });
    } else {
      const needsTabCreation = !hasAccountsTab;
      const targetTab = accountsTabTitle ?? ACCOUNTS_TAB_NAME;
      setPendingConfirmation({
        title: `Save "${draft.name}" to Google Sheets?`,
        description: needsTabCreation
          ? `This will create the "${ACCOUNTS_TAB_NAME}" tab in "${spreadsheet.title}" and add "${draft.name}".`
          : `This will append "${draft.name}" to the "${targetTab}" tab in "${spreadsheet.title}".`,
        actionLabel: 'Confirm & Save Account',
        intent: 'primary',
        details: [
          { label: 'Spreadsheet / Tab', value: `${spreadsheet.title} / ${targetTab}` },
          { label: 'Account Name', value: draft.name },
          { label: 'Institution', value: draft.institution || '—' },
          { label: 'Account Type', value: draft.accountType },
          {
            label: 'Opening Balance',
            value: formatCurrency(draft.openingBalance, currency),
          },
        ],
        onConfirm: async () => {
          const activeToken = await ensureSheetsToken();
          if (!activeToken) return;
          let latestMeta = spreadsheet;
          let tabToWrite = targetTab;

          if (needsTabCreation) {
            const createdTab = await createAccountsTab(
              spreadsheet.spreadsheetId,
              activeToken
            );
            tabToWrite = createdTab.title;
            latestMeta = await fetchSpreadsheetMetadata(
              spreadsheet.spreadsheetId,
              activeToken
            );
            setSpreadsheet(latestMeta);
          }

          await appendBankAccountRow(
            latestMeta.spreadsheetId,
            tabToWrite,
            draft,
            activeToken
          );
          await syncBankAccounts(latestMeta, activeToken);
          setEditingAccount(null);
          setStatusBanner(`Saved bank account "${draft.name}" to Google Sheets.`);
        },
      });
    }
  };

  const requestDeleteAccount = (account: BankAccount) => {
    if (!spreadsheet || !account.isTrackedInSheet || accountsTabId === null) return;
    const targetTab = accountsTabTitle ?? ACCOUNTS_TAB_NAME;

    setPendingConfirmation({
      title: `Remove "${account.name}" from Accounts Tab?`,
      description: `This permanently deletes row ${account.rowNumber} from "${targetTab}" in "${spreadsheet.title}". Existing transaction rows in your ledger will not be deleted.`,
      actionLabel: 'Confirm & Remove Account',
      intent: 'danger',
      details: [
        { label: 'Spreadsheet / Tab', value: `${spreadsheet.title} / ${targetTab}` },
        { label: 'Row to Delete', value: `Row ${account.rowNumber}` },
        { label: 'Account Name', value: account.name },
        {
          label: 'Opening Balance',
          value: formatCurrency(account.openingBalance, currency),
        },
      ],
      onConfirm: async () => {
        const activeToken = await ensureSheetsToken();
        if (!activeToken) return;
        await deleteBankAccountRow(
          spreadsheet.spreadsheetId,
          accountsTabId,
          account.rowNumber,
          activeToken
        );
        await syncBankAccounts(spreadsheet, activeToken);
        setStatusBanner(`Removed "${account.name}" from the Accounts tab.`);
      },
    });
  };

  const requestInitHeaders = () => {
    if (!spreadsheet || !activeTab) return;
    setPendingConfirmation({
      title: 'Write Standard Header Row?',
      description: `This will write the ${STANDARD_HEADERS.length} standard finance column headers (including To Account for interbank transfers) into Row 1 of "${activeTab}".`,
      actionLabel: 'Confirm & Write Headers',
      intent: 'primary',
      details: [
        { label: 'Spreadsheet', value: spreadsheet.title },
        { label: 'Target Range', value: `${activeTab}!A1:H1` },
        { label: 'Headers', value: STANDARD_HEADERS.join(' · ') },
      ],
      onConfirm: async () => {
        const activeToken = await ensureSheetsToken();
        if (!activeToken) return;
        await initializeHeaderRow(spreadsheet.spreadsheetId, activeTab, activeToken);
        await loadTabData(spreadsheet, activeTab, activeToken, {
          preserveCurrency: true,
        });
        setStatusBanner(`Added standard headers to "${activeTab}".`);
      },
    });
  };

  const handleReviewTransactionDraft = (
    draft: TransactionDraft,
    editingTransaction?: Transaction
  ) => {
    if (!spreadsheet || !activeTab) return;

    const isBlankSheet = rawRows.length === 0;
    let effectiveMapping = isBlankSheet ? STANDARD_COLUMN_MAPPING : mapping;
    const needsToAccountColumn =
      draft.type === 'transfer' && !isBlankSheet && effectiveMapping.toAccount < 0;
    const nextToAccountColIndex = Math.max(
      rawRows[0]?.length ?? STANDARD_HEADERS.length - 1,
      effectiveMapping.date + 1,
      effectiveMapping.type + 1,
      effectiveMapping.category + 1,
      effectiveMapping.description + 1,
      effectiveMapping.amount + 1,
      effectiveMapping.account + 1,
      effectiveMapping.notes + 1
    );

    if (needsToAccountColumn) {
      effectiveMapping = {
        ...effectiveMapping,
        toAccount: nextToAccountColIndex,
      };
    }

    const headerColumnCount = isBlankSheet
      ? STANDARD_HEADERS.length
      : Math.max(
          rawRows[0]?.length || STANDARD_HEADERS.length,
          needsToAccountColumn ? nextToAccountColIndex + 1 : 0
        );

    setTxModalOpen(false);

    if (editingTransaction) {
      const details = [
        { label: 'Spreadsheet / Tab', value: `${spreadsheet.title} / ${activeTab}` },
        { label: 'Target Row', value: `Row ${editingTransaction.rowNumber}` },
        { label: 'Date', value: formatDisplayDate(draft.date) },
        {
          label: 'Type & Amount',
          value:
            draft.type === 'transfer'
              ? `Transfer ${formatCurrency(draft.amount, currency)}`
              : `${draft.type === 'revenue' ? 'Revenue +' : 'Expense -'}${formatCurrency(
                  draft.amount,
                  currency
                )}`,
        },
        ...(draft.type === 'transfer'
          ? [{ label: 'Route', value: `${draft.account} → ${draft.toAccount}` }]
          : [
              { label: 'Category', value: draft.category },
              { label: 'Bank Account', value: draft.account },
            ]),
        { label: 'Description', value: draft.description },
      ];

      setPendingConfirmation({
        title: `Update Row ${editingTransaction.rowNumber} in Google Sheets?`,
        description: needsToAccountColumn
          ? `This will add a "To Account" column header and update row ${editingTransaction.rowNumber} in "${activeTab}".`
          : `This will overwrite row ${editingTransaction.rowNumber} in "${activeTab}" inside "${spreadsheet.title}".`,
        actionLabel: 'Confirm & Update Row',
        intent: 'primary',
        details,
        onConfirm: async () => {
          const activeToken = await ensureSheetsToken();
          if (!activeToken) return;
          if (needsToAccountColumn) {
            await addToAccountHeaderColumn(
              spreadsheet.spreadsheetId,
              activeTab,
              nextToAccountColIndex,
              activeToken
            );
            handleUpdateMapping(effectiveMapping);
          }
          const existingRaw = rawRows[editingTransaction.rowNumber - 1] ?? [];
          await updateTransactionRow(
            spreadsheet.spreadsheetId,
            activeTab,
            editingTransaction.rowNumber,
            effectiveMapping,
            draft,
            existingRaw,
            activeToken
          );
          await loadTabData(spreadsheet, activeTab, activeToken, {
            preserveCurrency: true,
          });
          setEditingTx(null);
          setStatusBanner(
            `Updated Row ${editingTransaction.rowNumber} ("${draft.description}") in Google Sheets.`
          );
        },
      });
    } else {
      const hasTransferFee =
        draft.type === 'transfer' &&
        typeof draft.transferFee === 'number' &&
        draft.transferFee > 0;

      const details = [
        { label: 'Spreadsheet / Tab', value: `${spreadsheet.title} / ${activeTab}` },
        { label: 'Date', value: formatDisplayDate(draft.date) },
        {
          label: 'Type & Amount',
          value:
            draft.type === 'transfer'
              ? `Transfer ${formatCurrency(draft.amount, currency)}`
              : `${draft.type === 'revenue' ? 'Revenue +' : 'Expense -'}${formatCurrency(
                  draft.amount,
                  currency
                )}`,
        },
        ...(draft.type === 'transfer'
          ? [
              { label: 'From → To Bank', value: `${draft.account} → ${draft.toAccount}` },
              ...(hasTransferFee && draft.transferFee
                ? [
                    {
                      label: 'Paired Fee Expense',
                      value: `-${formatCurrency(draft.transferFee, currency)} (Bank Fees on ${
                        draft.account
                      })`,
                    },
                  ]
                : []),
            ]
          : [
              { label: 'Category', value: draft.category },
              { label: 'Bank Account', value: draft.account },
            ]),
        { label: 'Description', value: draft.description },
      ];

      let descriptionText = `This will append a new row to "${activeTab}" inside "${spreadsheet.title}".`;
      if (isBlankSheet) {
        descriptionText = `This will initialize Row 1 headers and append your entry to "${activeTab}" inside "${spreadsheet.title}".`;
      } else if (needsToAccountColumn && hasTransferFee) {
        descriptionText = `This will add a "To Account" column header and append 2 rows (the interbank transfer plus the Bank Fees expense) to "${activeTab}".`;
      } else if (needsToAccountColumn) {
        descriptionText = `This will add a "To Account" column header to Row 1 and append your interbank transfer to "${activeTab}".`;
      } else if (hasTransferFee) {
        descriptionText = `This will append 2 rows to "${activeTab}": your interbank transfer and the paired Bank Fees expense on ${draft.account}.`;
      }

      setPendingConfirmation({
        title:
          draft.type === 'transfer'
            ? 'Log Interbank Transfer to Google Sheets?'
            : 'Append New Transaction to Google Sheets?',
        description: descriptionText,
        actionLabel:
          draft.type === 'transfer'
            ? 'Confirm & Log Transfer'
            : 'Confirm & Log Transaction',
        intent: 'primary',
        details,
        onConfirm: async () => {
          const activeToken = await ensureSheetsToken();
          if (!activeToken) return;
          if (isBlankSheet) {
            await initializeHeaderRow(spreadsheet.spreadsheetId, activeTab, activeToken);
          } else if (needsToAccountColumn) {
            await addToAccountHeaderColumn(
              spreadsheet.spreadsheetId,
              activeTab,
              nextToAccountColIndex,
              activeToken
            );
            handleUpdateMapping(effectiveMapping);
          }

          await appendTransactionRow(
            spreadsheet.spreadsheetId,
            activeTab,
            effectiveMapping,
            draft,
            headerColumnCount,
            activeToken
          );

          if (hasTransferFee && draft.transferFee) {
            const feeDraft: TransactionDraft = {
              date: draft.date,
              type: 'expense',
              category: 'Bank Fees',
              description: `Transfer fee (${draft.account} → ${draft.toAccount})`,
              amount: draft.transferFee,
              account: draft.account,
              toAccount: '',
              notes: draft.notes
                ? `Interbank transfer fee · ${draft.notes}`
                : 'Interbank transfer fee',
            };
            await appendTransactionRow(
              spreadsheet.spreadsheetId,
              activeTab,
              effectiveMapping,
              feeDraft,
              headerColumnCount,
              activeToken
            );
          }

          await loadTabData(spreadsheet, activeTab, activeToken, {
            preserveCurrency: true,
          });
          setStatusBanner(
            draft.type === 'transfer'
              ? hasTransferFee
                ? `Logged transfer (${draft.account} → ${draft.toAccount}) and bank fee to "${activeTab}".`
                : `Logged interbank transfer (${draft.account} → ${draft.toAccount}) to "${activeTab}".`
              : `Logged "${draft.description}" directly to "${activeTab}".`
          );
        },
      });
    }
  };

  const requestDeleteTransaction = (tx: Transaction) => {
    if (!spreadsheet || !activeTab) return;
    const tabMeta = spreadsheet.sheets.find((s) => s.title === activeTab);
    if (!tabMeta) return;

    setPendingConfirmation({
      title: `Delete Row ${tx.rowNumber} from Google Sheets?`,
      description: `This permanently deletes row ${tx.rowNumber} from "${activeTab}" in "${spreadsheet.title}". This action cannot be undone from Ledgerline.`,
      actionLabel: 'Confirm & Delete Row',
      intent: 'danger',
      details: [
        { label: 'Spreadsheet / Tab', value: `${spreadsheet.title} / ${activeTab}` },
        { label: 'Row to Delete', value: `Row ${tx.rowNumber}` },
        { label: 'Date', value: formatDisplayDate(tx.date) },
        { label: 'Description', value: tx.description },
        {
          label: 'Amount',
          value:
            tx.type === 'transfer'
              ? `Transfer ${formatCurrency(tx.amount, currency)} (${tx.account} → ${
                  tx.toAccount
                })`
              : `${tx.type === 'revenue' ? '+' : '-'}${formatCurrency(
                  tx.amount,
                  currency
                )}`,
        },
      ],
      onConfirm: async () => {
        const activeToken = await ensureSheetsToken();
        if (!activeToken) return;
        await deleteTransactionRow(
          spreadsheet.spreadsheetId,
          tabMeta.sheetId,
          tx.rowNumber,
          activeToken
        );
        await loadTabData(spreadsheet, activeTab, activeToken, {
          preserveCurrency: true,
        });
        setStatusBanner(
          `Deleted Row ${tx.rowNumber} ("${tx.description}") from Google Sheets.`
        );
      },
    });
  };

  const executePendingConfirmation = async () => {
    if (!pendingConfirmation) return;
    setIsConfirmExecuting(true);
    setSheetError(null);
    try {
      await pendingConfirmation.onConfirm();
      setPendingConfirmation(null);
    } catch (err) {
      setPendingConfirmation(null);
      handleApiError(err, 'Google Sheets update failed.');
    } finally {
      setIsConfirmExecuting(false);
    }
  };

  // Auth loading gate
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-slate-300 border-t-teal-700 rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Checking Google Workspace session...</p>
        </div>
      </div>
    );
  }

  // Signed-out landing gate
  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Overview';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Wordmark */}
      <div className="h-16 px-6 border-b border-slate-200 flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
          Ledgerline
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav className="p-3 space-y-1 flex-1" aria-label="Workspace sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          const isDisabled = !spreadsheet && item.id !== 'overview';
          return (
            <button
              key={item.id}
              type="button"
              disabled={isDisabled}
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isActive
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {item.id === 'accounts' && accountSummaries.length > 0 && (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {accountSummaries.length}
                </span>
              )}
              {item.id === 'advisor' &&
                spreadsheet &&
                advisorPriorityCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-teal-700">
                    {advisorPriorityCount}
                  </span>
                )}
            </button>
          );
        })}

        {/* Active Sheet Info Box */}
        {spreadsheet && (
          <div className="mt-6 pt-5 border-t border-slate-200 px-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Connected Sheet
              </span>
              <a
                href={spreadsheet.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open spreadsheet in Google Sheets"
                className="text-slate-400 hover:text-teal-700 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900 truncate">
                {spreadsheet.title}
              </p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                Ledger Tab: {activeTab || 'None'}
              </p>
            </div>
            {spreadsheet.sheets.length > 1 && (
              <select
                value={activeTab}
                onChange={(e) => handleSelectTab(e.target.value)}
                aria-label="Switch ledger worksheet tab"
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-teal-700 cursor-pointer"
              >
                {spreadsheet.sheets.map((tab) => (
                  <option key={tab.sheetId} value={tab.title}>
                    {tab.title}
                  </option>
                ))}
              </select>
            )}
            {lastSyncedAt && (
              <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                Synced{' '}
                {lastSyncedAt.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
          </div>
        )}
      </nav>

      {/* Signed-in Google Account Footer */}
      <div className="p-4 border-t border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-900 truncate">
              {user?.displayName || 'Google Account'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email || ''}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Workspace Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0"
            >
              <span className="font-semibold text-slate-900 lg:hidden whitespace-nowrap shrink-0">
                Ledgerline
              </span>
              {spreadsheet ? (
                <>
                  <span className="hidden lg:inline text-slate-500 truncate max-w-[240px]">
                    {spreadsheet.title}
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden lg:inline text-slate-300"
                  >
                    /
                  </span>
                  <span className="font-semibold text-slate-900 whitespace-nowrap truncate">
                    {currentNavLabel}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-slate-900 whitespace-nowrap">
                  Connect Google Sheet
                </span>
              )}
            </nav>
          </div>

          {spreadsheet && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRefreshSheet}
                disabled={isSyncing}
                title="Sync Google Sheet"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Sync</span>
              </button>

              <button
                type="button"
                onClick={() => openNewTransactionModal('transfer')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-teal-700" />
                Transfer
              </button>

              <button
                type="button"
                onClick={() => openNewTransactionModal('expense')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Entry
              </button>
            </div>
          )}
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {statusBanner && (
            <div className="mb-5 px-4 py-3 rounded-lg border border-teal-200 bg-teal-50 text-xs text-teal-900 flex items-center justify-between gap-4">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                aria-label="Dismiss message"
                className="text-teal-700 hover:text-teal-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {sheetError && spreadsheet && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-900 flex flex-wrap items-center justify-between gap-3"
            >
              <span>{sheetError}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshSheet}
                  className="px-2.5 py-1 font-medium text-red-800 bg-white border border-red-200 hover:bg-red-100 rounded-md cursor-pointer"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setSheetError(null)}
                  aria-label="Dismiss error"
                  className="text-red-700 hover:text-red-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {needsSheetsReconnect && spreadsheet && (
            <div
              role="status"
              className="mb-5 px-4 py-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-3"
            >
              <span>
                Signed in as <strong>{user?.email || user?.displayName}</strong>. Refresh
                Google Sheets access to sync updates or log new transactions.
              </span>
              <button
                type="button"
                disabled={isReconnectingSheets}
                onClick={() => void handleReconnectSheets()}
                className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {isReconnectingSheets ? 'Reconnecting...' : 'Reconnect Google Sheets'}
              </button>
            </div>
          )}

          {!spreadsheet && needsSheetsReconnect ? (
            (() => {
              const lastSheet = loadLastConnectedSheet();
              return (
                <div className="max-w-xl mx-auto py-10">
                  <div className="bg-white border border-slate-200 rounded-xl p-8">
                    <p className="text-xs font-medium text-teal-700 mb-2">
                      Signed In · {user?.email || user?.displayName}
                    </p>
                    <h1 className="text-xl font-semibold text-slate-900 mb-2">
                      Resume Google Sheets Sync
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed mb-6">
                      You are still signed in to Ledgerline. Click below to restore live
                      Google Sheets access
                      {lastSheet?.title ? ` for "${lastSheet.title}"` : ''}.
                    </p>

                    {sheetError && (
                      <div
                        role="alert"
                        className="mb-5 px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 space-y-1.5"
                      >
                        <p>{sheetError}</p>
                        {typeof window !== 'undefined' && window.self !== window.top && (
                          <p>
                            <a
                              href={window.location.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium underline hover:text-red-950"
                            >
                              Open Ledgerline in a new tab
                            </a>{' '}
                            if your browser restricts sign-in pop-ups inside this preview.
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={isReconnectingSheets}
                        onClick={() => void handleReconnectSheets()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            isReconnectingSheets ? 'animate-spin' : ''
                          }`}
                        />
                        {isReconnectingSheets
                          ? 'Restoring Google Sheets Access...'
                          : lastSheet?.title
                            ? `Resume "${lastSheet.title}"`
                            : 'Resume Google Sheets Access'}
                      </button>

                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="px-4 py-2.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Switch Account
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : !spreadsheet ? (
            <SheetConnector
              recentSheets={recentSheets}
              isConnecting={isSyncing}
              error={sheetError}
              onConnectSpreadsheet={(id, tab) =>
                void connectSpreadsheetById(id, undefined, tab)
              }
              onRequestCreateSpreadsheet={requestCreateSpreadsheet}
              onRemoveRecent={handleRemoveRecent}
            />
          ) : (
            <>
              {activeNav === 'overview' && (
                <OverviewView
                  isLoading={isSyncing && rawRows.length === 0}
                  rawRowCount={rawRows.length}
                  transactions={timeframeTransactions}
                  kpi={kpiSummary}
                  monthlyMetrics={monthlyMetrics}
                  expenseCategories={expenseCategories}
                  accountSummaries={accountSummaries}
                  selectedAccount={selectedAccountFilter}
                  timeframe={timeframe}
                  currency={currency}
                  onSelectedAccountChange={setSelectedAccountFilter}
                  onTimeframeChange={setTimeframe}
                  onCurrencyChange={setCurrency}
                  onOpenLogModal={() => openNewTransactionModal('expense')}
                  onRequestInitHeaders={requestInitHeaders}
                  onNavigateToAccounts={() => setActiveNav('accounts')}
                  onNavigateToTransactions={() => setActiveNav('transactions')}
                  onNavigateToCategories={() => setActiveNav('categories')}
                  onNavigateToSetup={() => setActiveNav('setup')}
                />
              )}

              {activeNav === 'accounts' && (
                <AccountsView
                  isLoading={isSyncing && rawRows.length === 0 && sheetAccounts.length === 0}
                  hasAccountsTab={hasAccountsTab}
                  accountSummaries={accountSummaries}
                  allTransactions={allTransactions}
                  currency={currency}
                  onRequestCreateAccountsTab={requestCreateAccountsTab}
                  onOpenAddAccountModal={() => {
                    setEditingAccount(null);
                    setAccountModalOpen(true);
                  }}
                  onOpenEditAccountModal={(account) => {
                    setEditingAccount(account);
                    setAccountModalOpen(true);
                  }}
                  onRequestDeleteAccount={requestDeleteAccount}
                  onOpenTransferModal={(fromAccount) =>
                    openNewTransactionModal('transfer', fromAccount)
                  }
                  onViewAccountLedger={(accountName) => {
                    setSelectedAccountFilter(accountName);
                    setActiveNav('transactions');
                  }}
                />
              )}

              {activeNav === 'advisor' && (
                <CashAdvisorView
                  isLoading={isSyncing && rawRows.length === 0 && sheetAccounts.length === 0}
                  report={cashAdvisorReport}
                  rules={advisorRules}
                  currency={currency}
                  hasTransactions={allTransactions.length > 0}
                  onUpdateRules={handleUpdateAdvisorRules}
                  onResetRules={handleResetAdvisorRules}
                  onPrepareTransfer={openPrefilledTransfer}
                  onNavigateToAccounts={() => setActiveNav('accounts')}
                  onNavigateToTransactions={() => setActiveNav('transactions')}
                  onOpenLogModal={() => openNewTransactionModal('expense')}
                />
              )}

              {activeNav === 'transactions' && (
                <TransactionsView
                  isLoading={isSyncing && rawRows.length === 0}
                  transactions={allTransactions}
                  availableAccounts={availableAccounts}
                  selectedAccountFilter={selectedAccountFilter}
                  currency={currency}
                  sheetTitle={spreadsheet.title}
                  onSelectedAccountFilterChange={setSelectedAccountFilter}
                  onOpenLogModal={() => openNewTransactionModal('expense')}
                  onEditTransaction={(tx) => {
                    setEditingTx(tx);
                    setTxModalInitialType(tx.type);
                    setTxModalOpen(true);
                  }}
                  onRequestDeleteTransaction={requestDeleteTransaction}
                />
              )}

              {activeNav === 'categories' && (
                <CategoriesView
                  expenseCategories={expenseCategories}
                  revenueCategories={revenueCategories}
                  currency={currency}
                />
              )}

              {activeNav === 'setup' && (
                <SheetSetupView
                  spreadsheet={spreadsheet}
                  activeTab={activeTab}
                  rawRows={rawRows}
                  mapping={mapping}
                  recentSheets={recentSheets}
                  isSyncing={isSyncing}
                  error={sheetError}
                  onSelectTab={(tab) => void handleSelectTab(tab)}
                  onUpdateMapping={handleUpdateMapping}
                  onResetAutoMapping={handleResetAutoMapping}
                  onConnectSpreadsheet={(id, tab) =>
                    void connectSpreadsheetById(id, undefined, tab)
                  }
                  onRequestCreateSpreadsheet={requestCreateSpreadsheet}
                  onRemoveRecent={handleRemoveRecent}
                  onDisconnectSheet={handleDisconnectSheet}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Transaction & Interbank Transfer Modal */}
      {spreadsheet && (
        <TransactionModal
          isOpen={txModalOpen}
          mode={editingTx ? 'edit' : 'create'}
          initialTransaction={editingTx}
          initialType={txModalInitialType}
          initialFromAccount={txModalInitialFromAccount}
          initialToAccount={txModalInitialToAccount}
          initialAmount={txModalInitialAmount}
          initialDescription={txModalInitialDescription}
          existingCategories={existingCategories}
          existingAccounts={availableAccounts}
          currency={currency}
          sheetLabel={`${spreadsheet.title} / ${activeTab}`}
          onClose={() => {
            setTxModalOpen(false);
            setEditingTx(null);
            setTxModalInitialFromAccount(undefined);
            setTxModalInitialToAccount(undefined);
            setTxModalInitialAmount(undefined);
            setTxModalInitialDescription(undefined);
          }}
          onReviewSubmit={handleReviewTransactionDraft}
        />
      )}

      {/* Bank Account Create / Edit Modal */}
      {spreadsheet && (
        <AccountModal
          isOpen={accountModalOpen}
          mode={editingAccount?.isTrackedInSheet ? 'edit' : 'create'}
          initialAccount={editingAccount}
          currency={currency}
          spreadsheetTitle={spreadsheet.title}
          hasAccountsTab={hasAccountsTab}
          onClose={() => {
            setAccountModalOpen(false);
            setEditingAccount(null);
          }}
          onReviewSubmit={handleReviewAccountDraft}
        />
      )}

      {/* Mandatory Confirmation Dialog for All Mutating Google Sheets Operations */}
      <ConfirmActionModal
        confirmation={pendingConfirmation}
        isExecuting={isConfirmExecuting}
        onCancel={() => {
          if (!isConfirmExecuting) setPendingConfirmation(null);
        }}
        onConfirm={() => void executePendingConfirmation()}
      />
    </div>
  );
}
