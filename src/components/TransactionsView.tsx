import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { CurrencyCode, Transaction, TransactionType } from '../types/finance';
import {
  exportTransactionsToCsv,
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  normalizeAccountKey,
} from '../utils/analytics';

interface TransactionsViewProps {
  isLoading: boolean;
  transactions: Transaction[];
  availableAccounts: string[];
  selectedAccountFilter: string;
  currency: CurrencyCode;
  sheetTitle: string;
  onSelectedAccountFilterChange: (account: string) => void;
  onOpenLogModal: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onRequestDeleteTransaction: (tx: Transaction) => void;
}

type SortField = 'date' | 'amount' | 'category' | 'rowNumber';
type SortDirection = 'asc' | 'desc';

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  isLoading,
  transactions,
  availableAccounts,
  selectedAccountFilter,
  currency,
  sheetTitle,
  onSelectedAccountFilterChange,
  onOpenLogModal,
  onEditTransaction,
  onRequestDeleteTransaction,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const categories = useMemo(() => {
    return Array.from(new Set(transactions.map((t) => t.category))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [transactions]);

  const months = useMemo(() => {
    return Array.from(new Set(transactions.map((t) => t.date.slice(0, 7)))).sort(
      (a, b) => b.localeCompare(a)
    );
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const accKey =
      selectedAccountFilter !== 'all'
        ? normalizeAccountKey(selectedAccountFilter)
        : '';

    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (monthFilter !== 'all' && !tx.date.startsWith(monthFilter)) return false;
      if (accKey) {
        const matchesFrom = normalizeAccountKey(tx.account) === accKey;
        const matchesTo =
          tx.type === 'transfer' && normalizeAccountKey(tx.toAccount) === accKey;
        if (!matchesFrom && !matchesTo) return false;
      }
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.account} ${tx.toAccount} ${tx.notes} ${tx.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date) || a.rowNumber - b.rowNumber;
      } else if (sortField === 'amount') {
        const aVal =
          a.type === 'revenue'
            ? a.amount
            : a.type === 'expense'
              ? -a.amount
              : a.amount;
        const bVal =
          b.type === 'revenue'
            ? b.amount
            : b.type === 'expense'
              ? -b.amount
              : b.amount;
        cmp = aVal - bVal;
      } else if (sortField === 'category') {
        cmp = a.category.localeCompare(b.category);
      } else {
        cmp = a.rowNumber - b.rowNumber;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    transactions,
    searchQuery,
    typeFilter,
    categoryFilter,
    monthFilter,
    selectedAccountFilter,
    sortField,
    sortDir,
  ]);

  const filteredSummary = useMemo(() => {
    let rev = 0;
    let exp = 0;
    let transfers = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'revenue') rev += tx.amount;
      else if (tx.type === 'expense') exp += tx.amount;
      else if (tx.type === 'transfer') transfers += tx.amount;
    }
    return { revenue: rev, expenses: exp, transfers, net: rev - exp };
  }, [filteredTransactions]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 inline ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 inline ml-1" />
    );
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    monthFilter !== 'all' ||
    selectedAccountFilter !== 'all';

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex gap-3">
          <div className="h-9 flex-1 max-w-xs bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-9 w-48 bg-slate-100 rounded-lg animate-pulse" />
        </div>
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="px-6 py-3 flex items-center justify-between gap-4">
              <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-56 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-28 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search description, bank, category..."
              aria-label="Search transactions"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
            {(['all', 'revenue', 'expense', 'transfer'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <select
            value={selectedAccountFilter}
            onChange={(e) => onSelectedAccountFilterChange(e.target.value)}
            aria-label="Filter by bank account"
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
          >
            <option value="all">All bank accounts</option>
            {availableAccounts.map((acc) => (
              <option key={acc} value={acc}>
                {acc}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
          >
            <option value="all">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m).label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('all');
                setCategoryFilter('all');
                setMonthFilter('all');
                onSelectedAccountFilterChange('all');
              }}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
            >
              Reset filters
            </button>
          )}
          <button
            type="button"
            disabled={filteredTransactions.length === 0}
            onClick={() =>
              exportTransactionsToCsv(
                filteredTransactions,
                sheetTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Inline Filtered Totals Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-1 text-xs text-slate-500">
        <span className="font-mono tabular-nums">
          Showing {filteredTransactions.length} of {transactions.length} rows
        </span>
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span>
            Revenue:{' '}
            <strong className="text-emerald-700 font-medium">
              {formatCurrency(filteredSummary.revenue, currency)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            Expenses:{' '}
            <strong className="text-slate-800 font-medium">
              {formatCurrency(filteredSummary.expenses, currency)}
            </strong>
          </span>
          {filteredSummary.transfers > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                Transfers:{' '}
                <strong className="text-teal-700 font-medium">
                  {formatCurrency(filteredSummary.transfers, currency)}
                </strong>
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            Net:{' '}
            <strong
              className={`font-medium ${
                filteredSummary.net >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatCurrency(filteredSummary.net, currency, { showSign: true })}
            </strong>
          </span>
        </div>
      </div>

      {/* High-Density Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">
              {transactions.length === 0
                ? 'No transactions in this sheet yet'
                : 'No transactions match your current filters'}
            </p>
            <p className="text-xs text-slate-500 mb-5">
              {transactions.length === 0
                ? 'Log your first transaction or interbank transfer to write a new row directly to Google Sheets.'
                : 'Adjust your search query or reset filters to see all rows.'}
            </p>
            {transactions.length === 0 ? (
              <button
                type="button"
                onClick={onOpenLogModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Log First Transaction
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTypeFilter('all');
                  setCategoryFilter('all');
                  setMonthFilter('all');
                  onSelectedAccountFilterChange('all');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('rowNumber')}
                      className="hover:text-slate-900 cursor-pointer"
                    >
                      Row{renderSortIcon('rowNumber')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="hover:text-slate-900 cursor-pointer"
                    >
                      Date{renderSortIcon('date')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Type</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="hover:text-slate-900 cursor-pointer"
                    >
                      Category{renderSortIcon('category')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Bank Account</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="hover:text-slate-900 cursor-pointer"
                    >
                      Amount{renderSortIcon('amount')}
                    </button>
                  </th>
                  <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((tx) => {
                  const isIncomingTransferForBank =
                    tx.type === 'transfer' &&
                    selectedAccountFilter !== 'all' &&
                    normalizeAccountKey(tx.toAccount) ===
                      normalizeAccountKey(selectedAccountFilter);
                  const isOutgoingTransferForBank =
                    tx.type === 'transfer' &&
                    selectedAccountFilter !== 'all' &&
                    normalizeAccountKey(tx.account) ===
                      normalizeAccountKey(selectedAccountFilter);

                  const amountPrefix =
                    tx.type === 'revenue'
                      ? '+'
                      : tx.type === 'expense'
                        ? '-'
                        : isIncomingTransferForBank
                          ? '+'
                          : isOutgoingTransferForBank
                            ? '-'
                            : '';

                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      <td className="py-2.5 pl-5 pr-3 text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        #{tx.rowNumber}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            tx.type === 'revenue'
                              ? 'text-emerald-700'
                              : tx.type === 'transfer'
                                ? 'text-teal-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {tx.type === 'revenue'
                            ? 'Revenue'
                            : tx.type === 'transfer'
                              ? isIncomingTransferForBank
                                ? 'Transfer In'
                                : isOutgoingTransferForBank
                                  ? 'Transfer Out'
                                  : 'Transfer'
                              : 'Expense'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        <p className="text-sm text-slate-900 truncate">
                          {tx.description}
                        </p>
                        {tx.notes && (
                          <p className="text-xs text-slate-400 truncate">{tx.notes}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {tx.type === 'transfer' ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span>{tx.account}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="text-teal-800 font-medium">
                              {tx.toAccount || '—'}
                            </span>
                          </span>
                        ) : (
                          tx.account
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums text-sm font-medium whitespace-nowrap ${
                          tx.type === 'revenue'
                            ? 'text-emerald-700'
                            : tx.type === 'transfer'
                              ? 'text-teal-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {amountPrefix}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`Edit row ${tx.rowNumber}: ${tx.description}`}
                            className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteTransaction(tx)}
                            aria-label={`Delete row ${tx.rowNumber}: ${tx.description}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
