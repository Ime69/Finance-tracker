import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import {
  CurrencyCode,
  Transaction,
  TransactionDraft,
  TransactionType,
} from '../types/finance';
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_REVENUE_CATEGORIES,
} from '../services/sheets';
import { CURRENCY_OPTIONS, normalizeAccountKey } from '../utils/analytics';

interface TransactionModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialTransaction?: Transaction | null;
  initialType?: TransactionType;
  initialFromAccount?: string;
  initialToAccount?: string;
  initialAmount?: number;
  initialDescription?: string;
  existingCategories: { revenue: string[]; expense: string[] };
  existingAccounts: string[];
  currency: CurrencyCode;
  sheetLabel: string;
  onClose: () => void;
  onReviewSubmit: (draft: TransactionDraft, editingTransaction?: Transaction) => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  mode,
  initialTransaction,
  initialType = 'expense',
  initialFromAccount,
  initialToAccount,
  initialAmount,
  initialDescription,
  existingCategories,
  existingAccounts,
  currency,
  sheetLabel,
  onClose,
  onReviewSubmit,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState(getTodayIso());
  const [amountInput, setAmountInput] = useState('');
  const [transferFeeInput, setTransferFeeInput] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [account, setAccount] = useState('Primary Checking');
  const [toAccount, setToAccount] = useState('');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const accountSuggestions = useMemo(() => {
    return Array.from(new Set([...existingAccounts, ...DEFAULT_ACCOUNTS]));
  }, [existingAccounts]);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    if (mode === 'edit' && initialTransaction) {
      setType(initialTransaction.type);
      setDate(initialTransaction.date);
      setAmountInput(initialTransaction.amount.toFixed(2));
      setTransferFeeInput('');
      setCategory(initialTransaction.category);
      setDescription(initialTransaction.description);
      setAccount(initialTransaction.account);
      setToAccount(initialTransaction.toAccount || '');
      setNotes(initialTransaction.notes);
    } else {
      const startType = initialType ?? 'expense';
      const defaultFrom =
        initialFromAccount || existingAccounts[0] || DEFAULT_ACCOUNTS[0];
      const defaultTo =
        initialToAccount ||
        accountSuggestions.find(
          (acc) => normalizeAccountKey(acc) !== normalizeAccountKey(defaultFrom)
        ) ||
        '';

      setType(startType);
      setDate(getTodayIso());
      setAmountInput(
        typeof initialAmount === 'number' && initialAmount > 0
          ? initialAmount.toFixed(2)
          : ''
      );
      setTransferFeeInput('');
      setCategory(startType === 'transfer' ? 'Interbank Transfer' : '');
      setDescription(initialDescription ?? '');
      setAccount(defaultFrom);
      setToAccount(startType === 'transfer' ? defaultTo : '');
      setNotes('');
    }
  }, [
    isOpen,
    mode,
    initialTransaction,
    initialType,
    initialFromAccount,
    initialToAccount,
    initialAmount,
    initialDescription,
    existingAccounts,
    accountSuggestions,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const categorySuggestions = useMemo(() => {
    if (type === 'transfer') {
      return [
        'Interbank Transfer',
        'Savings Sweep',
        'Credit Card Payment',
        'Account Rebalance',
      ];
    }
    const base =
      type === 'revenue' ? DEFAULT_REVENUE_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
    const fromSheet =
      type === 'revenue' ? existingCategories.revenue : existingCategories.expense;
    return Array.from(new Set([...fromSheet, ...base]));
  }, [type, existingCategories]);

  const currencySymbol =
    CURRENCY_OPTIONS.find((c) => c.code === currency)?.symbol ?? '$';

  if (!isOpen) return null;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setValidationError(null);
    if (nextType === 'transfer') {
      if (!category.trim()) setCategory('Interbank Transfer');
      if (!toAccount.trim()) {
        const candidate = accountSuggestions.find(
          (acc) => normalizeAccountKey(acc) !== normalizeAccountKey(account)
        );
        if (candidate) setToAccount(candidate);
      }
    } else if (category === 'Interbank Transfer') {
      setCategory('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const parsedAmount = Number.parseFloat(amountInput);
    if (!date) {
      setValidationError('Please select a transaction date.');
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setValidationError('Enter a valid amount greater than zero.');
      return;
    }
    if (!account.trim()) {
      setValidationError(
        type === 'transfer'
          ? 'Select or enter the source bank account.'
          : 'Select or enter the bank account.'
      );
      return;
    }

    let parsedFee: number | undefined;
    if (type === 'transfer') {
      if (!toAccount.trim()) {
        setValidationError('Select or enter the destination bank account.');
        return;
      }
      if (normalizeAccountKey(account) === normalizeAccountKey(toAccount)) {
        setValidationError(
          'Source and destination bank accounts must be different for an interbank transfer.'
        );
        return;
      }
      if (mode === 'create' && transferFeeInput.trim()) {
        const feeVal = Number.parseFloat(transferFeeInput);
        if (Number.isNaN(feeVal) || feeVal < 0) {
          setValidationError('Enter a valid non-negative transfer fee.');
          return;
        }
        if (feeVal > 0) {
          parsedFee = Number(feeVal.toFixed(2));
        }
      }
    } else {
      if (!category.trim()) {
        setValidationError('Enter or select a category.');
        return;
      }
      if (!description.trim()) {
        setValidationError('Enter a short description for this entry.');
        return;
      }
    }

    const finalCategory =
      category.trim() ||
      (type === 'transfer' ? 'Interbank Transfer' : 'General');
    const finalDescription =
      description.trim() ||
      (type === 'transfer'
        ? `Transfer: ${account.trim()} → ${toAccount.trim()}`
        : finalCategory);

    onReviewSubmit(
      {
        date,
        type,
        category: finalCategory,
        description: finalDescription,
        amount: Number(parsedAmount.toFixed(2)),
        account: account.trim(),
        toAccount: type === 'transfer' ? toAccount.trim() : '',
        notes: notes.trim(),
        transferFee: parsedFee,
      },
      mode === 'edit' && initialTransaction ? initialTransaction : undefined
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="tx-modal-title" className="text-base font-semibold text-slate-900">
              {mode === 'edit'
                ? `Edit Row ${initialTransaction?.rowNumber}`
                : type === 'transfer'
                  ? 'Log Interbank Transfer'
                  : 'Log Transaction to Google Sheets'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Target: {sheetLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction form"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {validationError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800"
            >
              {validationError}
            </div>
          )}

          {/* 3-Way Type Segmented Control */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Transaction Type
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  type === 'expense'
                    ? 'bg-white text-red-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('revenue')}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  type === 'revenue'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('transfer')}
                className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  type === 'transfer'
                    ? 'bg-white text-teal-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Transfer
              </button>
            </div>
            {type === 'transfer' && (
              <p className="text-[11px] text-slate-500 mt-1.5">
                Moves funds between your own bank accounts without inflating monthly
                revenue or expenses.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="tx-amount"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {type === 'transfer' ? `Transfer Amount (${currency})` : `Amount (${currency})`}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-400">
                  {currencySymbol}
                </span>
                <input
                  id="tx-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          {type === 'transfer' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                <div>
                  <label
                    htmlFor="tx-account"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    From Bank Account
                  </label>
                  <input
                    id="tx-account"
                    type="text"
                    list="ledgerline-account-options"
                    required
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    placeholder="Source account"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="hidden sm:flex items-center justify-center pb-2.5 text-slate-400">
                  <ArrowRight className="w-4 h-4" />
                </div>

                <div>
                  <label
                    htmlFor="tx-to-account"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    To Bank Account
                  </label>
                  <input
                    id="tx-to-account"
                    type="text"
                    list="ledgerline-account-options"
                    required
                    value={toAccount}
                    onChange={(e) => setToAccount(e.target.value)}
                    placeholder="Destination account"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              {mode === 'create' && (
                <div>
                  <label
                    htmlFor="tx-transfer-fee"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Bank Transfer Fee — Optional ({currency})
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-400">
                      {currencySymbol}
                    </span>
                    <input
                      id="tx-transfer-fee"
                      type="number"
                      step="0.01"
                      min="0"
                      value={transferFeeInput}
                      onChange={(e) => setTransferFeeInput(e.target.value)}
                      placeholder="0.00"
                      className="w-full pl-8 pr-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    If your bank charged a fee, Ledgerline will also log a separate Bank
                    Fees expense row on {account.trim() || 'the source account'}.
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="tx-description"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Description (Optional)
                </label>
                <input
                  id="tx-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={`Transfer: ${account.trim() || 'From'} → ${
                    toAccount.trim() || 'To'
                  }`}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="tx-category"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Category
                  </label>
                  <input
                    id="tx-category"
                    type="text"
                    list="ledgerline-category-options"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder={
                      type === 'revenue' ? 'e.g. Consulting' : 'e.g. Housing'
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tx-account"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Bank Account
                  </label>
                  <input
                    id="tx-account"
                    type="text"
                    list="ledgerline-account-options"
                    required
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    placeholder="e.g. Primary Checking"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tx-description"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Description
                </label>
                <input
                  id="tx-description"
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    type === 'revenue'
                      ? 'e.g. Monthly retainer invoice'
                      : 'e.g. Whole Foods groceries'
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
            </>
          )}

          <datalist id="ledgerline-category-options">
            {categorySuggestions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
          <datalist id="ledgerline-account-options">
            {accountSuggestions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>

          <div>
            <label
              htmlFor="tx-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notes (Optional)
            </label>
            <input
              id="tx-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reference number, memo, or bank note"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              You will review before writing to Google Sheets
            </span>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {mode === 'edit'
                  ? 'Review Changes'
                  : type === 'transfer'
                    ? 'Review Transfer'
                    : 'Review & Log'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
