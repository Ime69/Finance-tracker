import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  FilePlus2,
  FileSpreadsheet,
  Link2,
  Trash2,
} from 'lucide-react';
import { RecentSheetRecord } from '../types/finance';
import { extractSpreadsheetId } from '../services/sheets';

interface SheetConnectorProps {
  recentSheets: RecentSheetRecord[];
  isConnecting: boolean;
  error: string | null;
  onConnectSpreadsheet: (spreadsheetId: string, preferredTab?: string) => void;
  onRequestCreateSpreadsheet: (title: string) => void;
  onRemoveRecent: (spreadsheetId: string) => void;
}

export const SheetConnector: React.FC<SheetConnectorProps> = ({
  recentSheets,
  isConnecting,
  error,
  onConnectSpreadsheet,
  onRequestCreateSpreadsheet,
  onRemoveRecent,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [newSheetTitle, setNewSheetTitle] = useState('Personal Finance Ledger');

  const handleConnectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInputError(null);
    const id = extractSpreadsheetId(urlInput);
    if (!id) {
      setInputError(
        'Enter a valid Google Sheets URL (docs.google.com/spreadsheets/d/...) or spreadsheet ID.'
      );
      return;
    }
    onConnectSpreadsheet(id);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRequestCreateSpreadsheet(newSheetTitle.trim() || 'Personal Finance Ledger');
  };

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="mb-8">
        <p className="text-xs font-medium text-teal-700 mb-2">
          Google Sheets Connection
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 mb-2">
          Connect a Finance Spreadsheet
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Link an existing Google Sheet with your revenue and expense rows, or create a
          new ready-to-use ledger spreadsheet in your Google account.
        </p>
      </div>

      {(error || inputError) && (
        <div
          role="alert"
          className="mb-6 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
        >
          {inputError || error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Option 1: Connect Existing Spreadsheet */}
        <form
          onSubmit={handleConnectSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <Link2 className="w-4 h-4 text-teal-700 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                Connect Existing Sheet
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              Paste the URL or ID of any Google Sheet you can edit. Ledgerline reads your
              actual tab names and auto-detects Date, Type, Category, and Amount columns.
            </p>

            <label
              htmlFor="sheet-url-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Google Sheets URL or Spreadsheet ID
            </label>
            <input
              id="sheet-url-input"
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (inputError) setInputError(null);
              }}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              disabled={isConnecting}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Supports custom column layouts
            </span>
            <button
              type="submit"
              disabled={isConnecting || !urlInput.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isConnecting ? 'Connecting...' : 'Connect Sheet'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Option 2: Create New Finance Sheet */}
        <form
          onSubmit={handleCreateSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <FilePlus2 className="w-4 h-4 text-teal-700 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                Create New Finance Sheet
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              Start fresh with a clean spreadsheet created in your Google account with{' '}
              <span className="font-mono text-slate-800">Transactions</span> and{' '}
              <span className="font-mono text-slate-800">Accounts</span> tabs ready for
              multi-bank balances and interbank transfers.
            </p>

            <label
              htmlFor="new-sheet-title"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              New Spreadsheet Title
            </label>
            <input
              id="new-sheet-title"
              type="text"
              value={newSheetTitle}
              onChange={(e) => setNewSheetTitle(e.target.value)}
              placeholder="Personal Finance Ledger"
              disabled={isConnecting}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Multi-bank &amp; transfer ready
            </span>
            <button
              type="submit"
              disabled={isConnecting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create Spreadsheet
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>

      {/* Recently Connected Spreadsheets */}
      {recentSheets.length > 0 && (
        <div className="mt-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">
                Recently Connected Spreadsheets
              </h2>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {recentSheets.length} saved
            </span>
          </div>
          <ul className="divide-y divide-slate-100">
            {recentSheets.map((item) => (
              <li
                key={item.spreadsheetId}
                className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0 flex items-center gap-3">
                  <FileSpreadsheet className="w-4 h-4 text-teal-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 font-mono truncate">
                      {item.lastTab ? `Tab: ${item.lastTab} · ` : ''}
                      ID: {item.spreadsheetId.slice(0, 18)}…
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isConnecting}
                    onClick={() =>
                      onConnectSpreadsheet(item.spreadsheetId, item.lastTab)
                    }
                    className="px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title} from recent list`}
                    onClick={() => onRemoveRecent(item.spreadsheetId)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
