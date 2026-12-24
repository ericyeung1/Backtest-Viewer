export type Verdict = 'PASS' | 'FAIL';

export type JobStatus = 'OK' | 'FAILED' | 'IDLE';

export type TradeSide = 'long' | 'short';

export type TradeReason = 'signal' | 'sl' | 'tp' | 'eod' | string;

export interface UniverseInfo {
  symbol: string;
  tf: string;
  start: string;
  end: string;
  bars: number;
}

export interface SplitInfo {
  is_end: string;
  oos_start: string;
}

export interface RunMetrics {
  ret_pct: number;
  cagr_pct: number;
  sharpe: number;
  sortino: number;
  max_dd_pct: number;
  calmar: number;
  pf: number;
  trades: number;
  win_rate: number;
}

export interface CostsPaidPct {
  fees: number;
  slippage: number;
  funding: number;
  borrow: number;
}

export interface Stress2xCosts {
  oos_ret_pct: number;
  oos_sharpe: number;
}

export interface DrawdownWindow {
  start: string;
  trough: string;
  dd_pct: number;
  days: number;
}

export interface ArtifactFlags {
  has_equity_png: boolean;
  has_equity_json: boolean;
  has_trades: boolean;
  has_config: boolean;
}

export interface RunSummary {
  run_id: string;
  strategy: string;
  market: string;
  verdict: Verdict;
  fail_reasons: string[];
  universe: UniverseInfo;
  split: SplitInfo;
  metrics_is: RunMetrics;
  metrics_oos: RunMetrics;
  costs_paid_pct: CostsPaidPct;
  stress_2x_costs: Stress2xCosts;
  yearly_ret_pct: Record<string, number>;
  worst_3_drawdowns: DrawdownWindow[];
  notes?: string;
  artifacts?: ArtifactFlags;
}

export interface RunDetail extends RunSummary {
  config_yaml: string;
}

export interface HandoffAuto {
  status: JobStatus;
  timestamp_utc: string;
  command: string;
  run_id: string;
  verdict: string;
  headline_metrics: Record<string, string>;
  cached_datasets: string[];
  raw: string;
}

export interface HandoffNotes {
  goal: string;
  dead_ends: string[];
  next_steps: string[];
  raw: string;
}

export interface HandoffData {
  exists: boolean;
  auto: HandoffAuto;
  notes: HandoffNotes;
}

export interface EquityPoint {
  t: string;
  equity: number;
  dd_pct: number;
}

export interface Trade {
  id: number;
  entry_time: string;
  exit_time: string;
  side: TradeSide;
  qty: number;
  entry_px: number;
  exit_px: number;
  pnl: number;
  ret_pct: number;
  fees: number;
  reason: TradeReason;
}

export interface TradesMeta {
  run_id: string;
  total: number;
  page_size: number;
  pages: number;
  reasons: string[];
  min_t: string | null;
  max_t: string | null;
  worst_20: Trade[];
}

export interface TradesQuery {
  page?: number;
  pageSize?: number;
  from?: string;
  to?: string;
  side?: '' | 'long' | 'short';
  reason?: string;
  outcome?: '' | 'winners' | 'losers';
  worstN?: number | null;
  sort?: 'entry_time' | 'pnl' | 'ret_pct' | 'fees';
  order?: 'asc' | 'desc';
}

export interface TradesResponse {
  run_id: string;
  total: number;
  page: number;
  page_size: number;
  pages: number;
  reasons: string[];
  min_t: string | null;
  max_t: string | null;
  items: Trade[];
}

export type SortField =
  | 'run_id'
  | 'oos_sharpe'
  | 'oos_ret_pct'
  | 'oos_dd_pct'
  | 'pf'
  | 'trades';

export type SortOrder = 'asc' | 'desc';

export interface LeaderboardFilters {
  market: string;
  strategy: string;
  symbol: string;
  tf: string;
  verdict: '' | 'PASS' | 'FAIL';
  q: string;
  sort: SortField;
  order: SortOrder;
}

export interface OverviewKpis {
  totalRuns: number;
  passCount: number;
  bestOosSharpe: { value: number; runId: string; symbol: string } | null;
  bestOosReturn: { value: number; runId: string; symbol: string } | null;
}

export type ActiveDataMode = 'live' | 'static';
