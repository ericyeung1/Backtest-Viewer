import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  FolderOpen,
  GitCompareArrows,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { LeaderboardFilters, RunSummary, SortField } from '../types/backtest';
import {
  extractFilterOptions,
  filterAndSortRuns,
  formatMarketLabel,
  formatNumber,
  formatPct,
  getSignClass,
} from '../utils/backtestLogic';
import { VerdictLabel } from '../components/VerdictLabel';
import { CompareModal } from '../components/CompareModal';

interface LeaderboardPageProps {
  runs: RunSummary[];
  loading: boolean;
}

const DEFAULT_FILTERS: LeaderboardFilters = {
  market: '',
  strategy: '',
  symbol: '',
  tf: '',
  verdict: '',
  q: '',
  sort: 'run_id',
  order: 'desc',
};

export const LeaderboardPage: React.FC<LeaderboardPageProps> = ({ runs, loading }) => {
  const [filters, setFilters] = useState<LeaderboardFilters>(DEFAULT_FILTERS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const options = useMemo(() => extractFilterOptions(runs), [runs]);
  const visibleRuns = useMemo(() => filterAndSortRuns(runs, filters), [runs, filters]);

  const selectedRuns = useMemo(
    () =>
      selectedIds
        .map((id) => runs.find((r) => r.run_id === id))
        .filter((r): r is RunSummary => Boolean(r)),
    [selectedIds, runs],
  );

  const hasActiveFilters = Boolean(
    filters.market ||
      filters.strategy ||
      filters.symbol ||
      filters.tf ||
      filters.verdict ||
      filters.q.trim(),
  );

  const toggleCompare = (runId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(runId)) return prev.filter((id) => id !== runId);
      if (prev.length >= 4) return prev;
      return [...prev, runId];
    });
  };

  const handleSortHeader = (field: SortField) => {
    setFilters((prev) => ({
      ...prev,
      sort: field,
      order: prev.sort === field && prev.order === 'desc' ? 'asc' : 'desc',
    }));
  };

  const renderSortIcon = (field: SortField) => {
    if (filters.sort !== field) return null;
    return filters.order === 'asc' ? (
      <ArrowUp className="w-3 h-3 inline ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 inline ml-1" />
    );
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
        <div className="h-80 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Experiments Leaderboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Showing {visibleRuns.length} of {runs.length} runs · Select 2–4 runs to compare side-by-side
          </p>
        </div>

        {selectedRuns.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedRuns.length < 2}
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-lg bg-sky-600 text-white text-xs sm:text-sm font-medium hover:bg-sky-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <GitCompareArrows className="w-4 h-4" />
              <span>Compare ({selectedRuns.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <section
        aria-label="Filter and sort experiments"
        className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="leaderboard-search" className="sr-only">
              Search runs by run_id, strategy, symbol, or notes
            </label>
            <input
              id="leaderboard-search"
              type="search"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder="Search run_id, strategy, symbol, notes..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by verdict"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 shrink-0"
          >
            {(['', 'PASS', 'FAIL'] as const).map((v) => (
              <button
                key={v || 'all'}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, verdict: v }))}
                className={`flex-1 sm:flex-none px-3.5 min-h-[34px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  filters.verdict === v
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {v === '' ? 'All' : v}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div>
            <label htmlFor="filter-market" className="sr-only">
              Market
            </label>
            <select
              id="filter-market"
              value={filters.market}
              onChange={(e) => setFilters((f) => ({ ...f, market: e.target.value }))}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="">All Markets</option>
              {options.markets.map((m) => (
                <option key={m} value={m}>
                  {formatMarketLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-strategy" className="sr-only">
              Strategy
            </label>
            <select
              id="filter-strategy"
              value={filters.strategy}
              onChange={(e) => setFilters((f) => ({ ...f, strategy: e.target.value }))}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="">All Strategies</option>
              {options.strategies.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-symbol" className="sr-only">
              Symbol
            </label>
            <select
              id="filter-symbol"
              value={filters.symbol}
              onChange={(e) => setFilters((f) => ({ ...f, symbol: e.target.value }))}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="">All Symbols</option>
              {options.symbols.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-tf" className="sr-only">
              Timeframe
            </label>
            <select
              id="filter-tf"
              value={filters.tf}
              onChange={(e) => setFilters((f) => ({ ...f, tf: e.target.value }))}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="">All Timeframes</option>
              {options.tfs.map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="sr-only">
              Sort By
            </label>
            <select
              id="filter-sort"
              value={filters.sort}
              onChange={(e) =>
                setFilters((f) => ({ ...f, sort: e.target.value as SortField }))
              }
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="run_id">Sort: Newest</option>
              <option value="oos_sharpe">Sort: OOS Sharpe</option>
              <option value="oos_ret_pct">Sort: OOS Return</option>
              <option value="oos_dd_pct">Sort: Max Drawdown</option>
              <option value="pf">Sort: Profit Factor</option>
              <option value="trades">Sort: Trades</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({ ...f, order: f.order === 'desc' ? 'asc' : 'desc' }))
              }
              aria-label={`Toggle sort order, currently ${filters.order}`}
              className="flex-1 min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {filters.order === 'desc' ? 'High → Low' : 'Low → High'}
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                aria-label="Reset all filters"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Empty States */}
      {runs.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 py-14 px-4 text-center">
          <FolderOpen className="w-9 h-9 text-slate-400 mx-auto mb-2.5" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No backtest results found
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Set <code className="font-mono text-xs">BACKTEST_RESULTS_DIR</code> to a folder containing run subdirectories or generate a static export with{' '}
            <code className="font-mono text-xs">export_static.py</code>.
          </p>
        </div>
      ) : visibleRuns.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 py-12 px-4 text-center">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            No runs match your current filters
          </p>
          <button
            type="button"
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="mt-3 px-4 min-h-[40px] rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Dense Sortable Table */}
          <div className="hidden md:block rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 pl-4 pr-2 w-10">
                      <span className="sr-only">Compare</span>
                    </th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('run_id')}
                        className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        Run / Strategy{renderSortIcon('run_id')}
                      </button>
                    </th>
                    <th className="py-3 px-3 whitespace-nowrap">Universe</th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('oos_sharpe')}
                        className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        OOS Sharpe{renderSortIcon('oos_sharpe')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('oos_ret_pct')}
                        className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        OOS Ret{renderSortIcon('oos_ret_pct')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('oos_dd_pct')}
                        className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        OOS DD{renderSortIcon('oos_dd_pct')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('pf')}
                        className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        PF{renderSortIcon('pf')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortHeader('trades')}
                        className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        Trades{renderSortIcon('trades')}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">2× Stress</th>
                    <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                  {visibleRuns.map((run) => {
                    const checked = selectedIds.includes(run.run_id);
                    const disabled = !checked && selectedIds.length >= 4;
                    return (
                      <tr
                        key={run.run_id}
                        className={`transition-colors ${
                          checked
                            ? 'bg-sky-500/5 dark:bg-sky-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={disabled}
                            onChange={() => toggleCompare(run.run_id)}
                            aria-label={`Select ${run.strategy} ${run.universe.symbol} for comparison`}
                            className="w-4 h-4 rounded appearance-none border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1120] checked:bg-sky-600 checked:border-sky-600 checked:bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22white%22%3E%3Cpath%20d%3D%22M12.207%204.793a1%201%200%20010%201.414l-5%205a1%201%200%2001-1.414%200l-2-2a1%201%200%20011.414-1.414L6.5%209.086l4.293-4.293a1%201%200%20011.414%200z%22/%3E%3C/svg%3E')] bg-center bg-no-repeat cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 transition-colors"
                          />
                        </td>
                        <td className="py-3 px-3 min-w-[200px]">
                          <Link
                            to={`/runs/${encodeURIComponent(run.run_id)}`}
                            className="font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 block"
                          >
                            {run.strategy}
                          </Link>
                          <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                            {run.run_id}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {run.universe.symbol} · {run.universe.tf}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {formatMarketLabel(run.market)}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${getSignClass(
                            run.metrics_oos.sharpe,
                          )}`}
                        >
                          {formatNumber(run.metrics_oos.sharpe)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${getSignClass(
                            run.metrics_oos.ret_pct,
                          )}`}
                        >
                          {formatPct(run.metrics_oos.ret_pct)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums ${getSignClass(
                            run.metrics_oos.max_dd_pct,
                          )}`}
                        >
                          {formatPct(run.metrics_oos.max_dd_pct, false)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {formatNumber(run.metrics_oos.pf)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {run.metrics_oos.trades}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums text-xs ${getSignClass(
                            run.stress_2x_costs.oos_ret_pct,
                          )}`}
                        >
                          {formatPct(run.stress_2x_costs.oos_ret_pct)}
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right">
                          <VerdictLabel verdict={run.verdict} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Stacked Cards (<768px) */}
          <div className="md:hidden space-y-3">
            {visibleRuns.map((run) => {
              const checked = selectedIds.includes(run.run_id);
              const disabled = !checked && selectedIds.length >= 4;
              return (
                <article
                  key={run.run_id}
                  className={`rounded-xl bg-white dark:bg-[#111827] border p-4 transition-colors ${
                    checked
                      ? 'border-sky-500/70'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/runs/${encodeURIComponent(run.run_id)}`}
                      className="min-w-0 flex-1"
                    >
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {run.strategy}
                        </h2>
                        <VerdictLabel verdict={run.verdict} />
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                          {run.universe.symbol}
                        </span>{' '}
                        · <span className="font-mono">{run.universe.tf}</span> ·{' '}
                        {formatMarketLabel(run.market)}
                      </div>
                    </Link>

                    <label className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleCompare(run.run_id)}
                        aria-label={`Select ${run.strategy} ${run.universe.symbol} for comparison`}
                        className="w-4 h-4 rounded appearance-none border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1120] checked:bg-sky-600 checked:border-sky-600 checked:bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22white%22%3E%3Cpath%20d%3D%22M12.207%204.793a1%201%200%20010%201.414l-5%205a1%201%200%2001-1.414%200l-2-2a1%201%200%20011.414-1.414L6.5%209.086l4.293-4.293a1%201%200%20011.414%200z%22/%3E%3C/svg%3E')] bg-center bg-no-repeat disabled:opacity-40"
                      />
                    </label>
                  </div>

                  <Link
                    to={`/runs/${encodeURIComponent(run.run_id)}`}
                    className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-4 gap-2 text-left"
                  >
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Sharpe</div>
                      <div
                        className={`text-sm font-mono font-semibold tabular-nums ${getSignClass(
                          run.metrics_oos.sharpe,
                        )}`}
                      >
                        {formatNumber(run.metrics_oos.sharpe)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">OOS Ret</div>
                      <div
                        className={`text-sm font-mono font-semibold tabular-nums ${getSignClass(
                          run.metrics_oos.ret_pct,
                        )}`}
                      >
                        {formatPct(run.metrics_oos.ret_pct)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Max DD</div>
                      <div
                        className={`text-sm font-mono font-semibold tabular-nums ${getSignClass(
                          run.metrics_oos.max_dd_pct,
                        )}`}
                      >
                        {formatPct(run.metrics_oos.max_dd_pct, false)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">PF / Tr</div>
                      <div className="text-sm font-mono font-medium tabular-nums text-slate-800 dark:text-slate-200">
                        {formatNumber(run.metrics_oos.pf)}/{run.metrics_oos.trades}
                      </div>
                    </div>
                  </Link>
                </article>
              );
            })}
          </div>
        </>
      )}

      {compareOpen && selectedRuns.length >= 2 && (
        <CompareModal
          runs={selectedRuns}
          onClose={() => setCompareOpen(false)}
          onRemoveRun={(id) =>
            setSelectedIds((prev) => {
              const next = prev.filter((x) => x !== id);
              if (next.length < 2) setCompareOpen(false);
              return next;
            })
          }
        />
      )}
    </div>
  );
};
