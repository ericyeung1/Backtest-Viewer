import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOverviewKpis,
  computeTotalCostsPct,
  extractFilterOptions,
  filterAndPaginateTrades,
  filterAndSortRuns,
  formatPct,
  formatPnl,
} from './backtestLogic';
import type { LeaderboardFilters, RunSummary, Trade } from '../types/backtest';

const sampleRuns: RunSummary[] = [
  {
    run_id: '20261224_0218_smoke_btc_30m_0460a6fe',
    strategy: 'sma_cross',
    market: 'bybit_perp',
    verdict: 'FAIL',
    fail_reasons: ['oos_sharpe_below_0.5', '2x_cost_negative'],
    universe: { symbol: 'BTCUSDT', tf: '30m', start: '2024-01-01', end: '2024-03-03', bars: 3000 },
    split: { is_end: '2024-02-10', oos_start: '2024-02-10' },
    metrics_is: { ret_pct: 6.4, cagr_pct: 54, sharpe: 0.89, sortino: 1.18, max_dd_pct: -11.8, calmar: 1.4, pf: 1.18, trades: 44, win_rate: 45.4 },
    metrics_oos: { ret_pct: -9.79, cagr_pct: -46.3, sharpe: -0.62, sortino: -0.81, max_dd_pct: -20.35, calmar: -0.98, pf: 0.78, trades: 68, win_rate: 36.8 },
    costs_paid_pct: { fees: 4.82, slippage: 2.35, funding: 1.44, borrow: 0 },
    stress_2x_costs: { oos_ret_pct: -18.4, oos_sharpe: -1.24 },
    yearly_ret_pct: { '2024': -9.79 },
    worst_3_drawdowns: [{ start: '2024-01-23', trough: '2024-03-01', dd_pct: -20.35, days: 39 }],
  },
  {
    run_id: '20261223_2215_vol_breakout_btc_30m_9c4e21ab',
    strategy: 'vol_breakout',
    market: 'bybit_perp',
    verdict: 'PASS',
    fail_reasons: [],
    universe: { symbol: 'BTCUSDT', tf: '30m', start: '2023-01-01', end: '2024-11-30', bars: 33552 },
    split: { is_end: '2024-03-15', oos_start: '2024-03-15' },
    metrics_is: { ret_pct: 48.1, cagr_pct: 38.2, sharpe: 2.08, sortino: 3.12, max_dd_pct: -9.15, calmar: 4.18, pf: 1.69, trades: 214, win_rate: 54.7 },
    metrics_oos: { ret_pct: 34.62, cagr_pct: 51.4, sharpe: 1.84, sortino: 2.74, max_dd_pct: -8.41, calmar: 6.11, pf: 1.58, trades: 142, win_rate: 52.8 },
    costs_paid_pct: { fees: 3.42, slippage: 1.68, funding: 1.15, borrow: 0 },
    stress_2x_costs: { oos_ret_pct: 25.18, oos_sharpe: 1.37 },
    yearly_ret_pct: { '2023': 36.84, '2024': 44.12 },
    worst_3_drawdowns: [],
  },
  {
    run_id: '20261223_1505_orb_nvda_5m_e104f92c',
    strategy: 'opening_range_breakout',
    market: 'moomoo_us_stock',
    verdict: 'PASS',
    fail_reasons: [],
    universe: { symbol: 'NVDA', tf: '5m', start: '2024-01-02', end: '2024-11-29', bars: 17940 },
    split: { is_end: '2024-07-15', oos_start: '2024-07-15' },
    metrics_is: { ret_pct: 31.8, cagr_pct: 66.2, sharpe: 1.92, sortino: 2.86, max_dd_pct: -7.4, calmar: 4.95, pf: 1.61, trades: 128, win_rate: 56.2 },
    metrics_oos: { ret_pct: 27.4, cagr_pct: 78.1, sharpe: 1.61, sortino: 2.38, max_dd_pct: -6.92, calmar: 5.42, pf: 1.49, trades: 94, win_rate: 53.2 },
    costs_paid_pct: { fees: 1.12, slippage: 1.85, funding: 0, borrow: 0.64 },
    stress_2x_costs: { oos_ret_pct: 20.15, oos_sharpe: 1.19 },
    yearly_ret_pct: { '2024': 67.97 },
    worst_3_drawdowns: [],
  },
];

const sampleTrades: Trade[] = [
  { id: 1, entry_time: '2024-01-10T10:00:00Z', exit_time: '2024-01-10T14:00:00Z', side: 'long', qty: 0.1, entry_px: 45000, exit_px: 46000, pnl: 95.5, ret_pct: 2.12, fees: 4.5, reason: 'tp' },
  { id: 2, entry_time: '2024-01-25T08:00:00Z', exit_time: '2024-01-25T16:00:00Z', side: 'short', qty: 0.1, entry_px: 44000, exit_px: 45800, pnl: -185.2, ret_pct: -4.21, fees: 5.2, reason: 'sl' },
  { id: 3, entry_time: '2024-02-12T12:00:00Z', exit_time: '2024-02-13T00:00:00Z', side: 'long', qty: 0.1, entry_px: 47000, exit_px: 45200, pnl: -184.0, ret_pct: -3.91, fees: 4.0, reason: 'sl' },
  { id: 4, entry_time: '2024-02-20T09:00:00Z', exit_time: '2024-02-20T15:00:00Z', side: 'short', qty: 0.1, entry_px: 46500, exit_px: 45900, pnl: 55.4, ret_pct: 1.19, fees: 4.6, reason: 'signal' },
];

test('computeOverviewKpis aggregates total, pass count, and best OOS metrics', () => {
  const kpis = computeOverviewKpis(sampleRuns);
  assert.equal(kpis.totalRuns, 3);
  assert.equal(kpis.passCount, 2);
  assert.equal(kpis.bestOosSharpe?.value, 1.84);
  assert.equal(kpis.bestOosSharpe?.runId, '20261223_2215_vol_breakout_btc_30m_9c4e21ab');
  assert.equal(kpis.bestOosReturn?.value, 34.62);
});

test('computeOverviewKpis handles empty runs gracefully', () => {
  const kpis = computeOverviewKpis([]);
  assert.equal(kpis.totalRuns, 0);
  assert.equal(kpis.passCount, 0);
  assert.equal(kpis.bestOosSharpe, null);
  assert.equal(kpis.bestOosReturn, null);
});

test('filterAndSortRuns filters by market, verdict, search query and sorts by oos_sharpe', () => {
  const base: LeaderboardFilters = {
    market: '',
    strategy: '',
    symbol: '',
    tf: '',
    verdict: '',
    q: '',
    sort: 'oos_sharpe',
    order: 'desc',
  };

  const sorted = filterAndSortRuns(sampleRuns, base);
  assert.equal(sorted[0].run_id, '20261223_2215_vol_breakout_btc_30m_9c4e21ab');
  assert.equal(sorted[2].run_id, '20261224_0218_smoke_btc_30m_0460a6fe');

  const passOnly = filterAndSortRuns(sampleRuns, { ...base, verdict: 'PASS' });
  assert.equal(passOnly.length, 2);

  const stockOnly = filterAndSortRuns(sampleRuns, { ...base, market: 'moomoo_us_stock' });
  assert.equal(stockOnly.length, 1);
  assert.equal(stockOnly[0].universe.symbol, 'NVDA');

  const searchFail = filterAndSortRuns(sampleRuns, { ...base, q: '2x_cost_negative' });
  assert.equal(searchFail.length, 1);
  assert.equal(searchFail[0].strategy, 'sma_cross');
});

test('filterAndPaginateTrades handles date range, side, reason, outcome, and worstN preset', () => {
  const byDate = filterAndPaginateTrades('run1', sampleTrades, {
    from: '2024-01-23',
    to: '2024-03-01',
    page: 1,
    pageSize: 25,
  });
  assert.equal(byDate.total, 3);

  const shortSl = filterAndPaginateTrades('run1', sampleTrades, {
    side: 'short',
    reason: 'sl',
  });
  assert.equal(shortSl.total, 1);
  assert.equal(shortSl.items[0].id, 2);

  const worst2 = filterAndPaginateTrades('run1', sampleTrades, { worstN: 2 });
  assert.equal(worst2.total, 2);
  assert.equal(worst2.items[0].id, 2);
  assert.equal(worst2.items[1].id, 3);

  const winners = filterAndPaginateTrades('run1', sampleTrades, { outcome: 'winners' });
  assert.equal(winners.total, 2);
  assert.ok(winners.items.every((t) => t.pnl > 0));
});

test('extractFilterOptions and formatting helpers work accurately', () => {
  const opts = extractFilterOptions(sampleRuns);
  assert.ok(opts.markets.includes('bybit_perp'));
  assert.ok(opts.markets.includes('bybit_spot'));
  assert.ok(opts.markets.includes('moomoo_us_stock'));
  assert.deepEqual(opts.symbols, ['BTCUSDT', 'NVDA']);

  assert.equal(computeTotalCostsPct(sampleRuns[2].costs_paid_pct), 3.61);
  assert.equal(formatPct(12.345), '+12.35%');
  assert.equal(formatPct(-9.79), '-9.79%');
  assert.equal(formatPnl(1250.5), '+$1,250.50');
  assert.equal(formatPnl(-185.2), '-$185.20');
});
