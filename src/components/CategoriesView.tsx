import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CategoryMetric, CurrencyCode } from '../types/finance';
import { formatCurrency, formatDisplayDate, formatPercent } from '../utils/analytics';

interface CategoriesViewProps {
  expenseCategories: CategoryMetric[];
  revenueCategories: CategoryMetric[];
  currency: CurrencyCode;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  expenseCategories,
  revenueCategories,
  currency,
}) => {
  const [activeType, setActiveType] = useState<'revenue' | 'expense'>('expense');

  const items = activeType === 'expense' ? expenseCategories : revenueCategories;
  const grandTotal = items.reduce((sum, item) => sum + item.total, 0);
  const chartData = items.slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveType('expense')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeType === 'expense'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Expense Categories ({expenseCategories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveType('revenue')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeType === 'revenue'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Revenue Sources ({revenueCategories.length})
          </button>
        </div>

        <p className="text-xs text-slate-500 font-mono tabular-nums">
          Total {activeType === 'expense' ? 'Expenses' : 'Revenue'}:{' '}
          <strong className="text-slate-900 font-semibold">
            {formatCurrency(grandTotal, currency)}
          </strong>
        </p>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            No {activeType === 'expense' ? 'expense' : 'revenue'} categories in this
            timeframe
          </p>
          <p className="text-xs text-slate-500">
            Log transactions or broaden your timeframe filter to inspect category totals.
          </p>
        </div>
      ) : (
        <>
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="pb-4 mb-4 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">
                Top {activeType === 'expense' ? 'Expense Categories' : 'Revenue Sources'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked by total volume across the active period
              </p>
            </div>

            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tickFormatter={(v) =>
                      formatCurrency(Number(v), currency, { compact: true })
                    }
                    tick={{ fill: '#64748b', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={130}
                    tick={{ fill: '#334155', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(241, 245, 249, 0.7)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as CategoryMetric;
                      return (
                        <div className="bg-white border border-slate-200 rounded-lg shadow-md p-3 text-xs font-mono tabular-nums">
                          <p className="font-sans font-semibold text-slate-900 mb-1.5">
                            {row.category}
                          </p>
                          <p className="text-slate-700">
                            Total: {formatCurrency(row.total, currency)}
                          </p>
                          <p className="text-slate-500">
                            Share: {formatPercent(row.share)} · {row.count} entries
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="total"
                    fill={activeType === 'revenue' ? '#0d9488' : '#334155'}
                    radius={[0, 4, 4, 0]}
                    barSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pl-6 pr-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Entries</th>
                    <th className="py-2.5 px-3 text-right">Average</th>
                    <th className="py-2.5 px-3 text-right">Share</th>
                    <th className="py-2.5 px-3 text-right">Latest Date</th>
                    <th className="py-2.5 pl-3 pr-6 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((item) => (
                    <tr key={item.category} className="hover:bg-slate-50/80">
                      <td className="py-3 pl-6 pr-3 font-medium text-slate-900">
                        {item.category}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {item.count}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {formatCurrency(item.average, currency)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {formatPercent(item.share)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-500">
                        {formatDisplayDate(item.latestDate)}
                      </td>
                      <td
                        className={`py-3 pl-3 pr-6 text-right font-mono tabular-nums font-medium ${
                          activeType === 'revenue' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {formatCurrency(item.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
