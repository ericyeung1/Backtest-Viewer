import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Flame,
  Inbox,
  RotateCcw,
} from 'lucide-react';
import type { TradesResponse } from '../types/backtest';
import { fetchTrades } from '../data/client';
import {
  formatPct,
  formatPnl,
  formatPrice,
  formatTimestamp,
  getSignClass,
} from '../utils/backtestLogic';

export const TradesPage: React.FC = () => {
  const { runId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const [from, setFrom] = useState(searchParams.get('from') ?? '');
  const [to, setTo] = useState(searchParams.get('to') ?? '');
  const [side, setSide] = useState<'' | 'long' | 'short'>(
    (searchParams.get('side') as '' | 'long' | 'short') ?? '',
  );
  const [reason, setReason] = useState(searchParams.get('reason') ?? '');
  const [outcome, setOutcome] = useState<'' | 'winners' | 'losers'>(
    (searchParams.get('outcome') as '' | 'winners' | 'losers') ?? '',
  );
  const [worstN, setWorstN] = useState<number | null>(() => {
    const raw = searchParams.get('worst_n');
    return raw ? Number(raw) : null;
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [data, setData] = useState<TradesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync URL query updates (e.g. navigating from a drawdown row)
  useEffect(() => {
    const urlFrom = searchParams.get('from') ?? '';
    const urlTo = searchParams.get('to') ?? '';
    setFrom(urlFrom);
    setTo(urlTo);
    setPage(1);
  }, [runId, searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const res = await fetchTrades(runId, {
          page,
          pageSize,
          from: from || undefined,
          to: to || undefined,
          side: side || undefined,
          reason: reason || undefined,
          outcome: outcome || undefined,
          worstN,
          sort: 'entry_time',
          order: 'desc',
        });
        if (active) setData(res);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load trades');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [runId, page, pageSize, from, to, side, reason, outcome, worstN]);

  const hasFilters = Boolean(from || to || side || reason || outcome || worstN);

  const handleReset = () => {
    setFrom('');
    setTo('');
    setSide('');
    setReason('');
    setOutcome('');
    setWorstN(null);
    setPage(1);
    setSearchParams({});
  };

  const toggleWorstN = (n: number) => {
    setWorstN((prev) => (prev === n ? null : n));
    setPage(1);
  };

  const reasonOptions = Array.from(
    new Set(['signal', 'sl', 'tp', 'eod', ...(data?.reasons ?? [])]),
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/runs/${encodeURIComponent(runId)}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Run Detail</span>
          </Link>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Trade Explorer
          </h1>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {runId} {data ? `· ${data.total} matching ${data.total === 1 ? 'trade' : 'trades'}` : ''}
          </p>
        </div>

        {/* Worst N Preset Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleWorstN(10)}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              worstN === 10
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Worst 10</span>
          </button>
          <button
            type="button"
            onClick={() => toggleWorstN(20)}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              worstN === 20
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <span>Worst 20</span>
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <section
        aria-label="Filter trades"
        className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 space-y-3"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div>
            <label
              htmlFor="trades-from"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              From Date
            </label>
            <input
              id="trades-from"
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200"
            />
          </div>

          <div>
            <label
              htmlFor="trades-to"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              To Date
            </label>
            <input
              id="trades-to"
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200"
            />
          </div>

          <div>
            <label
              htmlFor="trades-side"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Side
            </label>
            <select
              id="trades-side"
              value={side}
              onChange={(e) => {
                setSide(e.target.value as '' | 'long' | 'short');
                setPage(1);
              }}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="">All Sides</option>
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="trades-reason"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Exit Reason
            </label>
            <select
              id="trades-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setPage(1);
              }}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="">All Reasons</option>
              {reasonOptions.map((r) => (
                <option key={r} value={r}>
                  {r.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="trades-outcome"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Outcome
            </label>
            <select
              id="trades-outcome"
              value={outcome}
              onChange={(e) => {
                setOutcome(e.target.value as '' | 'winners' | 'losers');
                setPage(1);
              }}
              className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200"
            >
              <option value="">Winners & Losers</option>
              <option value="winners">Winners Only</option>
              <option value="losers">Losers Only</option>
            </select>
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label
                htmlFor="trades-pagesize"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Rows
              </label>
              <select
                id="trades-pagesize"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="w-full min-h-[40px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200"
              >
                <option value={25}>25 / pg</option>
                <option value={50}>50 / pg</option>
              </select>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset trade filters"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Loading / Error / Empty / Populated */}
      {loading ? (
        <div className="h-72 rounded-xl bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
      ) : error ? (
        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-orange-700 dark:text-orange-400">
          {error}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 py-14 px-4 text-center">
          <Inbox className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {hasFilters ? 'No trades match these filters' : 'No trades recorded for this run'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            {hasFilters
              ? 'Try widening your date window or clearing active filters.'
              : 'This run executed 0 trades or does not include a trades.parquet artifact.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="mt-4 px-4 min-h-[40px] rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              Reset Trade Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Entry → Exit (UTC)</th>
                    <th className="py-3 px-3">Side</th>
                    <th className="py-3 px-3 text-right">Qty</th>
                    <th className="py-3 px-3 text-right">Entry → Exit Px</th>
                    <th className="py-3 px-3 text-right">Net PnL</th>
                    <th className="py-3 px-3 text-right">Ret %</th>
                    <th className="py-3 px-3 text-right">Fees</th>
                    <th className="py-3 px-4 text-right">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs sm:text-sm font-mono tabular-nums">
                  {data.items.map((t) => (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <div>{formatTimestamp(t.entry_time)}</div>
                        <div className="text-slate-400 dark:text-slate-500">
                          {formatTimestamp(t.exit_time)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-sans">
                        <span
                          className={`text-xs font-semibold uppercase tracking-wide ${
                            t.side === 'long'
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-orange-700 dark:text-orange-400'
                          }`}
                        >
                          {t.side}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">
                        {t.qty}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatPrice(t.entry_px)} → {formatPrice(t.exit_px)}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-semibold ${getSignClass(t.pnl)}`}>
                        {formatPnl(t.pnl)}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-semibold ${getSignClass(t.ret_pct)}`}>
                        {formatPct(t.ret_pct)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                        ${t.fees.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs uppercase text-slate-600 dark:text-slate-300">
                        {t.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Compact Trade Card Rows (<768px) */}
          <div className="md:hidden space-y-2.5">
            {data.items.map((t) => (
              <article
                key={t.id}
                className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-3.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold uppercase ${
                        t.side === 'long'
                          ? 'text-sky-700 dark:text-sky-400'
                          : 'text-orange-700 dark:text-orange-400'
                      }`}
                    >
                      {t.side}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono uppercase text-slate-500 dark:text-slate-400">
                      {t.reason}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      qty {t.qty}
                    </span>
                  </div>

                  <div className={`text-sm font-mono font-semibold tabular-nums ${getSignClass(t.pnl)}`}>
                    {formatPnl(t.pnl)}{' '}
                    <span className="text-xs font-normal">({formatPct(t.ret_pct)})</span>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  <span>
                    {formatPrice(t.entry_px)} → {formatPrice(t.exit_px)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    fee ${t.fees.toFixed(2)}
                  </span>
                </div>

                <div className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatTimestamp(t.entry_time)} → {formatTimestamp(t.exit_time)}
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {data.pages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Page {data.page} of {data.pages}
              </span>

              <button
                type="button"
                disabled={data.page >= data.pages}
                onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
