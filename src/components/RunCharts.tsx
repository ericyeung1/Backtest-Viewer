import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CostsPaidPct, Stress2xCosts } from '../types/backtest';
import {
  computeTotalCostsPct,
  formatNumber,
  formatPct,
  getSignClass,
} from '../utils/backtestLogic';

interface CostBreakdownCardProps {
  costs: CostsPaidPct;
  stress2x: Stress2xCosts;
  baseOosRetPct: number;
  baseOosSharpe: number;
  isDark: boolean;
}

export const CostBreakdownCard: React.FC<CostBreakdownCardProps> = ({
  costs,
  stress2x,
  baseOosRetPct,
  baseOosSharpe,
  isDark,
}) => {
  const totalCosts = computeTotalCostsPct(costs);
  const rows = [
    { name: 'Fees', value: Number(costs?.fees ?? 0) },
    { name: 'Slippage', value: Number(costs?.slippage ?? 0) },
    { name: 'Funding', value: Number(costs?.funding ?? 0) },
    { name: 'Borrow', value: Number(costs?.borrow ?? 0) },
  ];

  const retDelta = Number((stress2x.oos_ret_pct - baseOosRetPct).toFixed(2));
  const sharpeDelta = Number((stress2x.oos_sharpe - baseOosSharpe).toFixed(2));
  const survives2x = stress2x.oos_ret_pct > 0 && stress2x.oos_sharpe > 0;

  return (
    <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-5">
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            2× Cost Stress & Drag
          </h2>
          <span
            className={`text-xs font-semibold ${
              survives2x
                ? 'text-sky-700 dark:text-sky-400'
                : 'text-orange-700 dark:text-orange-400'
            }`}
          >
            {survives2x ? 'Survives 2×' : 'Fails 2×'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="rounded-lg bg-slate-50 dark:bg-[#0B1120] p-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">2× Stress OOS Return</div>
            <div className={`mt-1 text-lg font-mono font-semibold tabular-nums ${getSignClass(stress2x.oos_ret_pct)}`}>
              {formatPct(stress2x.oos_ret_pct)}
            </div>
            <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {formatPct(retDelta)} vs 1× base
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-[#0B1120] p-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">2× Stress OOS Sharpe</div>
            <div className={`mt-1 text-lg font-mono font-semibold tabular-nums ${getSignClass(stress2x.oos_sharpe)}`}>
              {formatNumber(stress2x.oos_sharpe)}
            </div>
            <div className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {sharpeDelta > 0 ? `+${formatNumber(sharpeDelta)}` : formatNumber(sharpeDelta)} vs 1× base
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Cost Breakdown (% of initial cash)</span>
          <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
            Total {totalCosts.toFixed(2)}%
          </span>
        </div>
        <div className="h-[145px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              layout="vertical"
              margin={{ top: 2, right: 20, left: 4, bottom: 2 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke={isDark ? '#1E293B' : '#E2E8F0'}
              />
              <XAxis
                type="number"
                stroke={isDark ? '#94A3B8' : '#64748B'}
                tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickFormatter={(v: number) => `${v}%`}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={66}
                stroke={isDark ? '#94A3B8' : '#64748B'}
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#CBD5E1',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(value: unknown) => [`${Number(value).toFixed(2)}%`, 'Paid']}
              />
              <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false}>
                {rows.map((entry, i) => (
                  <Cell
                    key={entry.name}
                    fill={i === 0 ? '#0EA5E9' : i === 1 ? '#6366F1' : i === 2 ? '#F97316' : '#64748B'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};

interface YearlyReturnsCardProps {
  yearlyRetPct: Record<string, number>;
  isDark: boolean;
}

export const YearlyReturnsCard: React.FC<YearlyReturnsCardProps> = ({
  yearlyRetPct,
  isDark,
}) => {
  const entries = Object.entries(yearlyRetPct || {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, ret]) => ({ year, ret: Number(ret) }));

  return (
    <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Yearly Returns
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {entries.length} {entries.length === 1 ? 'year' : 'years'}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
          No yearly breakdown recorded for this run.
        </p>
      ) : (
        <div className="h-[180px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={entries} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={isDark ? '#1E293B' : '#E2E8F0'}
              />
              <XAxis
                dataKey="year"
                stroke={isDark ? '#94A3B8' : '#64748B'}
                tick={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}
              />
              <YAxis
                stroke={isDark ? '#94A3B8' : '#64748B'}
                tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                width={52}
                tickFormatter={(v: number) => `${v}%`}
              />
              <ReferenceLine y={0} stroke={isDark ? '#475569' : '#94A3B8'} />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  borderColor: isDark ? '#334155' : '#CBD5E1',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(value: unknown) => [formatPct(Number(value)), 'Return']}
              />
              <Bar dataKey="ret" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
                {entries.map((entry) => (
                  <Cell key={entry.year} fill={entry.ret >= 0 ? '#0EA5E9' : '#F97316'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};
