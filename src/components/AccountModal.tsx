import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BankAccount, BankAccountDraft, CurrencyCode } from '../types/finance';
import { ACCOUNT_TYPES } from '../services/sheets';
import { CURRENCY_OPTIONS } from '../utils/analytics';

interface AccountModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialAccount?: BankAccount | null;
  currency: CurrencyCode;
  spreadsheetTitle: string;
  hasAccountsTab: boolean;
  onClose: () => void;
  onReviewSubmit: (draft: BankAccountDraft, editingAccount?: BankAccount) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  mode,
  initialAccount,
  currency,
  spreadsheetTitle,
  hasAccountsTab,
  onClose,
  onReviewSubmit,
}) => {
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [accountType, setAccountType] = useState('Checking');
  const [openingBalanceInput, setOpeningBalanceInput] = useState('0.00');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError(null);
    if (initialAccount) {
      setName(initialAccount.name);
      setInstitution(initialAccount.institution);
      setAccountType(initialAccount.accountType || 'Checking');
      setOpeningBalanceInput(initialAccount.openingBalance.toFixed(2));
      setNotes(initialAccount.notes);
    } else {
      setName('');
      setInstitution('');
      setAccountType('Checking');
      setOpeningBalanceInput('0.00');
      setNotes('');
    }
  }, [isOpen, initialAccount]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currencySymbol =
    CURRENCY_OPTIONS.find((c) => c.code === currency)?.symbol ?? '$';

  const isEditingTrackedRow =
    mode === 'edit' && Boolean(initialAccount?.isTrackedInSheet);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!name.trim()) {
      setValidationError('Enter an account name (e.g. GTBank Checking or Chase Savings).');
      return;
    }

    const parsedBalance = Number.parseFloat(openingBalanceInput || '0');
    if (Number.isNaN(parsedBalance)) {
      setValidationError('Enter a valid numeric opening balance (negative allowed for credit cards).');
      return;
    }

    onReviewSubmit(
      {
        name: name.trim(),
        institution: institution.trim(),
        accountType: accountType.trim() || 'Checking',
        openingBalance: Number(parsedBalance.toFixed(2)),
        notes: notes.trim(),
      },
      isEditingTrackedRow && initialAccount ? initialAccount : undefined
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="account-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              {isEditingTrackedRow
                ? `Edit Bank Account (Row ${initialAccount?.rowNumber})`
                : initialAccount
                  ? `Track "${initialAccount.name}" in Sheet`
                  : 'Add Bank Account'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {hasAccountsTab
                ? `Target: ${spreadsheetTitle} / Accounts`
                : `Creates Accounts tab in ${spreadsheetTitle}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bank account form"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {validationError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800"
            >
              {validationError}
            </div>
          )}

          <div>
            <label
              htmlFor="acc-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Account Name
            </label>
            <input
              id="acc-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. GTBank Main, Chase Checking, Kuda Savings"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="acc-institution"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Bank / Institution
              </label>
              <input
                id="acc-institution"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g. Guaranty Trust Bank"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="acc-type"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Account Type
              </label>
              <select
                id="acc-type"
                value={accountType}
                onChange={(e) => setAccountType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="acc-opening-balance"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Opening Balance ({currency})
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-400">
                {currencySymbol}
              </span>
              <input
                id="acc-opening-balance"
                type="number"
                step="0.01"
                value={openingBalanceInput}
                onChange={(e) => setOpeningBalanceInput(e.target.value)}
                placeholder="0.00"
                className="w-full pl-8 pr-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Starting balance before the transactions recorded in your sheet. Use a
              negative number for credit card debt.
            </p>
          </div>

          <div>
            <label
              htmlFor="acc-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notes (Optional)
            </label>
            <input
              id="acc-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Last 4 digits, interest rate, or account purpose"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              You will review before saving to Google Sheets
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
                {isEditingTrackedRow ? 'Review Changes' : 'Review & Save Account'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
