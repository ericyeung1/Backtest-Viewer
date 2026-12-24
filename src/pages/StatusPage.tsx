import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Database,
  FolderOpen,
  Terminal,
} from 'lucide-react';
import type { HandoffData, RunSummary } from '../types/backtest';
import {
  computeOverviewKpis,
  formatMarketLabel,
  formatNumber,
  formatPct,
  formatTimestamp,
  getSignClass,
} from '../utils/backtestLogic';
import { JobStatusLabel, VerdictLabel } from '../components/VerdictLabel';

interface StatusPageProps {
  handoff: HandoffData | null;
  runs: RunSummary[];
  loading: boolean;
}

export const StatusPage: React.FC<StatusPageProps> = ({ handoff, runs, loading }) => {
  const [notesOpen, setNotesOpen] = useState(true);
  const kpis = computeOverviewKpis(runs);
  const recentRuns = runs.slice(0, 5);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-44 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
          ))}
        </div>
        <div className="h-56 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
      </div>
    );
  }

  const auto = handoff?.auto;
  const notes = handoff?.notes;

  return (
    <div className="space-y-6">
      {/* Live HANDOFF.md Status Banner */}
      <section
        aria-label="Latest backtest job handoff"
        className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Last Backtest Job
              </h1>
              <JobStatusLabel status={auto?.status ?? 'IDLE'} />
              {auto?.verdict && (
                <>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                  <VerdictLabel verdict={auto.verdict} size="md" />
                </>
              )}
            </div>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {auto?.timestamp_utc
                ? `Updated ${formatTimestamp(auto.timestamp_utc)} UTC`
                : 'No HANDOFF.md timestamp recorded yet'}
            </p>
          </div>

          {auto?.run_id && (
            <Link
              to={`/runs/${encodeURIComponent(auto.run_id)}`}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg bg-sky-600 text-white text-xs sm:text-sm font-medium hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Inspect Latest Run</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>

        {auto?.command && (
          <div className="mt-4 rounded-lg bg-slate-50 dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-start gap-2.5 overflow-x-auto">
            <Terminal className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
            <code className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
              {auto.command}
            </code>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Last Run ID & Headline Metrics
            </div>
            {auto?.run_id ? (
              <Link
                to={`/runs/${encodeURIComponent(auto.run_id)}`}
                className="text-xs sm:text-sm font-mono text-sky-700 dark:text-sky-400 hover:underline break-all"
              >
                {auto.run_id}
              </Link>
            ) : (
              <span className="text-sm text-slate-500">—</span>
            )}

            {auto?.headline_metrics && Object.keys(auto.headline_metrics).length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {Object.entries(auto.headline_metrics).map(([k, v]) => (
                  <div key={k} className="flex items-baseline gap-1.5">
                    <span className="text-slate-500 dark:text-slate-400">{k}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {v}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cached Datasets ({auto?.cached_datasets?.length ?? 0})</span>
            </div>
            {auto?.cached_datasets && auto.cached_datasets.length > 0 ? (
              <ul className="space-y-1 text-xs font-mono text-slate-700 dark:text-slate-300">
                {auto.cached_datasets.map((ds) => (
                  <li key={ds} className="truncate" title={ds}>
                    {ds}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No cached datasets listed in HANDOFF.md.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section aria-label="Key portfolio metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Runs</div>
          <div className="mt-2 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {kpis.totalRuns}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Read-only artifacts
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">PASS Count</div>
          <div className="mt-2 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-sky-700 dark:text-sky-400">
            {kpis.passCount}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {kpis.totalRuns > 0
              ? `${Math.round((kpis.passCount / kpis.totalRuns) * 100)}% pass rate`
              : '0% pass rate'}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Best OOS Sharpe</div>
          <div
            className={`mt-2 text-2xl sm:text-3xl font-mono font-bold tabular-nums ${getSignClass(
              kpis.bestOosSharpe?.value,
            )}`}
          >
            {kpis.bestOosSharpe ? formatNumber(kpis.bestOosSharpe.value) : '—'}
          </div>
          {kpis.bestOosSharpe ? (
            <Link
              to={`/runs/${encodeURIComponent(kpis.bestOosSharpe.runId)}`}
              className="mt-1 block text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 truncate"
            >
              {kpis.bestOosSharpe.symbol} · View run
            </Link>
          ) : (
            <div className="mt-1 text-xs text-slate-500">—</div>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Best OOS Return</div>
          <div
            className={`mt-2 text-2xl sm:text-3xl font-mono font-bold tabular-nums ${getSignClass(
              kpis.bestOosReturn?.value,
            )}`}
          >
            {kpis.bestOosReturn ? formatPct(kpis.bestOosReturn.value) : '—'}
          </div>
          {kpis.bestOosReturn ? (
            <Link
              to={`/runs/${encodeURIComponent(kpis.bestOosReturn.runId)}`}
              className="mt-1 block text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 truncate"
            >
              {kpis.bestOosReturn.symbol} · View run
            </Link>
          ) : (
            <div className="mt-1 text-xs text-slate-500">—</div>
          )}
        </div>
      </section>

      {/* Collapsible Research NOTES Card */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setNotesOpen((v) => !v)}
          aria-expanded={notesOpen}
          className="w-full px-4 sm:px-6 py-3.5 min-h-[48px] flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
        >
          <span className="flex items-center gap-2 text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
            {notesOpen ? (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400" />
            )}
            <span>Research Notes</span>
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              HANDOFF.md
            </span>
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {notesOpen ? 'Collapse' : 'Expand'}
          </span>
        </button>

        {notesOpen && (
          <div className="px-4 sm:px-6 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-4">
            {notes?.goal || (notes?.dead_ends?.length ?? 0) > 0 || (notes?.next_steps?.length ?? 0) > 0 ? (
              <>
                {notes?.goal && (
                  <div>
                    <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      Current Goal
                    </h2>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed max-w-4xl">
                      {notes.goal}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div>
                    <h2 className="text-xs font-semibold text-orange-700 dark:text-orange-400 mb-2">
                      Dead Ends
                    </h2>
                    {notes?.dead_ends && notes.dead_ends.length > 0 ? (
                      <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                        {notes.dead_ends.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-orange-500 font-mono text-xs mt-1 shrink-0">—</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500">None recorded.</p>
                    )}
                  </div>

                  <div>
                    <h2 className="text-xs font-semibold text-sky-700 dark:text-sky-400 mb-2">
                      Next Steps
                    </h2>
                    {notes?.next_steps && notes.next_steps.length > 0 ? (
                      <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                        {notes.next_steps.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400 mt-0.5 shrink-0">
                              0{idx + 1}.
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-sm text-slate-500">No next steps recorded.</p>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Add a <code className="font-mono text-xs">&lt;!-- NOTES:START --&gt;</code> block to{' '}
                <code className="font-mono text-xs">HANDOFF.md</code> to pin your current goal, dead ends, and next steps here.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Recent Runs Quick-Jump */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Recent Experiments
          </h2>
          <Link
            to="/runs"
            className="text-xs sm:text-sm font-medium text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Open Leaderboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentRuns.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <FolderOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No backtest runs found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Point <code className="font-mono">BACKTEST_RESULTS_DIR</code> at your results folder or run{' '}
              <code className="font-mono">python backend/export_static.py</code>.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentRuns.map((run) => (
              <Link
                key={run.run_id}
                to={`/runs/${encodeURIComponent(run.run_id)}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-6 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {run.strategy}
                    </span>
                    <VerdictLabel verdict={run.verdict} />
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5">
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {run.universe.symbol}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{run.universe.tf}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatMarketLabel(run.market)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono truncate max-w-[200px] sm:max-w-none">{run.run_id}</span>
                  </div>
                </div>

                <div className="flex items-center gap-5 sm:gap-6 shrink-0 text-right font-mono tabular-nums text-xs sm:text-sm">
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">OOS Sharpe</div>
                    <div className={`font-semibold ${getSignClass(run.metrics_oos.sharpe)}`}>
                      {formatNumber(run.metrics_oos.sharpe)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">OOS Ret</div>
                    <div className={`font-semibold ${getSignClass(run.metrics_oos.ret_pct)}`}>
                      {formatPct(run.metrics_oos.ret_pct)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-sans text-slate-400">Max DD</div>
                    <div className="font-semibold metric-neg">
                      {formatPct(run.metrics_oos.max_dd_pct, false)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
