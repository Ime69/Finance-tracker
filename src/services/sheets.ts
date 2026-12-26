import {
  BankAccount,
  BankAccountDraft,
  ColumnMapping,
  CurrencyCode,
  RecentSheetRecord,
  SpreadsheetInfo,
  Transaction,
  TransactionDraft,
  TransactionType,
} from '../types/finance';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const RECENT_SHEETS_KEY = 'ledgerline_recent_sheets_v1';
const LAST_SHEET_KEY = 'ledgerline_last_sheet_v1';
const MAPPING_STORAGE_PREFIX = 'ledgerline_colmap_v1_';

export const ACCOUNTS_TAB_NAME = 'Accounts';

export const STANDARD_HEADERS = [
  'Date',
  'Type',
  'Category',
  'Description',
  'Amount',
  'Account',
  'To Account',
  'Notes',
];

export const ACCOUNT_HEADERS = [
  'Account Name',
  'Institution',
  'Account Type',
  'Opening Balance',
  'Notes',
];

export const ACCOUNT_TYPES = [
  'Checking',
  'Savings',
  'Business',
  'Digital Wallet',
  'Credit Card',
  'Investment',
  'Cash',
];

export const DEFAULT_REVENUE_CATEGORIES = [
  'Salary',
  'Consulting',
  'Freelance',
  'Dividends',
  'Rental Income',
  'Product Sales',
  'Interest',
  'Other Income',
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Housing',
  'Groceries',
  'Utilities',
  'Software & Tools',
  'Dining',
  'Transportation',
  'Healthcare',
  'Travel',
  'Insurance',
  'Taxes',
  'Bank Fees',
  'Entertainment',
  'Other Expense',
];

export const DEFAULT_ACCOUNTS = [
  'Primary Checking',
  'High-Yield Savings',
  'Business Checking',
  'Credit Card',
  'Cash',
];

export class SheetsApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  // Allow direct Spreadsheet IDs (typically 20-60 alphanumeric/dash/underscore characters)
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function escapeSheetTitle(sheetTitle: string): string {
  return `'${sheetTitle.replace(/'/g, "''")}'`;
}

export function columnIndexToLetter(index: number): string {
  let n = index;
  let letters = '';
  while (n >= 0) {
    letters = String.fromCharCode((n % 26) + 65) + letters;
    n = Math.floor(n / 26) - 1;
  }
  return letters;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let apiMessage = `Google Sheets request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        apiMessage = errBody.error.message;
      }
    } catch {
      // Ignore JSON parse errors on error payloads
    }

    if (res.status === 401) {
      throw new SheetsApiError(
        'Your Google session expired. Please reconnect Google Sheets to continue.',
        401
      );
    }
    if (res.status === 403) {
      throw new SheetsApiError(
        'Permission denied for this spreadsheet. Verify that your Google account has edit access.',
        403
      );
    }
    if (res.status === 404) {
      throw new SheetsApiError(
        'Spreadsheet not found. Double-check the URL or spreadsheet ID.',
        404
      );
    }

    throw new SheetsApiError(apiMessage, res.status);
  }

  return res.json() as Promise<T>;
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetInfo> {
  const fields =
    'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties)';
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(
      fields
    )}`,
    accessToken
  );

  const sheets = (data.sheets ?? []).map((sheet, idx) => ({
    sheetId: sheet.properties?.sheetId ?? idx,
    title: sheet.properties?.title ?? `Sheet ${idx + 1}`,
    rowCount: sheet.properties?.gridProperties?.rowCount ?? 1000,
    columnCount: sheet.properties?.gridProperties?.columnCount ?? 26,
  }));

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    sheets,
  };
}

export async function fetchSheetRows(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<string[][]> {
  const range = `${escapeSheetTitle(sheetTitle)}!A1:Z2500`;
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`,
    accessToken
  );
  return data.values ?? [];
}

async function styleHeaderRow(
  spreadsheetId: string,
  sheetId: number,
  columnCount: number,
  accessToken: string
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: columnCount,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.945, green: 0.961, blue: 0.976 },
                  textFormat: {
                    bold: true,
                    foregroundColor: { red: 0.059, green: 0.09, blue: 0.165 },
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
        ],
      }),
    }
  );
}

export async function createFinanceSpreadsheet(
  title: string,
  accessToken: string
): Promise<SpreadsheetInfo> {
  const cleanTitle = title.trim() || 'Personal Finance Ledger';
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: cleanTitle },
      sheets: [
        {
          properties: {
            title: 'Transactions',
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
        {
          properties: {
            title: ACCOUNTS_TAB_NAME,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const txSheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;
  const accountsSheetId = created.sheets?.[1]?.properties?.sheetId ?? 1;

  // Populate standard header rows on both Transactions and Accounts tabs
  await initializeHeaderRow(created.spreadsheetId, 'Transactions', accessToken);
  await initializeAccountsHeaderRow(
    created.spreadsheetId,
    ACCOUNTS_TAB_NAME,
    accessToken
  );

  await styleHeaderRow(
    created.spreadsheetId,
    txSheetId,
    STANDARD_HEADERS.length,
    accessToken
  );
  await styleHeaderRow(
    created.spreadsheetId,
    accountsSheetId,
    ACCOUNT_HEADERS.length,
    accessToken
  );

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title ?? cleanTitle,
    spreadsheetUrl:
      created.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheets: (created.sheets ?? []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title ?? (idx === 0 ? 'Transactions' : ACCOUNTS_TAB_NAME),
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

export async function initializeHeaderRow(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<void> {
  const range = `${escapeSheetTitle(sheetTitle)}!A1:${columnIndexToLetter(
    STANDARD_HEADERS.length - 1
  )}1`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [STANDARD_HEADERS],
      }),
    }
  );
}

export async function initializeAccountsHeaderRow(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<void> {
  const range = `${escapeSheetTitle(sheetTitle)}!A1:${columnIndexToLetter(
    ACCOUNT_HEADERS.length - 1
  )}1`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [ACCOUNT_HEADERS],
      }),
    }
  );
}

export async function addToAccountHeaderColumn(
  spreadsheetId: string,
  sheetTitle: string,
  columnIndex: number,
  accessToken: string
): Promise<void> {
  const colLetter = columnIndexToLetter(columnIndex);
  const range = `${escapeSheetTitle(sheetTitle)}!${colLetter}1`;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [['To Account']],
      }),
    }
  );
}

export async function createAccountsTab(
  spreadsheetId: string,
  accessToken: string
): Promise<{ sheetId: number; title: string }> {
  const response = await sheetsFetch<{
    replies?: Array<{
      addSheet?: { properties?: { sheetId?: number; title?: string } };
    }>;
  }>(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          addSheet: {
            properties: {
              title: ACCOUNTS_TAB_NAME,
              gridProperties: {
                frozenRowCount: 1,
              },
            },
          },
        },
      ],
    }),
  });

  const newSheetId = response.replies?.[0]?.addSheet?.properties?.sheetId ?? 0;
  const newTitle =
    response.replies?.[0]?.addSheet?.properties?.title ?? ACCOUNTS_TAB_NAME;

  await initializeAccountsHeaderRow(spreadsheetId, newTitle, accessToken);
  await styleHeaderRow(spreadsheetId, newSheetId, ACCOUNT_HEADERS.length, accessToken);

  return { sheetId: newSheetId, title: newTitle };
}

export function findAccountsTab(spreadsheet: SpreadsheetInfo) {
  return (
    spreadsheet.sheets.find(
      (s) => s.title.trim().toLowerCase() === ACCOUNTS_TAB_NAME.toLowerCase()
    ) ?? null
  );
}

export function parseBankAccounts(rows: string[][]): BankAccount[] {
  if (rows.length <= 1) return [];
  const accounts: BankAccount[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => !c || !c.trim())) continue;
    const name = row[0]?.trim();
    if (!name) continue;

    const institution = row[1]?.trim() || '';
    const accountType = row[2]?.trim() || 'Checking';
    const openingBalance = parseCurrencyNumber(row[3]) ?? 0;
    const notes = row[4]?.trim() || '';

    accounts.push({
      id: `account-row-${i + 1}`,
      rowNumber: i + 1,
      name,
      institution,
      accountType,
      openingBalance,
      notes,
      isTrackedInSheet: true,
    });
  }

  return accounts;
}

export async function fetchBankAccounts(
  spreadsheet: SpreadsheetInfo,
  accessToken: string
): Promise<{
  hasAccountsTab: boolean;
  accountsTabTitle: string | null;
  accountsTabId: number | null;
  accounts: BankAccount[];
}> {
  const tab = findAccountsTab(spreadsheet);
  if (!tab) {
    return {
      hasAccountsTab: false,
      accountsTabTitle: null,
      accountsTabId: null,
      accounts: [],
    };
  }

  const rows = await fetchSheetRows(
    spreadsheet.spreadsheetId,
    tab.title,
    accessToken
  );

  return {
    hasAccountsTab: true,
    accountsTabTitle: tab.title,
    accountsTabId: tab.sheetId,
    accounts: parseBankAccounts(rows),
  };
}

export async function appendBankAccountRow(
  spreadsheetId: string,
  tabTitle: string,
  draft: BankAccountDraft,
  accessToken: string
): Promise<void> {
  const range = `${escapeSheetTitle(tabTitle)}!A:E`;
  const row = [
    draft.name.trim(),
    draft.institution.trim(),
    draft.accountType.trim() || 'Checking',
    draft.openingBalance.toFixed(2),
    draft.notes.trim(),
  ];

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(
      range
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [row],
      }),
    }
  );
}

export async function updateBankAccountRow(
  spreadsheetId: string,
  tabTitle: string,
  rowNumber: number,
  draft: BankAccountDraft,
  accessToken: string
): Promise<void> {
  const range = `${escapeSheetTitle(tabTitle)}!A${rowNumber}:E${rowNumber}`;
  const row = [
    draft.name.trim(),
    draft.institution.trim(),
    draft.accountType.trim() || 'Checking',
    draft.openingBalance.toFixed(2),
    draft.notes.trim(),
  ];

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [row],
      }),
    }
  );
}

export async function deleteBankAccountRow(
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number,
  accessToken: string
): Promise<void> {
  await deleteTransactionRow(spreadsheetId, sheetId, rowNumber, accessToken);
}

export function detectColumnMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) => h.trim().toLowerCase());

  const findCol = (patterns: RegExp[], exclude: number[] = []): number => {
    for (const pattern of patterns) {
      const idx = normalized.findIndex(
        (h, i) => !exclude.includes(i) && pattern.test(h)
      );
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const date = findCol([/^date$/, /date/, /timestamp/, /month/, /day/, /posted/]);
  const type = findCol(
    [/^type$/, /flow/, /kind/, /direction/, /income.*expense/, /credit.*debit/],
    [date]
  );
  const revenueAmount = findCol(
    [/^revenue$/, /^income$/, /^inflow$/, /^credit$/, /revenue/, /income/, /earnings/],
    [date, type]
  );
  const expenseAmount = findCol(
    [/^expense$/, /^expenses$/, /^outflow$/, /^debit$/, /expense/, /spending/, /cost/],
    [date, type, revenueAmount]
  );
  const amount = findCol(
    [/^amount$/, /^value$/, /^total$/, /^sum$/, /amount/, /usd/, /price/, /net/],
    [date, type, revenueAmount, expenseAmount]
  );
  const category = findCol(
    [/^category$/, /category/, /tag/, /group/, /bucket/, /department/, /line item/],
    [date, type, amount, revenueAmount, expenseAmount]
  );
  const description = findCol(
    [
      /^description$/,
      /description/,
      /merchant/,
      /payee/,
      /vendor/,
      /title/,
      /item/,
      /name/,
      /memo/,
      /details/,
    ],
    [date, type, amount, revenueAmount, expenseAmount, category]
  );
  const toAccount = findCol(
    [
      /^to\s*account$/,
      /^destination(\s*account)?$/,
      /to\s*account/,
      /destination/,
      /target\s*account/,
      /recipient\s*account/,
      /transfer\s*to/,
    ],
    [date, type, amount, revenueAmount, expenseAmount, category, description]
  );
  const account = findCol(
    [
      /^account$/,
      /^from\s*account$/,
      /^source\s*account$/,
      /account/,
      /wallet/,
      /card/,
      /bank/,
      /payment/,
      /method/,
      /source/,
    ],
    [date, type, amount, revenueAmount, expenseAmount, category, description, toAccount]
  );
  const notes = findCol(
    [/^notes?$/, /note/, /comment/, /remark/],
    [
      date,
      type,
      amount,
      revenueAmount,
      expenseAmount,
      category,
      description,
      toAccount,
      account,
    ]
  );

  return {
    date,
    type,
    category,
    description,
    amount,
    revenueAmount,
    expenseAmount,
    account,
    toAccount,
    notes,
  };
}

export function detectCurrencyFromRows(rows: string[][]): CurrencyCode {
  const sample = rows
    .slice(0, 40)
    .flat()
    .join(' ');
  if (sample.includes('€')) return 'EUR';
  if (sample.includes('£')) return 'GBP';
  if (sample.includes('₦')) return 'NGN';
  if (sample.includes('C$') || sample.includes('CAD')) return 'CAD';
  if (sample.includes('A$') || sample.includes('AUD')) return 'AUD';
  return 'USD';
}

export function parseCurrencyNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isParenthesizedNegative = /^\(.*\)$/.test(trimmed);
  const cleaned = trimmed.replace(/[()]/g, '').replace(/[^0-9.,-]/g, '');

  if (!cleaned || cleaned === '-' || cleaned === '.') return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && !cleaned.includes('.')) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = `${parts[0]}.${parts[1]}`;
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else {
    normalized = cleaned.replace(/,/g, '');
  }

  const parsed = Number.parseFloat(normalized);
  if (Number.isNaN(parsed)) return null;
  return isParenthesizedNegative ? -Math.abs(parsed) : parsed;
}

export function normalizeDateString(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  const ymdSlash = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (ymdSlash) {
    const [, y, m, d] = ymdSlash;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const mdy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (mdy) {
    const [, part1, part2, yearRaw] = mdy;
    const year = yearRaw.length === 2 ? `20${yearRaw}` : yearRaw;
    const mNum = Number(part1);
    const dNum = Number(part2);
    const month = mNum > 12 ? dNum : mNum;
    const day = mNum > 12 ? mNum : dNum;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    return `${trimmed}-01`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
}

function classifyType(
  rawType: string | undefined,
  signedAmount: number,
  hasDestinationAccount: boolean
): TransactionType {
  const normalized = (rawType ?? '').trim().toLowerCase();
  if (/^(transfer|interbank|internal|xfer|move|rebalance)/.test(normalized)) {
    return 'transfer';
  }
  if (
    /^(rev|revenue|inc|income|inflow|credit|deposit|sale|sales|earning|earnings|salary|dividend)/.test(
      normalized
    )
  ) {
    return 'revenue';
  }
  if (
    /^(exp|expense|expenses|outflow|debit|cost|spend|spending|bill|payment|purchase|withdrawal)/.test(
      normalized
    )
  ) {
    return 'expense';
  }
  if (hasDestinationAccount) {
    return 'transfer';
  }
  return signedAmount >= 0 ? 'revenue' : 'expense';
}

export function parseSheetTransactions(
  rows: string[][],
  mapping: ColumnMapping
): Transaction[] {
  if (rows.length <= 1) return [];

  const transactions: Transaction[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((cell) => !cell || !cell.trim())) {
      continue;
    }

    const rowNumber = i + 1;
    const rawDate = mapping.date >= 0 ? row[mapping.date] : undefined;
    const date = normalizeDateString(rawDate);
    if (!date) continue;

    const toAccount =
      mapping.toAccount >= 0 ? row[mapping.toAccount]?.trim() || '' : '';

    let type: TransactionType = 'expense';
    let amount = 0;

    const hasSeparateColumns =
      mapping.revenueAmount >= 0 || mapping.expenseAmount >= 0;

    if (mapping.amount >= 0) {
      const parsedAmount = parseCurrencyNumber(row[mapping.amount]);
      if (parsedAmount === null || parsedAmount === 0) continue;
      const rawType = mapping.type >= 0 ? row[mapping.type] : undefined;
      type = classifyType(rawType, parsedAmount, Boolean(toAccount));
      amount = Math.abs(parsedAmount);
    } else if (hasSeparateColumns) {
      const revVal =
        mapping.revenueAmount >= 0
          ? parseCurrencyNumber(row[mapping.revenueAmount])
          : null;
      const expVal =
        mapping.expenseAmount >= 0
          ? parseCurrencyNumber(row[mapping.expenseAmount])
          : null;

      if (revVal && Math.abs(revVal) > 0) {
        type = toAccount ? 'transfer' : 'revenue';
        amount = Math.abs(revVal);
      } else if (expVal && Math.abs(expVal) > 0) {
        type = toAccount ? 'transfer' : 'expense';
        amount = Math.abs(expVal);
      } else {
        continue;
      }
    } else {
      continue;
    }

    const category =
      (mapping.category >= 0 ? row[mapping.category]?.trim() : '') ||
      (type === 'transfer'
        ? 'Interbank Transfer'
        : type === 'revenue'
          ? 'General Revenue'
          : 'General Expense');
    const account =
      (mapping.account >= 0 ? row[mapping.account]?.trim() : '') || 'Primary';
    const description =
      (mapping.description >= 0 ? row[mapping.description]?.trim() : '') ||
      (type === 'transfer' && toAccount ? `${account} → ${toAccount}` : category);
    const notes = mapping.notes >= 0 ? row[mapping.notes]?.trim() || '' : '';

    transactions.push({
      id: `row-${rowNumber}`,
      rowNumber,
      date,
      type,
      category,
      description,
      amount,
      account,
      toAccount: type === 'transfer' ? toAccount : '',
      notes,
    });
  }

  return transactions;
}

function buildRowArrayFromDraft(
  draft: TransactionDraft,
  mapping: ColumnMapping,
  baseRow: string[] = []
): string[] {
  const maxMappedCol = Math.max(
    baseRow.length - 1,
    mapping.date,
    mapping.type,
    mapping.category,
    mapping.description,
    mapping.amount,
    mapping.revenueAmount,
    mapping.expenseAmount,
    mapping.account,
    mapping.toAccount,
    mapping.notes,
    0
  );

  const values = Array.from({ length: maxMappedCol + 1 }, (_, i) => baseRow[i] ?? '');

  if (mapping.date >= 0) values[mapping.date] = draft.date;
  if (mapping.type >= 0) {
    values[mapping.type] =
      draft.type === 'revenue'
        ? 'Revenue'
        : draft.type === 'transfer'
          ? 'Transfer'
          : 'Expense';
  }
  if (mapping.category >= 0) values[mapping.category] = draft.category.trim();
  if (mapping.description >= 0) {
    values[mapping.description] = draft.description.trim();
  }
  if (mapping.account >= 0) values[mapping.account] = draft.account.trim();
  if (mapping.toAccount >= 0) {
    values[mapping.toAccount] =
      draft.type === 'transfer' ? draft.toAccount.trim() : '';
  }
  if (mapping.notes >= 0) values[mapping.notes] = draft.notes.trim();

  if (mapping.amount >= 0) {
    const signedValue =
      mapping.type < 0 && draft.type === 'expense'
        ? -Math.abs(draft.amount)
        : Math.abs(draft.amount);
    values[mapping.amount] = signedValue.toFixed(2);
  } else {
    if (mapping.revenueAmount >= 0) {
      values[mapping.revenueAmount] =
        draft.type === 'revenue' ? Math.abs(draft.amount).toFixed(2) : '';
    }
    if (mapping.expenseAmount >= 0) {
      values[mapping.expenseAmount] =
        draft.type === 'expense' ? Math.abs(draft.amount).toFixed(2) : '';
    }
  }

  return values;
}

export async function appendTransactionRow(
  spreadsheetId: string,
  sheetTitle: string,
  mapping: ColumnMapping,
  draft: TransactionDraft,
  headerColumnCount: number,
  accessToken: string
): Promise<void> {
  const baseRow = Array.from({ length: Math.max(headerColumnCount, 1) }, () => '');
  const rowValues = buildRowArrayFromDraft(draft, mapping, baseRow);
  const lastColLetter = columnIndexToLetter(Math.max(rowValues.length - 1, 0));
  const range = `${escapeSheetTitle(sheetTitle)}!A:${lastColLetter}`;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(
      range
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    }
  );
}

export async function updateTransactionRow(
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number,
  mapping: ColumnMapping,
  draft: TransactionDraft,
  existingRawRow: string[],
  accessToken: string
): Promise<void> {
  const rowValues = buildRowArrayFromDraft(draft, mapping, existingRawRow);
  const lastColLetter = columnIndexToLetter(Math.max(rowValues.length - 1, 0));
  const range = `${escapeSheetTitle(sheetTitle)}!A${rowNumber}:${lastColLetter}${rowNumber}`;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    }
  );
}

export async function deleteTransactionRow(
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number,
  accessToken: string
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );
}

export function loadRecentSheets(): RecentSheetRecord[] {
  try {
    const raw = localStorage.getItem(RECENT_SHEETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSheet(record: RecentSheetRecord): RecentSheetRecord[] {
  const existing = loadRecentSheets().filter(
    (item) => item.spreadsheetId !== record.spreadsheetId
  );
  const next = [record, ...existing].slice(0, 6);
  try {
    localStorage.setItem(RECENT_SHEETS_KEY, JSON.stringify(next));
    localStorage.setItem(LAST_SHEET_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function removeRecentSheet(spreadsheetId: string): RecentSheetRecord[] {
  const next = loadRecentSheets().filter(
    (item) => item.spreadsheetId !== spreadsheetId
  );
  try {
    localStorage.setItem(RECENT_SHEETS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function loadLastConnectedSheet(): RecentSheetRecord | null {
  try {
    const raw = localStorage.getItem(LAST_SHEET_KEY);
    return raw ? (JSON.parse(raw) as RecentSheetRecord) : null;
  } catch {
    return null;
  }
}

export function clearLastConnectedSheet(): void {
  try {
    localStorage.removeItem(LAST_SHEET_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveColumnMapping(
  spreadsheetId: string,
  sheetTitle: string,
  mapping: ColumnMapping
): void {
  try {
    localStorage.setItem(
      `${MAPPING_STORAGE_PREFIX}${spreadsheetId}_${sheetTitle}`,
      JSON.stringify(mapping)
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedColumnMapping(
  spreadsheetId: string,
  sheetTitle: string
): ColumnMapping | null {
  try {
    const raw = localStorage.getItem(
      `${MAPPING_STORAGE_PREFIX}${spreadsheetId}_${sheetTitle}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ColumnMapping>;
    return {
      date: parsed.date ?? -1,
      type: parsed.type ?? -1,
      category: parsed.category ?? -1,
      description: parsed.description ?? -1,
      amount: parsed.amount ?? -1,
      revenueAmount: parsed.revenueAmount ?? -1,
      expenseAmount: parsed.expenseAmount ?? -1,
      account: parsed.account ?? -1,
      toAccount: parsed.toAccount ?? -1,
      notes: parsed.notes ?? -1,
    };
  } catch {
    return null;
  }
}
