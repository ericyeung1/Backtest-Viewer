import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  FileSpreadsheet,
} from 'lucide-react';
import type { EquityPoint, RunDetail } from '../types/backtest';
import {
  fetchEquitySeries,
  fetchRunDetail,
  getEquityPngUrl,
} from '../data/client';
import {
  formatFailReason,
  formatMarketLabel,
  formatNumber,
  formatPct,
  getSignClass,
} from '../utils/backtestLogic';
import { VerdictLabel } from '../components/VerdictLabel';
import { EquitySection } from '../components/EquitySection';
import { CostBreakdownCard, YearlyReturnsCard } from '../components/RunCharts';
import { YamlViewer } from '../components/YamlViewer';

interface RunDetailPageProps {
  isDark: boolean;
}

export const RunDetailPage: React.FC<RunDetailPageProps> = ({ isDark }) => {
  const { runId = '' } = useParams();
  const [detail, setDetail] = useState<RunDetail | null>(null);
  const [equitySeries, setEquitySeries] = useState<EquityPoint[] | null>(null);
  const [equityPngUrl, setEquityPngUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const [d, pngUrl] = await Promise.all([
          fetchRunDetail(runId),
          getEquityPngUrl(runId),
        ]);
        if (!active) return;
        setDetail(d);
        setEquityPngUrl(pngUrl);

        if (d && d.artifacts?.has_equity_json !== false) {
          const series = await fetchEquitySeries(runId);
          if (active) setEquitySeries(series);
        } else if (active) {
          setEquitySeries(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load run');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [runId]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
        <div className="h-72 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
        <div className="h-64 rounded-xl bg-slate-200 dark:bg-slate-800/60" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-8 text-center">
        <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {error ?? 'Run not found'}
        </p>
        <p className="text-xs font-mono text-slate-500 mt-1">{runId}</p>
        <Link
          to="/runs"
          className="mt-4 inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-500"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Leaderboard</span>
        </Link>
      </div>
    );
  }

  const kpiRows: Array<{
    label: string;
    isVal: number;
    oosVal: number;
    format: (v: number) => string;
    colored?: boolean;
  }> = [
    { label: 'Return', isVal: detail.metrics_is.ret_pct, oosVal: detail.metrics_oos.ret_pct, format: (v) => formatPct(v), colored: true },
    { label: 'CAGR', isVal: detail.metrics_is.cagr_pct, oosVal: detail.metrics_oos.cagr_pct, format: (v) => formatPct(v), colored: true },
    { label: 'Sharpe', isVal: detail.metrics_is.sharpe, oosVal: detail.metrics_oos.sharpe, format: (v) => formatNumber(v), colored: true },
    { label: 'Sortino', isVal: detail.metrics_is.sortino, oosVal: detail.metrics_oos.sortino, format: (v) => formatNumber(v), colored: true },
    { label: 'Max Drawdown', isVal: detail.metrics_is.max_dd_pct, oosVal: detail.metrics_oos.max_dd_pct, format: (v) => formatPct(v, false), colored: true },
    { label: 'Calmar', isVal: detail.metrics_is.calmar, oosVal: detail.metrics_oos.calmar, format: (v) => formatNumber(v), colored: true },
    { label: 'Profit Factor', isVal: detail.metrics_is.pf, oosVal: detail.metrics_oos.pf, format: (v) => formatNumber(v) },
    { label: 'Trades', isVal: detail.metrics_is.trades, oosVal: detail.metrics_oos.trades, format: (v) => String(Math.round(v)) },
    { label: 'Win Rate', isVal: detail.metrics_is.win_rate, oosVal: detail.metrics_oos.win_rate, format: (v) => formatPct(v, false) },
  ];

  return (
    <div className="space-y-6">
      {/* Run Header */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <Link
              to="/runs"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Leaderboard</span>
            </Link>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {detail.strategy}
              </h1>
              <VerdictLabel verdict={detail.verdict} size="md" />
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {detail.universe.symbol}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{detail.universe.tf}</span>
              <span aria-hidden="true">·</span>
              <span>{formatMarketLabel(detail.market)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {detail.universe.start} → {detail.universe.end} ({detail.universe.bars.toLocaleString()} bars)
              </span>
            </div>

            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
              {detail.run_id}
            </div>
          </div>

          <Link
            to={`/runs/${encodeURIComponent(detail.run_id)}/trades`}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Explore Trades ({detail.metrics_oos.trades})</span>
          </Link>
        </div>

        {detail.fail_reasons && detail.fail_reasons.length > 0 && (
          <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-orange-700 dark:text-orange-400">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Fail reasons:</span>
            </span>
            {detail.fail_reasons.map((reason, idx) => (
              <React.Fragment key={reason}>
                {idx > 0 && (
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                )}
                <span className="font-mono text-orange-700 dark:text-orange-300">
                  {formatFailReason(reason)}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}

        {detail.notes && (
          <p className="mt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {detail.notes}
          </p>
        )}
      </section>

      {/* Equity Curve (Interactive Recharts if equity.json exists, else equity.png with zoom modal) */}
      <EquitySection
        runId={detail.run_id}
        equitySeries={equitySeries}
        equityPngUrl={equityPngUrl}
        hasEquityPng={detail.artifacts?.has_equity_png !== false}
        oosStart={detail.split?.oos_start}
        verdict={detail.verdict}
        isDark={isDark}
      />

      {/* Side-by-Side IS vs OOS KPI Grid */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            In-Sample vs Out-of-Sample Metrics
          </h2>
          {detail.split?.is_end && (
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              IS ends {detail.split.is_end} · OOS starts {detail.split.oos_start}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-4 sm:px-5">Metric</th>
                <th className="py-2.5 px-4 text-right">In-Sample (IS)</th>
                <th className="py-2.5 px-4 text-right">Out-of-Sample (OOS)</th>
                <th className="py-2.5 px-4 sm:px-5 text-right">OOS − IS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
              {kpiRows.map((row) => {
                const delta = Number((row.oosVal - row.isVal).toFixed(2));
                const deltaStr =
                  row.label === 'Trades'
                    ? `${delta > 0 ? '+' : ''}${Math.round(delta)}`
                    : row.label === 'Return' ||
                        row.label === 'CAGR' ||
                        row.label === 'Max Drawdown' ||
                        row.label === 'Win Rate'
                      ? formatPct(delta)
                      : `${delta > 0 ? '+' : ''}${formatNumber(delta)}`;
                return (
                  <tr
                    key={row.label}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2.5 px-4 sm:px-5 font-medium text-slate-700 dark:text-slate-300">
                      {row.label}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums ${
                        row.colored ? getSignClass(row.isVal) : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {row.format(row.isVal)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                        row.colored ? getSignClass(row.oosVal) : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {row.format(row.oosVal)}
                    </td>
                    <td className="py-2.5 px-4 sm:px-5 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {deltaStr}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2x Stress + Cost Breakdown AND Yearly Returns + Worst 3 Drawdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <CostBreakdownCard
          costs={detail.costs_paid_pct}
          stress2x={detail.stress_2x_costs}
          baseOosRetPct={detail.metrics_oos.ret_pct}
          baseOosSharpe={detail.metrics_oos.sharpe}
          isDark={isDark}
        />

        <div className="flex flex-col gap-5">
          <YearlyReturnsCard yearlyRetPct={detail.yearly_ret_pct} isDark={isDark} />

          {/* Worst 3 Drawdowns (clickable to jump to Trades filtered to date range) */}
          <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex-1">
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Worst 3 Drawdowns
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Tap row to filter trades
              </span>
            </div>

            {detail.worst_3_drawdowns && detail.worst_3_drawdowns.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {detail.worst_3_drawdowns.map((dd, idx) => (
                  <Link
                    key={`${dd.start}-${dd.trough}-${idx}`}
                    to={`/runs/${encodeURIComponent(detail.run_id)}/trades?from=${encodeURIComponent(
                      dd.start,
                    )}&to=${encodeURIComponent(dd.trough)}`}
                    className="flex items-center justify-between gap-3 py-3 min-h-[48px] hover:bg-slate-50 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {dd.start} → {dd.trough}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {dd.days} {dd.days === 1 ? 'day' : 'days'} peak-to-trough
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-mono font-semibold tabular-nums metric-neg">
                        {formatPct(dd.dd_pct, false)}
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No drawdown windows recorded for this run.
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Collapsible Config Snapshot */}
      <YamlViewer yamlText={detail.config_yaml} />
    </div>
  );
};
