import {
  AccountSummary,
  BankAccount,
  CategoryMetric,
  CurrencyCode,
  KpiSummary,
  MonthlyMetric,
  TimeframeKey,
  Transaction,
} from '../types/finance';

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const CURRENCY_OPTIONS: Array<{
  code: CurrencyCode;
  label: string;
  symbol: string;
}> = [
  { code: 'USD', label: 'USD ($)', symbol: '$' },
  { code: 'EUR', label: 'EUR (€)', symbol: '€' },
  { code: 'GBP', label: 'GBP (£)', symbol: '£' },
  { code: 'CAD', label: 'CAD ($)', symbol: 'CA$' },
  { code: 'AUD', label: 'AUD ($)', symbol: 'A$' },
  { code: 'NGN', label: 'NGN (₦)', symbol: '₦' },
];

export function normalizeAccountKey(name: string): string {
  return name.trim().toLowerCase();
}

export function formatCurrency(
  value: number,
  currency: CurrencyCode = 'USD',
  options?: { compact?: boolean; showSign?: boolean }
): string {
  const absVal = Math.abs(value);
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: options?.compact && absVal >= 1000 ? 'compact' : 'standard',
    maximumFractionDigits: options?.compact ? 1 : 2,
    minimumFractionDigits: options?.compact ? 0 : 2,
  });

  const formatted = formatter.format(absVal);
  if (value < 0) return `-${formatted}`;
  if (options?.showSign && value > 0) return `+${formatted}`;
  return formatted;
}

export function formatPercent(value: number, showSign = false): string {
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function formatMonthLabel(monthKey: string): {
  label: string;
  shortLabel: string;
} {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  const shortYear = yearStr ? yearStr.slice(-2) : '';
  return {
    label: `${MONTH_SHORT[monthIdx]} ${yearStr}`,
    shortLabel: `${MONTH_SHORT[monthIdx]} '${shortYear}`,
  };
}

export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  const monthIdx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${MONTH_SHORT[monthIdx]} ${Number(d)}, ${y}`;
}

export function filterTransactionsByAccount(
  transactions: Transaction[],
  selectedAccount: string
): Transaction[] {
  if (!selectedAccount || selectedAccount === 'all') {
    return transactions;
  }
  const key = normalizeAccountKey(selectedAccount);
  return transactions.filter(
    (tx) =>
      normalizeAccountKey(tx.account) === key ||
      (tx.type === 'transfer' && normalizeAccountKey(tx.toAccount) === key)
  );
}

export function filterTransactionsByTimeframe(
  transactions: Transaction[],
  timeframe: TimeframeKey
): Transaction[] {
  if (timeframe === 'all' || transactions.length === 0) {
    return transactions;
  }

  const sortedDates = [...transactions].map((t) => t.date).sort();
  const latestDate = sortedDates[sortedDates.length - 1];
  const [latestYearStr, latestMonthStr] = latestDate.split('-');
  const latestYear = Number(latestYearStr);
  const latestMonth = Number(latestMonthStr);

  if (timeframe === 'ytd') {
    const startKey = `${latestYear}-01-01`;
    return transactions.filter((t) => t.date >= startKey);
  }

  const monthsBack = timeframe === '3m' ? 2 : timeframe === '6m' ? 5 : 11;
  const anchor = new Date(Date.UTC(latestYear, latestMonth - 1 - monthsBack, 1));
  const cutoffKey = `${anchor.getUTCFullYear()}-${String(
    anchor.getUTCMonth() + 1
  ).padStart(2, '0')}-01`;

  return transactions.filter((t) => t.date >= cutoffKey);
}

export function computeMonthlyMetrics(transactions: Transaction[]): MonthlyMetric[] {
  if (transactions.length === 0) return [];

  const buckets = new Map<
    string,
    { revenue: number; expenses: number; transfers: number; count: number }
  >();

  for (const tx of transactions) {
    const monthKey = tx.date.slice(0, 7);
    const existing = buckets.get(monthKey) ?? {
      revenue: 0,
      expenses: 0,
      transfers: 0,
      count: 0,
    };

    // Interbank transfers are tracked separately so they never inflate Revenue or Expenses
    if (tx.type === 'revenue') {
      existing.revenue += tx.amount;
    } else if (tx.type === 'expense') {
      existing.expenses += tx.amount;
    } else if (tx.type === 'transfer') {
      existing.transfers += tx.amount;
    }
    existing.count += 1;
    buckets.set(monthKey, existing);
  }

  const sortedKeys = Array.from(buckets.keys()).sort();

  const continuousKeys: string[] = [];
  if (sortedKeys.length > 0) {
    const [startY, startM] = sortedKeys[0].split('-').map(Number);
    const [endY, endM] = sortedKeys[sortedKeys.length - 1].split('-').map(Number);
    const totalMonths = (endY - startY) * 12 + (endM - startM) + 1;

    if (totalMonths <= 24) {
      for (let offset = 0; offset < totalMonths; offset++) {
        const d = new Date(Date.UTC(startY, startM - 1 + offset, 1));
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(
          2,
          '0'
        )}`;
        continuousKeys.push(key);
      }
    } else {
      continuousKeys.push(...sortedKeys);
    }
  }

  let runningNet = 0;

  return continuousKeys.map((monthKey) => {
    const bucket = buckets.get(monthKey) ?? {
      revenue: 0,
      expenses: 0,
      transfers: 0,
      count: 0,
    };
    const net = bucket.revenue - bucket.expenses;
    runningNet += net;
    const savingsRate =
      bucket.revenue > 0
        ? ((bucket.revenue - bucket.expenses) / bucket.revenue) * 100
        : 0;
    const { label, shortLabel } = formatMonthLabel(monthKey);

    return {
      monthKey,
      label,
      shortLabel,
      revenue: Number(bucket.revenue.toFixed(2)),
      expenses: Number(bucket.expenses.toFixed(2)),
      transfers: Number(bucket.transfers.toFixed(2)),
      net: Number(net.toFixed(2)),
      cumulativeNet: Number(runningNet.toFixed(2)),
      savingsRate: Number(savingsRate.toFixed(1)),
      transactionCount: bucket.count,
    };
  });
}

function calcPercentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function computeKpiSummary(
  transactions: Transaction[],
  monthlyMetrics: MonthlyMetric[]
): KpiSummary {
  const totalRevenue = transactions
    .filter((t) => t.type === 'revenue')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalTransfers = transactions
    .filter((t) => t.type === 'transfer')
    .reduce((sum, t) => sum + t.amount, 0);

  const netCashFlow = totalRevenue - totalExpenses;
  const savingsRate = totalRevenue > 0 ? (netCashFlow / totalRevenue) * 100 : 0;

  const activeMonths = Math.max(
    monthlyMetrics.filter((m) => m.transactionCount > 0).length,
    1
  );

  const latest = monthlyMetrics[monthlyMetrics.length - 1] ?? null;
  const previous =
    monthlyMetrics.length >= 2 ? monthlyMetrics[monthlyMetrics.length - 2] : null;

  return {
    totalRevenue,
    totalExpenses,
    totalTransfers,
    netCashFlow,
    savingsRate,
    avgMonthlyRevenue: totalRevenue / activeMonths,
    avgMonthlyExpenses: totalExpenses / activeMonths,
    revenueMomDelta:
      latest && previous ? calcPercentChange(latest.revenue, previous.revenue) : null,
    expenseMomDelta:
      latest && previous ? calcPercentChange(latest.expenses, previous.expenses) : null,
    netMomDelta: latest && previous ? calcPercentChange(latest.net, previous.net) : null,
    monthCount: activeMonths,
    transactionCount: transactions.length,
    latestMonthLabel: latest?.label ?? null,
  };
}

export function computeCategoryMetrics(
  transactions: Transaction[],
  type: 'revenue' | 'expense'
): CategoryMetric[] {
  const filtered = transactions.filter((t) => t.type === type);
  const grandTotal = filtered.reduce((sum, t) => sum + t.amount, 0);

  const map = new Map<
    string,
    { total: number; count: number; latestDate: string }
  >();

  for (const tx of filtered) {
    const key =
      tx.category || (type === 'revenue' ? 'General Revenue' : 'General Expense');
    const existing = map.get(key) ?? { total: 0, count: 0, latestDate: tx.date };
    existing.total += tx.amount;
    existing.count += 1;
    if (tx.date > existing.latestDate) {
      existing.latestDate = tx.date;
    }
    map.set(key, existing);
  }

  return Array.from(map.entries())
    .map(([category, stats]) => ({
      category,
      type,
      total: Number(stats.total.toFixed(2)),
      share: grandTotal > 0 ? (stats.total / grandTotal) * 100 : 0,
      count: stats.count,
      average: stats.count > 0 ? stats.total / stats.count : 0,
      latestDate: stats.latestDate,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computeAccountSummaries(
  sheetAccounts: BankAccount[],
  allTransactions: Transaction[]
): AccountSummary[] {
  const registry = new Map<string, BankAccount>();

  // Seed with accounts explicitly tracked in the Accounts tab
  for (const acc of sheetAccounts) {
    const key = normalizeAccountKey(acc.name);
    if (!key) continue;
    registry.set(key, acc);
  }

  // Merge any additional account names found in transaction rows (including transfer destinations)
  for (const tx of allTransactions) {
    const names = [tx.account, tx.type === 'transfer' ? tx.toAccount : ''];
    for (const rawName of names) {
      const trimmed = rawName.trim();
      const key = normalizeAccountKey(trimmed);
      if (!key || registry.has(key)) continue;
      registry.set(key, {
        id: `inferred-${key}`,
        rowNumber: 0,
        name: trimmed,
        institution: '',
        accountType: 'Bank Account',
        openingBalance: 0,
        notes: '',
        isTrackedInSheet: false,
      });
    }
  }

  const statsMap = new Map<
    string,
    {
      revenue: number;
      expenses: number;
      transfersIn: number;
      transfersOut: number;
      count: number;
      lastDate: string | null;
    }
  >();

  const ensureStats = (key: string) => {
    let entry = statsMap.get(key);
    if (!entry) {
      entry = {
        revenue: 0,
        expenses: 0,
        transfersIn: 0,
        transfersOut: 0,
        count: 0,
        lastDate: null,
      };
      statsMap.set(key, entry);
    }
    return entry;
  };

  for (const tx of allTransactions) {
    const fromKey = normalizeAccountKey(tx.account);
    if (fromKey && registry.has(fromKey)) {
      const fromStats = ensureStats(fromKey);
      if (tx.type === 'revenue') {
        fromStats.revenue += tx.amount;
      } else if (tx.type === 'expense') {
        fromStats.expenses += tx.amount;
      } else if (tx.type === 'transfer') {
        fromStats.transfersOut += tx.amount;
      }
      fromStats.count += 1;
      if (!fromStats.lastDate || tx.date > fromStats.lastDate) {
        fromStats.lastDate = tx.date;
      }
    }

    if (tx.type === 'transfer') {
      const toKey = normalizeAccountKey(tx.toAccount);
      if (toKey && registry.has(toKey) && toKey !== fromKey) {
        const toStats = ensureStats(toKey);
        toStats.transfersIn += tx.amount;
        toStats.count += 1;
        if (!toStats.lastDate || tx.date > toStats.lastDate) {
          toStats.lastDate = tx.date;
        }
      }
    }
  }

  return Array.from(registry.entries())
    .map(([key, account]) => {
      const s = statsMap.get(key) ?? {
        revenue: 0,
        expenses: 0,
        transfersIn: 0,
        transfersOut: 0,
        count: 0,
        lastDate: null,
      };
      const netTransfers = s.transfersIn - s.transfersOut;
      const currentBalance =
        account.openingBalance + s.revenue - s.expenses + netTransfers;

      return {
        account,
        currentBalance: Number(currentBalance.toFixed(2)),
        totalRevenue: Number(s.revenue.toFixed(2)),
        totalExpenses: Number(s.expenses.toFixed(2)),
        transfersIn: Number(s.transfersIn.toFixed(2)),
        transfersOut: Number(s.transfersOut.toFixed(2)),
        netTransfers: Number(netTransfers.toFixed(2)),
        transactionCount: s.count,
        lastActivityDate: s.lastDate,
      };
    })
    .sort((a, b) => b.currentBalance - a.currentBalance);
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  filenamePrefix = 'ledgerline-transactions'
): void {
  const headers = [
    'Date',
    'Type',
    'Category',
    'Description',
    'Amount',
    'Account',
    'To Account',
    'Notes',
  ];
  const escapeCsv = (val: string) => {
    if (/[",\n]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const rows = transactions.map((tx) => [
    tx.date,
    tx.type === 'revenue'
      ? 'Revenue'
      : tx.type === 'transfer'
        ? 'Transfer'
        : 'Expense',
    tx.category,
    tx.description,
    tx.amount.toFixed(2),
    tx.account,
    tx.toAccount,
    tx.notes,
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => escapeCsv(String(cell))).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
