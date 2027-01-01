import React, { useEffect, useState } from 'react';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import DonutChart from '../components/DonutChart.jsx';
import MonthlyTrendChart from '../components/MonthlyTrendChart.jsx';
import TransactionSearch from '../components/TransactionSearch.jsx';
import RangeExportMenu from '../components/RangeExportMenu.jsx';
import { monthLabel } from '../utils/format.js';

export default function TotalDashboard() {
  const { displayMoney, dataVersion } = useAppContext();
  const [data, setData] = useState(null);
  const [sortDesc, setSortDesc] = useState(true);

  useEffect(() => {
    window.tauriAPI.dashboard.getTotal().then(setData);
  }, [dataVersion]);

  if (!data) {
    return <div className="p-6 text-xs text-ink-muted sm:p-8 sm:text-sm">Loading…</div>;
  }

  const rows = [...data.monthlyPerformance].sort((a, b) =>
    sortDesc ? b.month.localeCompare(a.month) : a.month.localeCompare(b.month)
  );

  // Calculate total savings from breakdown (Savings category)
  const savingsCategory = data.breakdown?.find((b) => b.name === 'Savings');
  const totalSavings = savingsCategory?.totalMinor || 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-base font-regular sm:text-lg lg:text-xl">Total Dashboard</h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
            Shows your accumulated budget and financial activity across all previous months, including the current month.
          </p>
        </div>
        <div className="flex shrink-0 items-center justify-end">
          <RangeExportMenu months={data.monthlyPerformance} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-4 lg:grid-cols-4">
        <SummaryCard label="Total Gross" minor={data.grossMinor} tone="neutral" />
        <SummaryCard label="Total Expenses" minor={data.expensesMinor} tone="negative" />
        <SummaryCard label="Total Net" minor={data.netMinor} tone="auto" />
        <SummaryCard label="Total Savings" minor={totalSavings} tone="positive" />
      </div>

      {/* Pure-SVG Monthly Income vs Expenses Trend */}
      <section className="mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
        <h2 className="mb-3 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
          Monthly Trend
        </h2>
        <MonthlyTrendChart months={data.monthlyPerformance} />
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 lg:grid-cols-5 lg:gap-5">
        <section className="min-w-0 rounded-lg border border-line bg-paper/80 p-4 sm:p-5 lg:col-span-3">
          <h2 className="mb-3 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Expense Breakdown
          </h2>
          <DonutChart data={data.breakdown} />
        </section>

        <section className="min-w-0 rounded-lg border border-line bg-paper/80 p-4 sm:p-5 lg:col-span-2">
          <h2 className="mb-3 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Simple Analysis
          </h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:text-sm lg:grid-cols-1 xl:grid-cols-2">
            <AnalysisRow label="Average Monthly Income" value={displayMoney(data.analysis.avgGrossMinor)} />
            <AnalysisRow
              label="Average Monthly Expenses"
              value={displayMoney(data.analysis.avgExpensesMinor)}
            />
            <AnalysisRow label="Average Monthly Net" value={displayMoney(data.analysis.avgNetMinor)} />
            <AnalysisRow
              label="Highest Income Month"
              value={data.analysis.highestIncomeMonth ? monthLabel(data.analysis.highestIncomeMonth) : '—'}
            />
            <AnalysisRow
              label="Highest Expense Month"
              value={data.analysis.highestExpenseMonth ? monthLabel(data.analysis.highestExpenseMonth) : '—'}
            />
            <AnalysisRow
              label="Largest Expense Category"
              value={data.analysis.largestExpenseCategory || '—'}
            />
          </dl>
        </section>
      </div>

      {/* Search & Filter Transactions */}
      <TransactionSearch />

      <section className="mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 className="font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Monthly Performance
          </h2>
          <button
            type="button"
            onClick={() => setSortDesc((s) => !s)}
            className="min-h-8 px-1.5 text-xs text-denim hover:underline active:opacity-70"
          >
            {sortDesc ? 'Oldest first' : 'Newest first'}
          </button>
        </div>
        {rows.length === 0 ? (
          <p className="py-4 text-xs text-ink-muted sm:text-sm">No monthly history yet.</p>
        ) : (
          <div
            role="region"
            aria-label="Monthly performance table"
            tabIndex={0}
            className="overflow-x-auto"
          >
            <table className="w-full min-w-[340px] text-xs sm:text-sm">
              <thead>
                <tr className="ledger-rule text-left text-[11px] uppercase tracking-wide text-ink-muted sm:text-xs">
                  <th className="py-2 pr-2 font-medium">Month</th>
                  <th className="px-2 py-2 text-right font-medium">Gross</th>
                  <th className="px-2 py-2 text-right font-medium">Expenses</th>
                  <th className="py-2 pl-2 text-right font-medium">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.month}>
                    <td className="whitespace-nowrap py-2.5 pr-2">{monthLabel(row.month)}</td>
                    <td className="tabular whitespace-nowrap px-2 py-2.5 text-right">{displayMoney(row.grossMinor)}</td>
                    <td className="tabular whitespace-nowrap px-2 py-2.5 text-right text-rust">
                      {displayMoney(row.expensesMinor)}
                    </td>
                    <td
                      className={`tabular whitespace-nowrap py-2.5 pl-2 text-right font-medium ${
                        row.netMinor < 0 ? 'text-rust' : 'text-moss'
                      }`}
                    >
                      {displayMoney(row.netMinor)}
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
}

function AnalysisRow({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-ink-muted sm:text-xs">{label}</dt>
      <dd className="tabular mt-0.5 truncate font-medium">{value}</dd>
    </div>
  );
}