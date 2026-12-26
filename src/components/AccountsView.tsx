import React from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AccountSummary,
  BankAccount,
  CurrencyCode,
  Transaction,
} from '../types/finance';
import { formatCurrency, formatDisplayDate } from '../utils/analytics';

interface AccountsViewProps {
  isLoading: boolean;
  hasAccountsTab: boolean;
  accountSummaries: AccountSummary[];
  allTransactions: Transaction[];
  currency: CurrencyCode;
  onRequestCreateAccountsTab: () => void;
  onOpenAddAccountModal: () => void;
  onOpenEditAccountModal: (account: BankAccount) => void;
  onRequestDeleteAccount: (account: BankAccount) => void;
  onOpenTransferModal: (fromAccountName?: string) => void;
  onViewAccountLedger: (accountName: string) => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  isLoading,
  hasAccountsTab,
  accountSummaries,
  allTransactions,
  currency,
  onRequestCreateAccountsTab,
  onOpenAddAccountModal,
  onOpenEditAccountModal,
  onRequestDeleteAccount,
  onOpenTransferModal,
  onViewAccountLedger,
}) => {
  const totalBalance = accountSummaries.reduce(
    (sum, item) => sum + item.currentBalance,
    0
  );
  const totalOpeningBalance = accountSummaries.reduce(
    (sum, item) => sum + item.account.openingBalance,
    0
  );
  const totalTransfersVolume = allTransactions
    .filter((tx) => tx.type === 'transfer')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const transferTransactions = [...allTransactions]
    .filter((tx) => tx.type === 'transfer')
    .sort((a, b) =>
      a.date === b.date ? b.rowNumber - a.rowNumber : b.date.localeCompare(a.date)
    );
  const netOperatingCashFlow =
    allTransactions
      .filter((tx) => tx.type === 'revenue')
      .reduce((sum, tx) => sum + tx.amount, 0) -
    allTransactions
      .filter((tx) => tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading bank accounts">
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-6 space-y-3">
              <div className="h-3.5 w-24 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-8 w-36 bg-slate-200/70 rounded animate-pulse" />
              <div className="h-3 w-32 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl h-64 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Bank Accounts &amp; Interbank Transfers
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live balances per bank account. Interbank transfers update source and
            destination balances without inflating revenue or expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenTransferModal()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-teal-700" />
            Log Interbank Transfer
          </button>

          <button
            type="button"
            onClick={onOpenAddAccountModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Bank Account
          </button>
        </div>
      </div>

      {/* Optional Setup Callout when Existing Sheet Doesn't Have an Accounts Tab Yet */}
      {!hasAccountsTab && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">
              Enable dedicated Accounts tab in Google Sheets
            </p>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl">
              Your spreadsheet does not have an{' '}
              <span className="font-mono text-slate-800">Accounts</span> tab yet. Add it
              to save bank institutions, account types, and opening balances directly in
              your sheet—or click Add Bank Account to create it automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequestCreateAccountsTab}
            className="px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Create Accounts Tab
          </button>
        </div>
      )}

      {/* 4-Column Accounts KPI Strip */}
      <section
        aria-label="Multi-account balance summary"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Total Combined Balance
          </span>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
              totalBalance >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatCurrency(totalBalance, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            Opening {formatCurrency(totalOpeningBalance, currency)}
          </p>
        </div>

        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Bank Accounts
          </span>
          <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
            {accountSummaries.length}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            {accountSummaries.filter((a) => a.account.isTrackedInSheet).length} saved in
            Accounts tab
          </p>
        </div>

        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Interbank Transfers
          </span>
          <p className="text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
            {formatCurrency(totalTransfersVolume, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {transferTransactions.length}{' '}
            {transferTransactions.length === 1 ? 'transfer' : 'transfers'} · excluded from
            income/spend
          </p>
        </div>

        <div className="p-6">
          <span className="text-xs font-medium text-slate-500 block mb-2">
            Net Operating Cash Flow
          </span>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${
              netOperatingCashFlow >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatCurrency(netOperatingCashFlow, currency, { showSign: true })}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            All-time Revenue minus Expenses
          </p>
        </div>
      </section>

      {/* Bank Accounts Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900">
              Account Balances &amp; Cash Movement
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Live balance = Opening + Revenue − Expenses + Transfers In − Transfers Out
          </span>
        </div>

        {accountSummaries.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">
              No bank accounts added yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-5">
              Add your checking, savings, business, or wallet accounts with their opening
              balances so Ledgerline can track live balances across all your banks.
            </p>
            <button
              type="button"
              onClick={onOpenAddAccountModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Bank Account
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-3">Account</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Opening</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Revenue</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Expenses</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    Net Transfers
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    Live Balance
                  </th>
                  <th className="py-2.5 pl-3 pr-6 text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {accountSummaries.map((item) => {
                  const { account } = item;
                  return (
                    <tr
                      key={account.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3">
                        <p className="text-sm font-semibold text-slate-900">
                          {account.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {[
                            account.institution || null,
                            account.accountType,
                            account.isTrackedInSheet
                              ? `Row ${account.rowNumber}`
                              : 'From ledger (no opening balance set)',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatCurrency(account.openingBalance, currency)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-emerald-700 whitespace-nowrap">
                        {item.totalRevenue > 0
                          ? `+${formatCurrency(item.totalRevenue, currency)}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {item.totalExpenses > 0
                          ? `-${formatCurrency(item.totalExpenses, currency)}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        {item.transfersIn === 0 && item.transfersOut === 0 ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <div>
                            <span
                              className={
                                item.netTransfers >= 0
                                  ? 'text-teal-700 font-medium'
                                  : 'text-slate-700 font-medium'
                              }
                            >
                              {formatCurrency(item.netTransfers, currency, {
                                showSign: true,
                              })}
                            </span>
                            <p className="text-[11px] text-slate-400">
                              +{formatCurrency(item.transfersIn, currency, { compact: true })}{' '}
                              / -
                              {formatCurrency(item.transfersOut, currency, {
                                compact: true,
                              })}
                            </p>
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums text-sm font-semibold whitespace-nowrap ${
                          item.currentBalance >= 0 ? 'text-slate-900' : 'text-red-700'
                        }`}
                      >
                        {formatCurrency(item.currentBalance, currency)}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenTransferModal(account.name)}
                            title={`Transfer from ${account.name}`}
                            className="px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            Transfer
                          </button>
                          <button
                            type="button"
                            onClick={() => onViewAccountLedger(account.name)}
                            title={`View transactions for ${account.name}`}
                            className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            Ledger
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditAccountModal(account)}
                            aria-label={`Edit ${account.name}`}
                            title={
                              account.isTrackedInSheet
                                ? `Edit ${account.name}`
                                : `Set opening balance for ${account.name}`
                            }
                            className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {account.isTrackedInSheet && (
                            <button
                              type="button"
                              onClick={() => onRequestDeleteAccount(account)}
                              aria-label={`Delete ${account.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Interbank Transfers Audit Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Interbank Transfers
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {transferTransactions.length} total
          </span>
        </div>

        {transferTransactions.length === 0 ? (
          <div className="py-10 px-6 text-center">
            <p className="text-sm text-slate-600 mb-1">
              No interbank transfers logged yet
            </p>
            <p className="text-xs text-slate-500 mb-4">
              Move money between your own bank accounts cleanly without counting it as
              spending or income.
            </p>
            <button
              type="button"
              onClick={() => onOpenTransferModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Log First Transfer
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-3">Date</th>
                  <th className="py-2.5 px-3">Route</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {transferTransactions.slice(0, 10).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pl-6 pr-3 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatDisplayDate(tx.date)}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-800 whitespace-nowrap">
                      <span className="font-medium">{tx.account}</span>
                      <ArrowRight className="w-3 h-3 inline mx-2 text-slate-400" />
                      <span className="font-medium text-teal-700">
                        {tx.toAccount || 'Destination not set'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 max-w-xs truncate">
                      {tx.description}
                      {tx.notes ? ` · ${tx.notes}` : ''}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums text-sm font-medium text-slate-900 whitespace-nowrap">
                      {formatCurrency(tx.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
