import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Plus,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import {
  AccountSummary,
  CategoryMetric,
  CurrencyCode,
  KpiSummary,
  MonthlyMetric,
  TimeframeKey,
  Transaction,
} from '../types/finance';
import {
  CURRENCY_OPTIONS,
  formatCurrency,
  formatDisplayDate,
  formatPercent,
  normalizeAccountKey,
} from '../utils/analytics';

interface OverviewViewProps {
  isLoading: boolean;
  rawRowCount: number;
  transactions: Transaction[];
  kpi: KpiSummary;
  monthlyMetrics: MonthlyMetric[];
  expenseCategories: CategoryMetric[];
  accountSummaries: AccountSummary[];
  selectedAccount: string;
  timeframe: TimeframeKey;
  currency: CurrencyCode;
  onSelectedAccountChange: (account: string) => void;
  onTimeframeChange: (tf: TimeframeKey) => void;
  onCurrencyChange: (currency: CurrencyCode) => void;
  onOpenLogModal: () => void;
  onRequestInitHeaders: () => void;
  onNavigateToAccounts: () => void;
  onNavigateToTransactions: () => void;
  onNavigateToCategories: () => void;
  onNavigateToSetup: () => void;
}

const TIMEFRAMES: Array<{ key: TimeframeKey; label: string }> = [
  { key: '3m', label: '3M' },
  { key: '6m', label: '6M' },
  { key: '12m', label: '12M' },
  { key: 'ytd', label: 'YTD' },
  { key: 'all', label: 'All' },
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  isLoading,
  rawRowCount,
  transactions,
  kpi,
  monthlyMetrics,
  expenseCategories,
  accountSummaries,
  selectedAccount,
  timeframe,
  currency,
  onSelectedAccountChange,
  onTimeframeChange,
  onCurrencyChange,
  onOpenLogModal,
  onRequestInitHeaders,
  onNavigateToAccounts,
  onNavigateToTransactions,
  onNavigateToCategories,
  onNavigateToSetup,
}) => {
  const [chartMode, setChartMode] = useState<'monthly' | 'cumulative'>('monthly');

  const selectedAccountSummary =
    selectedAccount !== 'all'
      ? accountSummaries.find(
          (a) =>
            normalizeAccountKey(a.account.name) ===
            normalizeAccountKey(selectedAccount)
        ) ?? null
      : null;

  const totalCombinedBalance = accountSummaries.reduce(
    (sum, a) => sum + a.currentBalance,
    0
  );

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading financial overview">
        <div className="h-10 w-72 bg-slate-200/70 rounded-lg animate-pulse" />
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-6 space-y-3">
              <div className="h-3.5 w-24 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-8 w-36 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-3 w-32 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-[380px] flex flex-col justify-between">
          <div className="h-5 w-52 bg-slate-200/70 rounded animate-pulse" />
          <div className="flex items-end gap-4 h-64 pt-8">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="flex-1 bg-slate-100 rounded-t animate-pulse"
                style={{ height: `${35 + ((i * 19) % 55)}%` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Real Empty State when the entire sheet has no entries (or selected bank has no activity)
  if (transactions.length === 0) {
    if (selectedAccount !== 'all') {
      return (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <select
                value={selectedAccount}
                onChange={(e) => onSelectedAccountChange(e.target.value)}
                aria-label="Filter by bank account"
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
              >
                <option value="all">All Bank Accounts</option>
                {accountSummaries.map((item) => (
                  <option key={item.account.id} value={item.account.name}>
                    {item.account.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-10 max-w-xl mx-auto text-center">
            <h2 className="text-base font-semibold text-slate-900 mb-2">
              No transactions for {selectedAccount} in this timeframe
            </h2>
            <p className="text-xs text-slate-600 mb-5">
              Switch back to All Bank Accounts, broaden your timeframe, or log a new
              transaction for this bank account.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onSelectedAccountChange('all')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                Show All Accounts
              </button>
              <button
                type="button"
                onClick={onOpenLogModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Transaction
              </button>
            </div>
          </div>
        </div>
      );
    }

    const isCompletelyBlank = rawRowCount === 0;
    const hasUnparsedRows = rawRowCount > 1;

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 max-w-2xl mx-auto mt-6">
        <div className="flex items-center gap-2.5 text-teal-700 mb-3">
          <Table2 className="w-5 h-5" />
          <span className="text-xs font-medium">
            {isCompletelyBlank
              ? 'Empty Sheet Tab'
              : hasUnparsedRows
                ? 'No Mapped Transactions Detected'
                : 'Ready for Your First Entry'}
          </span>
        </div>

        <h2 className="text-xl font-semibold text-slate-900 mb-2">
          {isCompletelyBlank
            ? 'This sheet tab does not have headers or entries yet'
            : hasUnparsedRows
              ? 'We found rows in this tab, but could not parse dates or amounts'
              : 'Your finance sheet is connected and ready'}
        </h2>

        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          {isCompletelyBlank
            ? 'Add the standard Ledgerline header row (Date, Type, Category, Description, Amount, Account, To Account, Notes) to Row 1, or log your first transaction directly.'
            : hasUnparsedRows
              ? `Found ${rawRowCount} rows in the active tab. Open Sheet Setup to map your spreadsheet's Date, Type, and Amount columns, or switch to another tab.`
              : 'Log your first revenue, expense, or interbank transfer below. It will be written directly to your Google Sheet and immediately populate your monthly KPIs and balances.'}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {isCompletelyBlank && (
            <button
              type="button"
              onClick={onRequestInitHeaders}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Add Standard Headers
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLogModal}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              isCompletelyBlank
                ? 'text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300'
                : 'text-white bg-teal-700 hover:bg-teal-800'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Log First Transaction
          </button>
          {hasUnparsedRows && (
            <button
              type="button"
              onClick={onNavigateToSetup}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Configure Column Mapping
            </button>
          )}
        </div>
      </div>
    );
  }

  const recentEntries = [...transactions]
    .sort((a, b) =>
      a.date === b.date ? b.rowNumber - a.rowNumber : b.date.localeCompare(a.date)
    )
    .slice(0, 6);

  const topExpenses = expenseCategories.slice(0, 6);

  const savingsTierLabel =
    kpi.totalRevenue === 0
      ? 'No revenue logged'
      : kpi.savingsRate >= 20
        ? 'Strong (≥20% target)'
        : kpi.savingsRate >= 10
          ? 'Balanced (10–19%)'
          : kpi.savingsRate >= 0
            ? 'Tight (<10% margin)'
            : 'Deficit spending';

  const savingsTierTone =
    kpi.totalRevenue === 0
      ? 'text-slate-500'
      : kpi.savingsRate >= 20
        ? 'text-emerald-700'
        : kpi.savingsRate >= 10
          ? 'text-slate-700'
          : kpi.savingsRate >= 0
            ? 'text-amber-700'
            : 'text-red-700';

  return (
    <div className="space-y-6">
      {/* Workspace Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Timeframe filter"
            className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
          >
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.key}
                type="button"
                onClick={() => onTimeframeChange(tf.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  timeframe === tf.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {accountSummaries.length > 0 && (
            <select
              value={selectedAccount}
              onChange={(e) => onSelectedAccountChange(e.target.value)}
              aria-label="Filter by bank account"
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
            >
              <option value="all">
                All Bank Accounts ({accountSummaries.length})
              </option>
              {accountSummaries.map((item) => (
                <option key={item.account.id} value={item.account.name}>
                  {item.account.name}
                </option>
              ))}
            </select>
          )}

          <span className="hidden sm:inline text-xs text-slate-500 font-mono tabular-nums">
            {kpi.transactionCount} entries · {kpi.monthCount}{' '}
            {kpi.monthCount === 1 ? 'month' : 'months'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="currency-select" className="text-xs text-slate-500">
              Display
            </label>
            <select
              id="currency-select"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Multi-Bank Balance Context Bar */}
      {accountSummaries.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <div>
              <span className="text-xs text-slate-500 mr-2">
                {selectedAccountSummary
                  ? `${selectedAccountSummary.account.name} Live Balance`
                  : `Combined Balance (${accountSummaries.length} ${
                      accountSummaries.length === 1 ? 'account' : 'accounts'
                    })`}
              </span>
              <span
                className={`text-base font-semibold font-mono tabular-nums ${
                  (selectedAccountSummary
                    ? selectedAccountSummary.currentBalance
                    : totalCombinedBalance) >= 0
                    ? 'text-slate-900'
                    : 'text-red-700'
                }`}
              >
                {formatCurrency(
                  selectedAccountSummary
                    ? selectedAccountSummary.currentBalance
                    : totalCombinedBalance,
                  currency
                )}
              </span>
            </div>

            {selectedAccountSummary &&
              (selectedAccountSummary.transfersIn > 0 ||
                selectedAccountSummary.transfersOut > 0) && (
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  Interbank net:{' '}
                  <strong className="text-teal-700 font-medium">
                    {formatCurrency(selectedAccountSummary.netTransfers, currency, {
                      showSign: true,
                    })}
                  </strong>
                </span>
              )}

            {!selectedAccountSummary && kpi.totalTransfers > 0 && (
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Interbank transfers in period:{' '}
                <strong className="text-slate-700 font-medium">
                  {formatCurrency(kpi.totalTransfers, currency)}
                </strong>{' '}
                (excluded from income &amp; expenses)
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onNavigateToAccounts}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
          >
            Manage bank accounts
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <section
        aria-label="Key financial performance indicators"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        {/* KPI 1: Total Revenue */}
        <div className="p-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500">Total Revenue</span>
            {kpi.revenueMomDelta !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-mono tabular-nums font-medium ${
                  kpi.revenueMomDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {kpi.revenueMomDelta >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {formatPercent(kpi.revenueMomDelta, true)} MoM
              </span>
            )}
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
            {formatCurrency(kpi.totalRevenue, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Avg {formatCurrency(kpi.avgMonthlyRevenue, currency)} / mo
          </p>
        </div>

        {/* KPI 2: Total Expenses */}
        <div className="p-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500">Total Expenses</span>
            {kpi.expenseMomDelta !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-mono tabular-nums font-medium ${
                  kpi.expenseMomDelta <= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {kpi.expenseMomDelta >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {formatPercent(kpi.expenseMomDelta, true)} MoM
              </span>
            )}
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
            {formatCurrency(kpi.totalExpenses, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Avg {formatCurrency(kpi.avgMonthlyExpenses, currency)} / mo
          </p>
        </div>

        {/* KPI 3: Net Cash Flow */}
        <div className="p-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500">Net Cash Flow</span>
            <span
              className={`text-xs font-medium ${
                kpi.netCashFlow >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {kpi.netCashFlow >= 0 ? 'Surplus' : 'Deficit'}
            </span>
          </div>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
              kpi.netCashFlow >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatCurrency(kpi.netCashFlow, currency, { showSign: true })}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Avg{' '}
            {formatCurrency(kpi.netCashFlow / kpi.monthCount, currency, {
              showSign: true,
            })}{' '}
            / mo
          </p>
        </div>

        {/* KPI 4: Savings Rate */}
        <div className="p-6">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500">Savings Rate</span>
            <span className={`text-xs font-medium ${savingsTierTone}`}>
              {savingsTierLabel}
            </span>
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
            {kpi.totalRevenue > 0 ? formatPercent(kpi.savingsRate) : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {kpi.latestMonthLabel
              ? `Latest active month: ${kpi.latestMonthLabel}`
              : 'Net retained share of revenue'}
          </p>
        </div>
      </section>

      {/* Primary Focal Anchor: Monthly Revenue vs. Expenses Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {chartMode === 'monthly'
                ? 'Monthly Revenue vs. Expenses'
                : 'Cumulative Net Cash Flow'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {chartMode === 'monthly'
                ? 'Monthly inflows, outflows, and net cash flow (interbank transfers excluded)'
                : 'Running net surplus or deficit accumulated across the selected timeframe'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {chartMode === 'monthly' && (
              <div className="hidden md:flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                  Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                  Expenses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-slate-900 inline-block" />
                  Net Flow
                </span>
              </div>
            )}

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setChartMode('monthly')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  chartMode === 'monthly'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly Comparison
              </button>
              <button
                type="button"
                onClick={() => setChartMode('cumulative')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  chartMode === 'cumulative'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cumulative Net
              </button>
            </div>
          </div>
        </div>

        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'monthly' ? (
              <ComposedChart
                data={monthlyMetrics}
                margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: '#64748b', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) =>
                    formatCurrency(Number(v), currency, { compact: true })
                  }
                  tick={{ fill: '#64748b', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(241, 245, 249, 0.7)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as MonthlyMetric;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg shadow-md p-3.5 text-xs min-w-[220px]">
                        <p className="font-semibold text-slate-900 pb-2 mb-2 border-b border-slate-100">
                          {row.label}
                        </p>
                        <div className="space-y-1.5 font-mono tabular-nums">
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500 font-sans">Revenue</span>
                            <span className="text-teal-700 font-medium">
                              {formatCurrency(row.revenue, currency)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500 font-sans">Expenses</span>
                            <span className="text-slate-700 font-medium">
                              {formatCurrency(row.expenses, currency)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4 pt-1.5 border-t border-slate-100">
                            <span className="text-slate-600 font-sans font-medium">
                              Net Cash Flow
                            </span>
                            <span
                              className={`font-semibold ${
                                row.net >= 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {formatCurrency(row.net, currency, { showSign: true })}
                            </span>
                          </div>
                          {row.transfers > 0 && (
                            <div className="flex justify-between gap-4 text-[11px] text-slate-500">
                              <span className="font-sans">Transfers (excl.)</span>
                              <span>{formatCurrency(row.transfers, currency)}</span>
                            </div>
                          )}
                          {row.revenue > 0 && (
                            <div className="flex justify-between gap-4 text-[11px] text-slate-500">
                              <span className="font-sans">Savings Rate</span>
                              <span>{formatPercent(row.savingsRate)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="Net Flow"
                  stroke="#0f172a"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#0f172a', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#0f766e', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </ComposedChart>
            ) : (
              <AreaChart
                data={monthlyMetrics}
                margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="cumulativeNetFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f766e" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0f766e" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: '#64748b', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) =>
                    formatCurrency(Number(v), currency, { compact: true })
                  }
                  tick={{ fill: '#64748b', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as MonthlyMetric;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg shadow-md p-3.5 text-xs min-w-[210px]">
                        <p className="font-semibold text-slate-900 pb-2 mb-2 border-b border-slate-100">
                          {row.label}
                        </p>
                        <div className="space-y-1.5 font-mono tabular-nums">
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500 font-sans">Month Net</span>
                            <span
                              className={row.net >= 0 ? 'text-emerald-700' : 'text-red-700'}
                            >
                              {formatCurrency(row.net, currency, { showSign: true })}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4 pt-1.5 border-t border-slate-100">
                            <span className="text-slate-700 font-sans font-medium">
                              Cumulative Net
                            </span>
                            <span className="font-semibold text-slate-900">
                              {formatCurrency(row.cumulativeNet, currency, {
                                showSign: true,
                              })}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeNet"
                  stroke="#0f766e"
                  strokeWidth={2}
                  fill="url(#cumulativeNetFill)"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Secondary Analytical Split: Expense Breakdown + Latest Entries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Top Expense Categories */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Expense Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Share of total spending across categories
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateToCategories}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
              >
                All categories
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {topExpenses.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No expenses recorded in this timeframe.
              </p>
            ) : (
              <div className="space-y-4">
                {topExpenses.map((cat) => (
                  <div key={cat.category}>
                    <div className="flex items-baseline justify-between gap-4 text-sm mb-1.5">
                      <div className="min-w-0 flex items-baseline gap-2">
                        <span className="font-medium text-slate-900 truncate">
                          {cat.category}
                        </span>
                        <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                          {cat.count} {cat.count === 1 ? 'entry' : 'entries'}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-3 shrink-0 font-mono tabular-nums">
                        <span className="text-xs text-slate-500">
                          {formatPercent(cat.share)}
                        </span>
                        <span className="text-sm font-medium text-slate-900">
                          {formatCurrency(cat.total, currency)}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-700 rounded-full"
                        style={{ width: `${Math.max(cat.share, 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Recent Transactions */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 pb-4 mb-2 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Recent Transactions
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest rows synced from your spreadsheet
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateToTransactions}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
              >
                Full ledger
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <ul className="divide-y divide-slate-100">
              {recentEntries.map((tx) => {
                const isIncomingTransferForSelected =
                  tx.type === 'transfer' &&
                  selectedAccount !== 'all' &&
                  normalizeAccountKey(tx.toAccount) ===
                    normalizeAccountKey(selectedAccount);
                const isOutgoingTransferForSelected =
                  tx.type === 'transfer' &&
                  selectedAccount !== 'all' &&
                  normalizeAccountKey(tx.account) ===
                    normalizeAccountKey(selectedAccount);

                const amountDisplay =
                  tx.type === 'revenue'
                    ? `+${formatCurrency(tx.amount, currency)}`
                    : tx.type === 'expense'
                      ? `-${formatCurrency(tx.amount, currency)}`
                      : isIncomingTransferForSelected
                        ? `+${formatCurrency(tx.amount, currency)}`
                        : isOutgoingTransferForSelected
                          ? `-${formatCurrency(tx.amount, currency)}`
                          : formatCurrency(tx.amount, currency);

                const amountClass =
                  tx.type === 'revenue'
                    ? 'text-emerald-700'
                    : tx.type === 'transfer'
                      ? 'text-teal-700'
                      : 'text-slate-900';

                return (
                  <li
                    key={tx.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {tx.description}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        <span>
                          {tx.type === 'transfer'
                            ? `${tx.account} → ${tx.toAccount || 'Bank'}`
                            : tx.category}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {formatDisplayDate(tx.date)}
                        </span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-mono tabular-nums font-medium ${amountClass}`}
                      >
                        {amountDisplay}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {tx.type === 'transfer' ? 'Transfer' : `Row ${tx.rowNumber}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
};
