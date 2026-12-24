import type {
  CostsPaidPct,
  LeaderboardFilters,
  OverviewKpis,
  RunSummary,
  Trade,
  TradesQuery,
  TradesResponse,
} from '../types/backtest';

export function computeOverviewKpis(runs: RunSummary[]): OverviewKpis {
  const totalRuns = runs.length;
  let passCount = 0;
  let bestSharpe: { value: number; runId: string; symbol: string } | null = null;
  let bestRet: { value: number; runId: string; symbol: string } | null = null;

  for (const run of runs) {
    if (run.verdict === 'PASS') {
      passCount += 1;
    }
    const sharpe = Number(run.metrics_oos?.sharpe ?? 0);
    const ret = Number(run.metrics_oos?.ret_pct ?? 0);
    const symbol = run.universe?.symbol ?? '';

    if (bestSharpe === null || sharpe > bestSharpe.value) {
      bestSharpe = { value: sharpe, runId: run.run_id, symbol };
    }
    if (bestRet === null || ret > bestRet.value) {
      bestRet = { value: ret, runId: run.run_id, symbol };
    }
  }

  return {
    totalRuns,
    passCount,
    bestOosSharpe: bestSharpe,
    bestOosReturn: bestRet,
  };
}

export interface FilterOptions {
  markets: string[];
  strategies: string[];
  symbols: string[];
  tfs: string[];
}

export function extractFilterOptions(runs: RunSummary[]): FilterOptions {
  const markets = new Set<string>(['bybit_perp', 'bybit_spot', 'moomoo_us_stock']);
  const strategies = new Set<string>();
  const symbols = new Set<string>();
  const tfs = new Set<string>();

  for (const r of runs) {
    if (r.market) markets.add(r.market);
    if (r.strategy) strategies.add(r.strategy);
    if (r.universe?.symbol) symbols.add(r.universe.symbol);
    if (r.universe?.tf) tfs.add(r.universe.tf);
  }

  return {
    markets: Array.from(markets).sort(),
    strategies: Array.from(strategies).sort(),
    symbols: Array.from(symbols).sort(),
    tfs: Array.from(tfs).sort(),
  };
}

export function filterAndSortRuns(
  runs: RunSummary[],
  filters: LeaderboardFilters,
): RunSummary[] {
  const query = filters.q.trim().toLowerCase();

  const filtered = runs.filter((run) => {
    if (filters.market && run.market !== filters.market) return false;
    if (filters.strategy && run.strategy !== filters.strategy) return false;
    if (filters.symbol && run.universe?.symbol !== filters.symbol) return false;
    if (filters.tf && run.universe?.tf !== filters.tf) return false;
    if (filters.verdict && run.verdict !== filters.verdict) return false;
    if (query) {
      const hay = [
        run.run_id,
        run.strategy,
        run.market,
        run.universe?.symbol ?? '',
        run.universe?.tf ?? '',
        run.notes ?? '',
        ...(run.fail_reasons ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const dir = filters.order === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case 'oos_sharpe':
        return ((a.metrics_oos?.sharpe ?? 0) - (b.metrics_oos?.sharpe ?? 0)) * dir;
      case 'oos_ret_pct':
        return ((a.metrics_oos?.ret_pct ?? 0) - (b.metrics_oos?.ret_pct ?? 0)) * dir;
      case 'oos_dd_pct':
        return ((a.metrics_oos?.max_dd_pct ?? 0) - (b.metrics_oos?.max_dd_pct ?? 0)) * dir;
      case 'pf':
        return ((a.metrics_oos?.pf ?? 0) - (b.metrics_oos?.pf ?? 0)) * dir;
      case 'trades':
        return ((a.metrics_oos?.trades ?? 0) - (b.metrics_oos?.trades ?? 0)) * dir;
      case 'run_id':
      default:
        return a.run_id.localeCompare(b.run_id) * dir;
    }
  });
}

export function filterAndPaginateTrades(
  runId: string,
  allTrades: Trade[],
  query: TradesQuery,
): TradesResponse {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, query.pageSize ?? 25));
  const reasons = Array.from(new Set(allTrades.map((t) => t.reason))).sort();
  const minT = allTrades.length
    ? allTrades.reduce((acc, t) => (t.entry_time < acc ? t.entry_time : acc), allTrades[0].entry_time)
    : null;
  const maxT = allTrades.length
    ? allTrades.reduce((acc, t) => (t.exit_time > acc ? t.exit_time : acc), allTrades[0].exit_time)
    : null;

  let filtered = allTrades.filter((t) => {
    if (query.from && t.entry_time < query.from) return false;
    if (query.to) {
      const bound = query.to.length === 10 ? `${query.to}T23:59:59Z` : query.to;
      if (t.entry_time > bound) return false;
    }
    if (query.side && t.side !== query.side) return false;
    if (query.reason && t.reason !== query.reason) return false;
    if (query.outcome === 'winners' && t.pnl <= 0) return false;
    if (query.outcome === 'losers' && t.pnl >= 0) return false;
    return true;
  });

  if (query.worstN && query.worstN > 0) {
    filtered = [...filtered].sort((a, b) => a.pnl - b.pnl).slice(0, query.worstN);
  } else {
    const sortField = query.sort ?? 'entry_time';
    const dir = query.order === 'asc' ? 1 : -1;
    filtered = [...filtered].sort((a, b) => {
      if (sortField === 'entry_time') {
        return a.entry_time.localeCompare(b.entry_time) * dir;
      }
      return ((a[sortField] as number) - (b[sortField] as number)) * dir;
    });
  }

  const total = filtered.length;
  const pages = total > 0 ? Math.ceil(total / pageSize) : 0;
  const clampedPage = pages > 0 ? Math.min(page, pages) : 1;
  const start = (clampedPage - 1) * pageSize;

  return {
    run_id: runId,
    total,
    page: clampedPage,
    page_size: pageSize,
    pages,
    reasons,
    min_t: minT,
    max_t: maxT,
    items: filtered.slice(start, start + pageSize),
  };
}

export function computeTotalCostsPct(costs?: CostsPaidPct): number {
  if (!costs) return 0;
  return Number(
    ((costs.fees ?? 0) + (costs.slippage ?? 0) + (costs.funding ?? 0) + (costs.borrow ?? 0)).toFixed(2),
  );
}

export function formatPct(val: number | null | undefined, signed = true, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const sign = signed && val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}%`;
}

export function formatNumber(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return val.toFixed(decimals);
}

export function formatPnl(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}$${Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPrice(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const decimals = Math.abs(val) >= 100 ? 2 : 4;
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatTimestamp(ts: string | null | undefined): string {
  if (!ts) return '—';
  return ts.replace('T', ' ').replace('Z', ' UTC').slice(0, 16);
}

export function formatMarketLabel(market: string): string {
  switch (market) {
    case 'bybit_perp':
      return 'Bybit Perp';
    case 'bybit_spot':
      return 'Bybit Spot';
    case 'moomoo_us_stock':
      return 'Moomoo US';
    default:
      return market;
  }
}

export function formatFailReason(code: string): string {
  return code.replace(/_/g, ' ');
}

export function getSignClass(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val) || val === 0) {
    return 'text-slate-600 dark:text-slate-400';
  }
  return val > 0 ? 'metric-pos' : 'metric-neg';
}
