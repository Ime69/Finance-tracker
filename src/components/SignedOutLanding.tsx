import React from 'react';
import {
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  Lock,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Minimal Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Ledgerline
          </span>

          <div className="hidden md:flex items-center gap-6 text-sm text-slate-500">
            <span className="whitespace-nowrap shrink-0">Google Sheets Sync</span>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <span className="whitespace-nowrap shrink-0">Monthly Cash Flow</span>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <span className="whitespace-nowrap shrink-0">Direct Ledger Entry</span>
          </div>

          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            {isSigningIn ? 'Connecting...' : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Main Split Connect Viewport */}
      <main className="flex-1 flex items-center">
        <div className="w-full max-w-6xl mx-auto px-6 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Column: Value Proposition & Official Google Sign-In */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-teal-700 mb-4">
                Personal Finance Workspace · Connected to Google Sheets
              </p>

              <h1
                className="text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight text-slate-900 leading-[1.12] mb-5"
                style={{ textWrap: 'balance' }}
              >
                Your spreadsheet is the ledger. This is the clarity layer.
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
                Connect your Google Sheets account to visualize monthly revenue and
                expenses, monitor net cash flow and savings rate KPIs, and log new
                transactions directly back into your spreadsheet without leaving your
                dashboard.
              </p>

              {notice && (
                <div
                  role="alert"
                  className="mb-6 px-4 py-3 rounded-lg border border-amber-200 bg-amber-50 text-sm text-amber-900 space-y-2"
                >
                  <p>{notice}</p>
                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <p className="text-xs text-amber-800">
                      Running inside an embedded preview?{' '}
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium underline hover:text-amber-950"
                      >
                        Open Ledgerline in a new tab
                      </a>{' '}
                      to sign in with Google directly.
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                        aria-hidden="true"
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Signing in with Google...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>

                <span className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  Accesses Google Sheets only with your permission
                </span>
              </div>

              <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm font-semibold text-slate-900 mb-1">
                    Live Sheet Sync
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Connect an existing finance spreadsheet or create a formatted one in
                    seconds.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 mb-1">
                    Flexible Columns
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Auto-detects date, type, category, and amount columns—or map your own
                    layout.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 mb-1">
                    Confirmed Writes
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Every transaction logged, edited, or removed requires explicit review
                    before writing.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Honest Architectural Workflow Panel (No fake/mocked financial figures) */}
            <div className="lg:col-span-6 flex">
              <div className="w-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-5 border-b border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Workspace Architecture</p>
                      <h2 className="text-base font-semibold text-slate-900">
                        How Ledgerline Connects to Google Sheets
                      </h2>
                    </div>
                    <FileSpreadsheet className="w-5 h-5 text-teal-700 shrink-0" />
                  </div>

                  <ol className="divide-y divide-slate-100 mt-2">
                    <li className="py-5 flex items-start gap-4">
                      <span className="font-mono tabular-nums text-xs font-medium text-teal-700 pt-0.5 shrink-0">
                        01
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 mb-1">
                          Connect or Create Your Spreadsheet
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Paste any Google Sheets URL or create a ready-to-use{' '}
                          <span className="font-mono text-slate-800">Transactions</span>{' '}
                          sheet with formatted headers in your Google account.
                        </p>
                      </div>
                    </li>

                    <li className="py-5 flex items-start gap-4">
                      <span className="font-mono tabular-nums text-xs font-medium text-teal-700 pt-0.5 shrink-0">
                        02
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 mb-1">
                          Visualize Monthly Revenue, Expenses &amp; KPIs
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Rows are aggregated directly in your browser into monthly
                          revenue vs. expense charts, net cash flow trends, savings rate,
                          and category breakdowns.
                        </p>
                      </div>
                    </li>

                    <li className="py-5 flex items-start gap-4">
                      <span className="font-mono tabular-nums text-xs font-medium text-teal-700 pt-0.5 shrink-0">
                        03
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 mb-1">
                          Log New Transactions Directly Back to Your Sheet
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          Submit income or expenses from the dashboard, review the exact
                          row preview, and append straight to your selected Google Sheet
                          tab.
                        </p>
                      </div>
                    </li>
                  </ol>
                </div>

                {/* Expected Sheet Schema Preview */}
                <div className="mt-4 pt-5 border-t border-slate-200">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                    <span>Supported Spreadsheet Columns</span>
                    <span className="font-mono">A1:H1</span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden text-center">
                    {[
                      'Date',
                      'Type',
                      'Category',
                      'Desc.',
                      'Amount',
                      'Account',
                      'To Acct',
                      'Notes',
                    ].map((col) => (
                      <div
                        key={col}
                        className="bg-slate-50 px-1.5 py-2 text-[11px] font-mono font-medium text-slate-700 truncate"
                      >
                        {col}
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-slate-400" />
                      Monthly KPI Rollups
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <PlusCircle className="w-3.5 h-3.5 text-slate-400" />
                      Direct Row Appends
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      On-Demand Re-Sync
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-teal-700 font-medium ml-auto">
                      Sign in to begin
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
