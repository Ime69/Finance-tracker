import React from 'react';
import { ExternalLink, FileSpreadsheet, RotateCcw, Unlink } from 'lucide-react';
import {
  ColumnMapping,
  RecentSheetRecord,
  SpreadsheetInfo,
} from '../types/finance';
import { columnIndexToLetter } from '../services/sheets';
import { SheetConnector } from './SheetConnector';

interface SheetSetupViewProps {
  spreadsheet: SpreadsheetInfo;
  activeTab: string;
  rawRows: string[][];
  mapping: ColumnMapping;
  recentSheets: RecentSheetRecord[];
  isSyncing: boolean;
  error: string | null;
  onSelectTab: (tabTitle: string) => void;
  onUpdateMapping: (next: ColumnMapping) => void;
  onResetAutoMapping: () => void;
  onConnectSpreadsheet: (spreadsheetId: string, preferredTab?: string) => void;
  onRequestCreateSpreadsheet: (title: string) => void;
  onRemoveRecent: (spreadsheetId: string) => void;
  onDisconnectSheet: () => void;
}

const MAPPING_FIELDS: Array<{
  key: keyof ColumnMapping;
  label: string;
  hint: string;
}> = [
  { key: 'date', label: 'Date Column', hint: 'Required for monthly charts' },
  { key: 'type', label: 'Type Column', hint: 'Revenue / Expense indicator (optional if signed)' },
  { key: 'amount', label: 'Amount Column', hint: 'Single amount column (or leave unset to use split columns)' },
  { key: 'revenueAmount', label: 'Revenue Column (Optional)', hint: 'Use only if Revenue has its own column' },
  { key: 'expenseAmount', label: 'Expense Column (Optional)', hint: 'Use only if Expense has its own column' },
  { key: 'category', label: 'Category Column', hint: 'Used for category breakdowns' },
  { key: 'description', label: 'Description Column', hint: 'Merchant, payee, or line item' },
  { key: 'account', label: 'Account (From) Column', hint: 'Bank account, card, or source account for transfers' },
  { key: 'toAccount', label: 'To Account Column', hint: 'Destination bank account for interbank transfers' },
  { key: 'notes', label: 'Notes Column', hint: 'Optional memo or reference' },
];

export const SheetSetupView: React.FC<SheetSetupViewProps> = ({
  spreadsheet,
  activeTab,
  rawRows,
  mapping,
  recentSheets,
  isSyncing,
  error,
  onSelectTab,
  onUpdateMapping,
  onResetAutoMapping,
  onConnectSpreadsheet,
  onRequestCreateSpreadsheet,
  onRemoveRecent,
  onDisconnectSheet,
}) => {
  const headers = rawRows[0] ?? [];
  const previewRows = rawRows.slice(1, 5);
  const maxCols = Math.max(
    headers.length,
    ...previewRows.map((r) => r.length),
    0
  );

  const columnOptions = Array.from({ length: maxCols }, (_, idx) => ({
    index: idx,
    label: `${columnIndexToLetter(idx)}: ${headers[idx]?.trim() || `Column ${idx + 1}`}`,
  }));

  return (
    <div className="space-y-8">
      {/* Connected Spreadsheet Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-start gap-3 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Connected Google Sheet</p>
              <h2 className="text-lg font-semibold text-slate-900 truncate">
                {spreadsheet.title}
              </h2>
              <p className="text-xs font-mono text-slate-500 mt-0.5 truncate">
                ID: {spreadsheet.spreadsheetId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={spreadsheet.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              Open in Google Sheets
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onDisconnectSheet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 bg-white hover:bg-red-50 border border-slate-300 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Unlink className="w-3.5 h-3.5" />
              Disconnect
            </button>
          </div>
        </div>

        {/* Dynamic Tab Selector */}
        <div className="pt-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div>
            <label
              htmlFor="active-sheet-tab"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Active Worksheet Tab
            </label>
            <select
              id="active-sheet-tab"
              value={activeTab}
              disabled={isSyncing}
              onChange={(e) => onSelectTab(e.target.value)}
              className="w-full max-w-sm px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
            >
              {spreadsheet.sheets.map((tab) => (
                <option key={tab.sheetId} value={tab.title}>
                  {tab.title}
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            <p>
              Tabs available: {spreadsheet.sheets.length} · Rows read from{' '}
              <span className="text-slate-800">{activeTab}</span>: {rawRows.length}
            </p>
          </div>
        </div>
      </section>

      {/* Column Mapping Configuration */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Column Mapping
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Match your spreadsheet columns to Ledgerline fields. Saved automatically
              per tab.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetAutoMapping}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Auto-detect Columns
          </button>
        </div>

        {columnOptions.length === 0 ? (
          <p className="text-sm text-slate-500">
            This sheet tab has no header row yet. Add headers or log a transaction from
            the Overview tab to initialize columns.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {MAPPING_FIELDS.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={`colmap-${field.key}`}
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    {field.label}
                  </label>
                  <select
                    id={`colmap-${field.key}`}
                    value={mapping[field.key]}
                    onChange={(e) =>
                      onUpdateMapping({
                        ...mapping,
                        [field.key]: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
                  >
                    <option value={-1}>Not mapped</option>
                    {columnOptions.map((col) => (
                      <option key={col.index} value={col.index}>
                        {col.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">{field.hint}</p>
                </div>
              ))}
            </div>

            {/* Raw Sheet Sample Preview */}
            <div className="pt-5 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-700 mb-3">
                Live Sheet Preview (First {Math.min(rawRows.length, 5)} Rows)
              </p>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3 border-r border-slate-200 text-slate-400">
                        Row
                      </th>
                      {columnOptions.map((col) => (
                        <th
                          key={col.index}
                          className="py-2 px-3 whitespace-nowrap font-medium"
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={columnOptions.length + 1}
                          className="py-4 px-3 text-slate-400 font-sans"
                        >
                          Header row detected. No data rows below row 1 yet.
                        </td>
                      </tr>
                    ) : (
                      previewRows.map((row, rIdx) => (
                        <tr key={rIdx} className="text-slate-700">
                          <td className="py-2 px-3 border-r border-slate-100 text-slate-400 tabular-nums">
                            {rIdx + 2}
                          </td>
                          {columnOptions.map((col) => (
                            <td
                              key={col.index}
                              className="py-2 px-3 whitespace-nowrap max-w-[180px] truncate"
                            >
                              {row[col.index] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Switch or Create Spreadsheet */}
      <div className="pt-2 border-t border-slate-200">
        <SheetConnector
          recentSheets={recentSheets}
          isConnecting={isSyncing}
          error={error}
          onConnectSpreadsheet={onConnectSpreadsheet}
          onRequestCreateSpreadsheet={onRequestCreateSpreadsheet}
          onRemoveRecent={onRemoveRecent}
        />
      </div>
    </div>
  );
};
