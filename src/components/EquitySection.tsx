import React, { useEffect, useState } from 'react';
import {
  Area,
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Image as ImageIcon, Maximize2, TrendingUp, X } from 'lucide-react';
import type { EquityPoint } from '../types/backtest';
import { formatPct } from '../utils/backtestLogic';

interface EquitySectionProps {
  runId: string;
  equitySeries: EquityPoint[] | null;
  equityPngUrl: string;
  hasEquityPng: boolean;
  oosStart?: string;
  verdict: 'PASS' | 'FAIL';
  isDark: boolean;
}

export const EquitySection: React.FC<EquitySectionProps> = ({
  runId,
  equitySeries,
  equityPngUrl,
  hasEquityPng,
  oosStart,
  verdict,
  isDark,
}) => {
  const hasInteractive = Boolean(equitySeries && equitySeries.length > 1);
  const [viewMode, setViewMode] = useState<'interactive' | 'png'>(
    hasInteractive ? 'interactive' : 'png',
  );
  const [zoomOpen, setZoomOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setViewMode(hasInteractive ? 'interactive' : 'png');
    setImgError(false);
  }, [runId, hasInteractive]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  // Match closest date in series for vertical IS/OOS ReferenceLine
  const splitTick = React.useMemo(() => {
    if (!equitySeries || !oosStart) return undefined;
    const found = equitySeries.find((pt) => pt.t >= oosStart);
    return found?.t;
  }, [equitySeries, oosStart]);

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisStroke = isDark ? '#94A3B8' : '#64748B';
  const curveColor = verdict === 'PASS' ? '#0EA5E9' : '#F97316';
  const ddColor = '#F97316';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#CBD5E1';

  return (
    <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Equity Curve & Drawdown
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {oosStart ? `IS / OOS split at ${oosStart}` : 'Cumulative equity curve'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasInteractive && hasEquityPng && (
            <div
              role="group"
              aria-label="Equity chart view mode"
              className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60"
            >
              <button
                type="button"
                onClick={() => setViewMode('interactive')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'interactive'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Interactive</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('png')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'png'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>equity.png</span>
              </button>
            </div>
          )}

          {viewMode === 'png' && hasEquityPng && !imgError && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Open zoomed equity chart modal"
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Zoom</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'interactive' && hasInteractive && equitySeries ? (
        <div className="space-y-4">
          <div className="h-[260px] sm:h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={equitySeries} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={curveColor} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={curveColor} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="t"
                  stroke={axisStroke}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  minTickGap={36}
                />
                <YAxis
                  stroke={axisStroke}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  width={62}
                  domain={['auto', 'auto']}
                  tickFormatter={(v: number) => `$${Math.round(v).toLocaleString()}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    const num = Number(value);
                    if (name === 'equity') {
                      return [`$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 'Equity'];
                    }
                    return [formatPct(num, false), 'Drawdown'];
                  }}
                />
                {splitTick && (
                  <ReferenceLine
                    x={splitTick}
                    stroke="#F97316"
                    strokeDasharray="5 4"
                    label={{
                      value: 'OOS',
                      position: 'insideTopRight',
                      fill: '#F97316',
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="equity"
                  stroke={curveColor}
                  strokeWidth={2}
                  fill="url(#equityFill)"
                  dot={false}
                  isAnimationActive={false}
                />
                <Brush
                  dataKey="t"
                  height={22}
                  stroke={isDark ? '#334155' : '#94A3B8'}
                  fill={isDark ? '#0B1120' : '#F8FAFC'}
                  travellerWidth={8}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Underwater Drawdown (%)
              </span>
              <span className="text-xs font-mono tabular-nums text-orange-700 dark:text-orange-400">
                Min {formatPct(Math.min(...equitySeries.map((d) => d.dd_pct)), false)}
              </span>
            </div>
            <div className="h-[105px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={equitySeries} margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="t" hide />
                  <YAxis
                    stroke={axisStroke}
                    tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                    width={62}
                    domain={['auto', 0]}
                    tickFormatter={(v: number) => `${v}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '0.5rem',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                    formatter={(value: unknown) => [formatPct(Number(value), false), 'Drawdown']}
                  />
                  {splitTick && <ReferenceLine x={splitTick} stroke="#F97316" strokeDasharray="4 4" />}
                  <Area
                    type="monotone"
                    dataKey="dd_pct"
                    stroke={ddColor}
                    strokeWidth={1.5}
                    fill={ddColor}
                    fillOpacity={0.18}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line type="monotone" dataKey="dd_pct" stroke={ddColor} dot={false} strokeWidth={1.5} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : hasEquityPng && !imgError ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label="Tap to zoom equity curve image"
            className="group relative block w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-[#0B1120] focus-visible:outline-2 focus-visible:outline-sky-500"
          >
            <img
              src={equityPngUrl}
              alt={`Equity curve for ${runId}`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-auto max-h-[380px] object-contain mx-auto"
            />
            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-md bg-slate-950/80 px-2.5 py-1 text-xs font-medium text-slate-200 opacity-90 group-hover:opacity-100 transition-opacity">
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Tap to zoom</span>
            </span>
          </button>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Displaying static <span className="font-mono">equity.png</span> (dashed orange line marks IS/OOS split).
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-12 px-4 text-center">
          <ImageIcon className="w-8 h-8 text-slate-400 mb-2" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No equity curve artifact found
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
            Place <span className="font-mono">equity.png</span> or an optional{' '}
            <span className="font-mono">equity.json</span> inside this run folder to view the equity chart.
          </p>
        </div>
      )}

      {zoomOpen && hasEquityPng && !imgError && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed equity curve for ${runId}`}
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-xs p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl rounded-xl bg-[#0F172A] border border-slate-700 p-3 sm:p-4"
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <span className="text-xs sm:text-sm font-mono text-slate-200 truncate">
                {runId} / equity.png
              </span>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Close zoomed equity curve"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-auto max-h-[80vh] rounded-lg bg-[#0B1120]">
              <img
                src={equityPngUrl}
                alt={`Full resolution equity curve for ${runId}`}
                referrerPolicy="no-referrer"
                className="w-full h-auto min-w-[600px] sm:min-w-0 object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
