import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  Compass,
  Eye,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { CurrencyCode } from '../types/finance';
import {
  CURRENCY_OPTIONS,
  formatCurrency,
  formatPercent,
  normalizeAccountKey,
} from '../utils/analytics';
import {
  AdvisorRules,
  BufferStatus,
  CashAdvisorReport,
  DEFAULT_ADVISOR_RULES,
  RecommendationSeverity,
  TransferPrefill,
  computeNextDepositSplit,
} from '../utils/cashAdvisor';

interface CashAdvisorViewProps {
  isLoading: boolean;
  report: CashAdvisorReport;
  rules: AdvisorRules;
  currency: CurrencyCode;
  hasTransactions: boolean;
  onUpdateRules: (next: AdvisorRules) => void;
  onResetRules: () => void;
  onPrepareTransfer: (prefill: TransferPrefill) => void;
  onNavigateToAccounts: () => void;
  onNavigateToTransactions: () => void;
  onOpenLogModal: () => void;
}

const BUFFER_OPTIONS = [1, 1.5, 2, 3];
const RUNWAY_OPTIONS = [3, 6, 9, 12];
const SAVINGS_RATE_OPTIONS = [10, 15, 20, 30, 40];

function getSeverityMeta(severity: RecommendationSeverity): {
  label: string;
  textClass: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  switch (severity) {
    case 'action':
      return {
        label: 'Action Needed',
        textClass: 'text-red-700',
        icon: AlertTriangle,
      };
    case 'opportunity':
      return {
        label: 'Opportunity',
        textClass: 'text-teal-700',
        icon: ArrowLeftRight,
      };
    case 'watch':
      return {
        label: 'Watch',
        textClass: 'text-amber-700',
        icon: Eye,
      };
    case 'healthy':
      return {
        label: 'On Track',
        textClass: 'text-emerald-700',
        icon: CheckCircle2,
      };
  }
}

function getBufferStatusMeta(status: BufferStatus): {
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'low':
      return { label: 'Low Buffer', textClass: 'text-red-700 font-medium' };
    case 'excess':
      return { label: 'Excess Cash', textClass: 'text-teal-700 font-medium' };
    case 'debt':
      return { label: 'Balance Owed', textClass: 'text-amber-700 font-medium' };
    case 'reserve':
      return { label: 'Reserve', textClass: 'text-slate-700 font-medium' };
    case 'healthy':
      return { label: 'On Target', textClass: 'text-emerald-700 font-medium' };
  }
}

export const CashAdvisorView: React.FC<CashAdvisorViewProps> = ({
  isLoading,
  report,
  rules,
  currency,
  hasTransactions,
  onUpdateRules,
  onResetRules,
  onPrepareTransfer,
  onNavigateToAccounts,
  onNavigateToTransactions,
  onOpenLogModal,
}) => {
  const [depositInput, setDepositInput] = useState<string>('');

  const currencySymbol =
    CURRENCY_OPTIONS.find((c) => c.code === currency)?.symbol ?? '$';

  const isDefaultRules =
    rules.checkingBufferMonths === DEFAULT_ADVISOR_RULES.checkingBufferMonths &&
    rules.runwayTargetMonths === DEFAULT_ADVISOR_RULES.runwayTargetMonths &&
    rules.targetSavingsRate === DEFAULT_ADVISOR_RULES.targetSavingsRate;

  const parsedDeposit = useMemo(() => {
    const val = Number.parseFloat(depositInput);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [depositInput]);

  const depositSplitLines = useMemo(
    () => computeNextDepositSplit(parsedDeposit, report, rules),
    [parsedDeposit, report, rules]
  );

  const transferReadyCount = useMemo(
    () => report.recommendations.filter((r) => Boolean(r.transferPrefill)).length,
    [report.recommendations]
  );

  const actionableCount = useMemo(
    () =>
      report.recommendations.filter(
        (r) => r.severity === 'action' || r.severity === 'opportunity'
      ).length,
    [report.recommendations]
  );

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading cash advisor">
        <div className="bg-white border border-slate-200 rounded-xl h-16 animate-pulse" />
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-6 space-y-3">
              <div className="h-3.5 w-24 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-8 w-32 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-3 w-36 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl h-72 animate-pulse" />
      </div>
    );
  }

  if (!hasTransactions) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto my-6">
        <Compass className="w-8 h-8 text-teal-700 mx-auto mb-3" />
        <h1 className="text-lg font-semibold text-slate-900 mb-2">
          Cash Movement Advisor needs ledger history
        </h1>
        <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed mb-6">
          Once you log transactions and bank accounts in your connected Google Sheet,
          Ledgerline calculates per-bank spending buffers, emergency runway, idle-cash
          sweeps, and payday splits using transparent financial formulas.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenLogModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Log First Transaction
          </button>
          <button
            type="button"
            onClick={onNavigateToAccounts}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5 text-slate-500" />
            Configure Bank Accounts
          </button>
        </div>
      </div>
    );
  }

  const runwayMet =
    report.runwayMonths !== null && report.runwayMonths >= rules.runwayTargetMonths;

  return (
    <div className="space-y-6">
      {/* Header & Rule Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Formula-Based Cash Movement Advisor
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Deterministic cash allocation rules computed across all bank accounts and{' '}
            {report.activeMonthsCount}{' '}
            {report.activeMonthsCount === 1 ? 'month' : 'months'} of Google Sheets history.
          </p>
        </div>

        {!isDefaultRules && (
          <button
            type="button"
            onClick={onResetRules}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Rule Defaults
          </button>
        )}
      </div>

      {/* Formula Rule Controls */}
      <section
        aria-label="Formula parameters"
        className="bg-white border border-slate-200 rounded-xl px-5 py-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 shrink-0">
            <SlidersHorizontal className="w-4 h-4 text-teal-700" />
            <span>Formula Targets</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* Checking Buffer Multiplier */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 whitespace-nowrap">
                Checking Buffer
              </span>
              <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                {BUFFER_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onUpdateRules({ ...rules, checkingBufferMonths: opt })
                    }
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                      rules.checkingBufferMonths === opt
                        ? 'bg-white text-teal-800 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt}×
                  </button>
                ))}
              </div>
            </div>

            {/* Emergency Runway Goal */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 whitespace-nowrap">
                Runway Goal
              </span>
              <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                {RUNWAY_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onUpdateRules({ ...rules, runwayTargetMonths: opt })
                    }
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                      rules.runwayTargetMonths === opt
                        ? 'bg-white text-teal-800 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt}m
                  </button>
                ))}
              </div>
            </div>

            {/* Target Savings Rate */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 whitespace-nowrap">
                Savings Target
              </span>
              <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                {SAVINGS_RATE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onUpdateRules({ ...rules, targetSavingsRate: opt })
                    }
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                      rules.targetSavingsRate === opt
                        ? 'bg-white text-teal-800 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt}%
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Cash Health KPI Strip */}
      <section
        aria-label="Cash health summary"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Liquid Runway
          </span>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
              report.runwayMonths === null
                ? 'text-slate-900'
                : runwayMet
                  ? 'text-slate-900'
                  : report.runwayMonths < 2
                    ? 'text-red-700'
                    : 'text-amber-700'
            }`}
          >
            {report.runwayMonths !== null
              ? `${report.runwayMonths.toFixed(1)} mo`
              : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {report.runwayMonths !== null ? (
              <>
                Goal {rules.runwayTargetMonths} mo ·{' '}
                <span className={runwayMet ? 'text-emerald-700' : 'text-amber-700'}>
                  {runwayMet ? 'On Target' : 'Below Goal'}
                </span>
              </>
            ) : (
              <>Liquid {formatCurrency(report.totalLiquidBalance, currency)}</>
            )}
          </p>
        </div>

        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Monthly Burn Rate
          </span>
          <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
            {formatCurrency(report.avgMonthlyBurn, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Avg Net{' '}
            <span
              className={
                report.avgMonthlyNet >= 0 ? 'text-emerald-700' : 'text-red-700'
              }
            >
              {formatCurrency(report.avgMonthlyNet, currency, { showSign: true })}
            </span>
            /mo
          </p>
        </div>

        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Suggested Cash Moves
          </span>
          <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
            {formatCurrency(report.totalSuggestedMoves, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {transferReadyCount}{' '}
            {transferReadyCount === 1 ? 'ready transfer' : 'ready transfers'} ·{' '}
            {actionableCount} {actionableCount === 1 ? 'priority' : 'priorities'}
          </p>
        </div>

        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Transfer &amp; Fee Drag
          </span>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
              report.totalBankFees > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {formatCurrency(report.totalBankFees, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {report.transferCount}{' '}
            {report.transferCount === 1 ? 'transfer' : 'transfers'} ·{' '}
            {report.monthlyTransferFrequency.toFixed(1)}/mo
          </p>
        </div>
      </section>

      {/* Prioritized Formula Recommendations */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Recommended Cash Movements
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Savings Rate {formatPercent(report.actualSavingsRate)} vs{' '}
            {rules.targetSavingsRate}% target
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {report.recommendations.map((rec) => {
            const meta = getSeverityMeta(rec.severity);
            const SeverityIcon = meta.icon;

            return (
              <div
                key={rec.id}
                className="px-6 py-5 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-medium ${meta.textClass}`}
                    >
                      <SeverityIcon className="w-3.5 h-3.5 shrink-0" />
                      {meta.label}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-500 font-medium">
                      {rec.categoryLabel}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900">
                    {rec.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                    {rec.summary}
                  </p>

                  <p className="text-[11px] font-mono tabular-nums text-slate-500 pt-1">
                    Formula: {rec.formulaDetail}
                  </p>
                </div>

                <div className="flex md:flex-col items-center md:items-end justify-between md:justify-start gap-3 shrink-0">
                  {typeof rec.impactAmount === 'number' && rec.impactAmount > 0 && (
                    <span className="text-base font-semibold font-mono tabular-nums text-slate-900">
                      {formatCurrency(rec.impactAmount, currency)}
                    </span>
                  )}

                  {rec.transferPrefill ? (
                    <button
                      type="button"
                      onClick={() => onPrepareTransfer(rec.transferPrefill!)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      Prepare Transfer
                    </button>
                  ) : rec.actionNavigateTo === 'accounts' ? (
                    <button
                      type="button"
                      onClick={onNavigateToAccounts}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {rec.actionNavigateLabel ?? 'Open Bank Accounts'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : rec.actionNavigateTo === 'transactions' ? (
                    <button
                      type="button"
                      onClick={onNavigateToTransactions}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {rec.actionNavigateLabel ?? 'View Ledger'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Next Deposit Split Calculator + Optional Spending Spikes */}
      <div
        className={`grid grid-cols-1 gap-6 ${
          report.categorySpikes.length > 0 ? 'xl:grid-cols-12' : ''
        }`}
      >
        {/* Next Deposit Split Calculator */}
        <section
          className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${
            report.categorySpikes.length > 0 ? 'xl:col-span-7' : ''
          }`}
        >
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Next Deposit Split Calculator
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Pay-yourself-first waterfall across your banks
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[200px] max-w-xs">
                <label
                  htmlFor="advisor-deposit-amount"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Upcoming Deposit or Paycheck ({currency})
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-400">
                    {currencySymbol}
                  </span>
                  <input
                    id="advisor-deposit-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={depositInput}
                    onChange={(e) => setDepositInput(e.target.value)}
                    placeholder="Enter deposit amount"
                    className="w-full pl-8 pr-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              {report.avgMonthlyRevenue > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDepositInput(report.avgMonthlyRevenue.toFixed(2))
                  }
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap font-mono tabular-nums cursor-pointer"
                >
                  Use Avg Monthly Revenue (
                  {formatCurrency(report.avgMonthlyRevenue, currency)})
                </button>
              )}
            </div>

            {parsedDeposit <= 0 ? (
              <p className="text-xs text-slate-500">
                Enter an incoming paycheck or client payout above to calculate how to
                split it across your savings reserve, low-buffer checking accounts,
                credit balances, and daily operating account.
              </p>
            ) : depositSplitLines.length === 0 ? (
              <p className="text-xs text-slate-500">
                Add at least one bank account in Bank Accounts to calculate deposit
                routing.
              </p>
            ) : (
              <div className="overflow-x-auto -mx-6">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-y border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 pl-6 pr-3">Destination Bank</th>
                      <th className="py-2.5 px-3">Formula Rule</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        Share
                      </th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        Amount
                      </th>
                      <th className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {depositSplitLines.map((line) => {
                      const canTransferFromPrimary =
                        Boolean(report.primaryCheckingAccount) &&
                        normalizeAccountKey(report.primaryCheckingAccount!) !==
                          normalizeAccountKey(line.accountName);

                      return (
                        <tr
                          key={`${line.accountName}-${line.role}`}
                          className="hover:bg-slate-50/80"
                        >
                          <td className="py-3 pl-6 pr-3">
                            <p className="text-sm font-medium text-slate-900">
                              {line.accountName}
                            </p>
                            <p className="text-xs text-slate-500">{line.role}</p>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600">
                            {line.rationale}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {formatPercent(line.sharePercent)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 whitespace-nowrap">
                            {formatCurrency(line.amount, currency)}
                          </td>
                          <td className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                            {canTransferFromPrimary ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onPrepareTransfer({
                                    fromAccount: report.primaryCheckingAccount!,
                                    toAccount: line.accountName,
                                    amount: line.amount,
                                    description: `Deposit split (${line.role}): ${report.primaryCheckingAccount} → ${line.accountName}`,
                                  })
                                }
                                className="px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                              >
                                Transfer
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">Keep here</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-800">
                      <td className="py-2.5 pl-6 pr-3" colSpan={2}>
                        Total Allocated
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        100.0%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(parsedDeposit, currency)}
                      </td>
                      <td className="py-2.5 pl-3 pr-6" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Spending Spike Watchlist */}
        {report.categorySpikes.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden xl:col-span-5">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Category Spending Spikes
                </h2>
              </div>
              <button
                type="button"
                onClick={onNavigateToTransactions}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                Inspect Ledger
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {report.categorySpikes.map((spike) => (
                <div
                  key={spike.category}
                  className="px-6 py-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {spike.category}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {spike.latestMonthLabel}:{' '}
                      {formatCurrency(spike.latestAmount, currency)} vs{' '}
                      {formatCurrency(spike.priorAverage, currency)} avg
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <p className="text-sm font-semibold text-amber-700">
                      +{formatCurrency(spike.dollarIncrease, currency)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatPercent(spike.percentIncrease, true)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Per-Account Buffer Health Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900">
              Bank Account Buffer Health
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Target Buffer = Avg Monthly Outflow × {rules.checkingBufferMonths}
          </span>
        </div>

        {report.accountHealth.length === 0 ? (
          <div className="py-10 px-6 text-center">
            <p className="text-sm text-slate-600 mb-3">
              No bank accounts found in your ledger yet.
            </p>
            <button
              type="button"
              onClick={onNavigateToAccounts}
              className="px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
            >
              Open Bank Accounts
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-3">Account</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    Live Balance
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    Avg Outflow / mo
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    Target Buffer
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    Coverage
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                    Suggested Move
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {report.accountHealth.map((item) => {
                  const statusMeta = getBufferStatusMeta(item.status);
                  return (
                    <tr
                      key={item.accountName}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        <p className="text-sm font-semibold text-slate-900">
                          {item.accountName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {[item.institution || null, item.accountType]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums text-sm font-semibold whitespace-nowrap ${
                          item.currentBalance >= 0 ? 'text-slate-900' : 'text-red-700'
                        }`}
                      >
                        {formatCurrency(item.currentBalance, currency)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {item.avgMonthlyExpenses > 0
                          ? formatCurrency(item.avgMonthlyExpenses, currency)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {item.requiredBuffer > 0
                          ? formatCurrency(item.requiredBuffer, currency)
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {item.bufferMonthsCovered !== null
                          ? `${item.bufferMonthsCovered.toFixed(1)} mo`
                          : '—'}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-xs whitespace-nowrap ${statusMeta.textClass}`}
                      >
                        {statusMeta.label}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                        {item.transferPrefill ? (
                          <button
                            type="button"
                            onClick={() => onPrepareTransfer(item.transferPrefill!)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            Move {formatCurrency(item.transferPrefill.amount, currency)}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">
                            {item.suggestedAction}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
