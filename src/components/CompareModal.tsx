import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, X } from 'lucide-react';
import type { RunSummary } from '../types/backtest';
import {
  computeTotalCostsPct,
  formatMarketLabel,
  formatNumber,
  formatPct,
  getSignClass,
} from '../utils/backtestLogic';
import { VerdictLabel } from './VerdictLabel';

interface CompareModalProps {
  runs: RunSummary[];
  onClose: () => void;
  onRemoveRun: (runId: string) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  runs,
  onClose,
  onRemoveRun,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const allYears = Array.from(
    new Set(runs.flatMap((r) => Object.keys(r.yearly_ret_pct || {}))),
  ).sort();

  const metricRows: Array<{
    section?: string;
    label: string;
    getVal: (r: RunSummary) => number;
    format: (v: number) => string;
    colored?: boolean;
  }> = [
    { section: 'Out-of-Sample (OOS)', label: 'OOS Return', getVal: (r) => r.metrics_oos.ret_pct, format: (v) => formatPct(v), colored: true },
    { label: 'OOS CAGR', getVal: (r) => r.metrics_oos.cagr_pct, format: (v) => formatPct(v), colored: true },
    { label: 'OOS Sharpe', getVal: (r) => r.metrics_oos.sharpe, format: (v) => formatNumber(v), colored: true },
    { label: 'OOS Sortino', getVal: (r) => r.metrics_oos.sortino, format: (v) => formatNumber(v), colored: true },
    { label: 'OOS Max DD', getVal: (r) => r.metrics_oos.max_dd_pct, format: (v) => formatPct(v, false), colored: true },
    { label: 'OOS Profit Factor', getVal: (r) => r.metrics_oos.pf, format: (v) => formatNumber(v) },
    { label: 'OOS Win Rate', getVal: (r) => r.metrics_oos.win_rate, format: (v) => formatPct(v, false) },
    { label: 'OOS Trades', getVal: (r) => r.metrics_oos.trades, format: (v) => String(Math.round(v)) },
    { section: 'In-Sample (IS)', label: 'IS Return', getVal: (r) => r.metrics_is.ret_pct, format: (v) => formatPct(v), colored: true },
    { label: 'IS Sharpe', getVal: (r) => r.metrics_is.sharpe, format: (v) => formatNumber(v), colored: true },
    { label: 'IS Max DD', getVal: (r) => r.metrics_is.max_dd_pct, format: (v) => formatPct(v, false), colored: true },
    { label: 'IS Profit Factor', getVal: (r) => r.metrics_is.pf, format: (v) => formatNumber(v) },
    { section: '2× Cost Stress & Costs', label: '2× Stress OOS Return', getVal: (r) => r.stress_2x_costs.oos_ret_pct, format: (v) => formatPct(v), colored: true },
    { label: '2× Stress OOS Sharpe', getVal: (r) => r.stress_2x_costs.oos_sharpe, format: (v) => formatNumber(v), colored: true },
    { label: 'Total Costs Paid', getVal: (r) => computeTotalCostsPct(r.costs_paid_pct), format: (v) => `${v.toFixed(2)}%` },
    { label: 'Fees / Slippage / Funding', getVal: (r) => r.costs_paid_pct.fees, format: (v) => `${v.toFixed(2)}%` },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs sm:p-6"
    >
      <div className="w-full max-w-6xl max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2 id="compare-modal-title" className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              Side-by-Side Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparing {runs.length} runs across IS/OOS performance, costs, 2× stress, and yearly returns
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-slate-500 dark:text-slate-400 w-48">
                  Metric
                </th>
                {runs.map((run) => (
                  <th key={run.run_id} className="py-3 px-4 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/runs/${encodeURIComponent(run.run_id)}`}
                            onClick={onClose}
                            className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 inline-flex items-center gap-1 truncate"
                          >
                            <span>{run.strategy}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                          </Link>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {run.universe.symbol} · {run.universe.tf} · {formatMarketLabel(run.market)}
                        </div>
                        <div className="mt-1">
                          <VerdictLabel verdict={run.verdict} />
                        </div>
                      </div>
                      {runs.length > 2 && (
                        <button
                          type="button"
                          onClick={() => onRemoveRun(run.run_id)}
                          aria-label={`Remove ${run.run_id} from comparison`}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {metricRows.map((row) => (
                <React.Fragment key={row.label}>
                  {row.section && (
                    <tr className="bg-slate-50/70 dark:bg-slate-900/50">
                      <td
                        colSpan={runs.length + 1}
                        className="py-2 px-4 text-xs font-semibold text-slate-600 dark:text-slate-400"
                      >
                        {row.section}
                      </td>
                    </tr>
                  )}
                  <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
                      {row.label}
                    </td>
                    {runs.map((run) => {
                      if (row.label === 'Fees / Slippage / Funding') {
                        return (
                          <td
                            key={run.run_id}
                            className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300"
                          >
                            {run.costs_paid_pct.fees.toFixed(2)}% / {run.costs_paid_pct.slippage.toFixed(2)}% /{' '}
                            {run.costs_paid_pct.funding.toFixed(2)}%
                          </td>
                        );
                      }
                      const v = row.getVal(run);
                      return (
                        <td
                          key={run.run_id}
                          className={`py-2.5 px-4 font-mono tabular-nums font-medium ${
                            row.colored ? getSignClass(v) : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {row.format(v)}
                        </td>
                      );
                    })}
                  </tr>
                </React.Fragment>
              ))}

              {allYears.length > 0 && (
                <>
                  <tr className="bg-slate-50/70 dark:bg-slate-900/50">
                    <td
                      colSpan={runs.length + 1}
                      className="py-2 px-4 text-xs font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Yearly Returns
                    </td>
                  </tr>
                  {allYears.map((yr) => (
                    <tr key={yr} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-4 text-xs sm:text-sm font-mono text-slate-600 dark:text-slate-300">
                        {yr}
                      </td>
                      {runs.map((run) => {
                        const val = run.yearly_ret_pct?.[yr];
                        return (
                          <td
                            key={run.run_id}
                            className={`py-2.5 px-4 font-mono tabular-nums font-medium ${
                              val === undefined ? 'text-slate-400' : getSignClass(val)
                            }`}
                          >
                            {val === undefined ? '—' : formatPct(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
