import type {
  ActiveDataMode,
  EquityPoint,
  HandoffData,
  RunDetail,
  RunSummary,
  Trade,
  TradesMeta,
  TradesQuery,
  TradesResponse,
} from '../types/backtest';
import { filterAndPaginateTrades } from '../utils/backtestLogic';

const STATIC_BASE = (import.meta.env.VITE_STATIC_DATA_BASE || '/dist-data').replace(/\/$/, '');
const CONFIGURED_MODE = (import.meta.env.VITE_DATA_MODE || 'auto').toLowerCase();

let resolvedModePromise: Promise<ActiveDataMode> | null = null;
const staticTradesCache = new Map<string, Trade[]>();

export async function detectDataMode(): Promise<ActiveDataMode> {
  if (CONFIGURED_MODE === 'static') return 'static';
  if (CONFIGURED_MODE === 'live') return 'live';

  if (!resolvedModePromise) {
    resolvedModePromise = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1100);
      try {
        const res = await fetch('/api/health', {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.status === 'ok' && data.mode === 'live') {
            return 'live';
          }
        }
      } catch {
        // Live FastAPI backend not reachable — fall back to static export mode
      } finally {
        clearTimeout(timeout);
      }
      return 'static';
    })();
  }
  return resolvedModePromise;
}

export async function fetchHandoff(): Promise<HandoffData> {
  const mode = await detectDataMode();
  const url = mode === 'live' ? '/api/handoff' : `${STATIC_BASE}/handoff.json`;
  const res = await fetch(url);
  if (!res.ok) {
    return {
      exists: false,
      auto: {
        status: 'IDLE',
        timestamp_utc: '',
        command: '',
        run_id: '',
        verdict: '',
        headline_metrics: {},
        cached_datasets: [],
        raw: '',
      },
      notes: {
        goal: '',
        dead_ends: [],
        next_steps: [],
        raw: '',
      },
    };
  }
  return (await res.json()) as HandoffData;
}

export async function fetchRuns(): Promise<{ runs: RunSummary[]; mode: ActiveDataMode; exportedAt?: string }> {
  const mode = await detectDataMode();
  if (mode === 'live') {
    const res = await fetch('/api/runs');
    if (!res.ok) throw new Error('Failed to load backtest runs from API');
    const data = await res.json();
    return { runs: (data.runs ?? []) as RunSummary[], mode };
  }

  const res = await fetch(`${STATIC_BASE}/index.json`);
  if (!res.ok) {
    return { runs: [], mode };
  }
  const data = await res.json();
  return {
    runs: (data.runs ?? []) as RunSummary[],
    mode,
    exportedAt: data.exported_at as string | undefined,
  };
}

export async function fetchRunDetail(runId: string): Promise<RunDetail | null> {
  const safeId = encodeURIComponent(runId);
  const mode = await detectDataMode();

  if (mode === 'live') {
    const res = await fetch(`/api/runs/${safeId}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Failed to load run detail');
    return (await res.json()) as RunDetail;
  }

  const summaryRes = await fetch(`${STATIC_BASE}/runs/${safeId}/summary.json`);
  if (!summaryRes.ok) return null;
  const summary = (await summaryRes.json()) as RunSummary;

  let configYaml = '';
  if (summary.artifacts?.has_config !== false) {
    try {
      const cfgRes = await fetch(`${STATIC_BASE}/runs/${safeId}/config.yaml`);
      if (cfgRes.ok) {
        configYaml = await cfgRes.text();
      }
    } catch {
      configYaml = '';
    }
  }

  return {
    ...summary,
    config_yaml: configYaml,
  };
}

export async function fetchEquitySeries(runId: string): Promise<EquityPoint[] | null> {
  const safeId = encodeURIComponent(runId);
  const mode = await detectDataMode();
  const url =
    mode === 'live'
      ? `/api/runs/${safeId}/equity.json`
      : `${STATIC_BASE}/runs/${safeId}/equity.json`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? (data as EquityPoint[]) : null;
  } catch {
    return null;
  }
}

export async function getEquityPngUrl(runId: string): Promise<string> {
  const safeId = encodeURIComponent(runId);
  const mode = await detectDataMode();
  return mode === 'live'
    ? `/api/runs/${safeId}/equity.png`
    : `${STATIC_BASE}/runs/${safeId}/equity.png`;
}

async function loadAllStaticTrades(runId: string, meta: TradesMeta): Promise<Trade[]> {
  const cached = staticTradesCache.get(runId);
  if (cached) return cached;

  const safeId = encodeURIComponent(runId);
  const pageNumbers = Array.from({ length: meta.pages }, (_, i) => i + 1);
  const chunks = await Promise.all(
    pageNumbers.map(async (p) => {
      const res = await fetch(`${STATIC_BASE}/runs/${safeId}/trades/page_${p}.json`);
      if (!res.ok) return [] as Trade[];
      return (await res.json()) as Trade[];
    }),
  );
  const combined = chunks.flat();
  staticTradesCache.set(runId, combined);
  return combined;
}

export async function fetchTrades(runId: string, query: TradesQuery): Promise<TradesResponse> {
  const safeId = encodeURIComponent(runId);
  const mode = await detectDataMode();
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, query.pageSize ?? 25));

  if (mode === 'live') {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('page_size', String(pageSize));
    if (query.from) params.set('from', query.from);
    if (query.to) params.set('to', query.to);
    if (query.side) params.set('side', query.side);
    if (query.reason) params.set('reason', query.reason);
    if (query.outcome) params.set('outcome', query.outcome);
    if (query.worstN) params.set('worst_n', String(query.worstN));
    if (query.sort) params.set('sort', query.sort);
    if (query.order) params.set('order', query.order);

    const res = await fetch(`/api/runs/${safeId}/trades?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to load trades');
    return (await res.json()) as TradesResponse;
  }

  // Static export mode: read meta.json first
  const metaRes = await fetch(`${STATIC_BASE}/runs/${safeId}/trades/meta.json`);
  if (!metaRes.ok) {
    return {
      run_id: runId,
      total: 0,
      page: 1,
      page_size: pageSize,
      pages: 0,
      reasons: [],
      min_t: null,
      max_t: null,
      items: [],
    };
  }

  const meta = (await metaRes.json()) as TradesMeta;
  if (meta.total === 0) {
    return {
      run_id: runId,
      total: 0,
      page: 1,
      page_size: pageSize,
      pages: 0,
      reasons: [],
      min_t: null,
      max_t: null,
      items: [],
    };
  }

  const hasFilters = Boolean(
    query.from || query.to || query.side || query.reason || query.outcome,
  );

  // Fast path: "Worst N" preset with no extra filters uses pre-exported worst_20 directly
  if (query.worstN && query.worstN <= meta.worst_20.length && !hasFilters) {
    const slice = meta.worst_20.slice(0, query.worstN);
    const total = slice.length;
    const pages = Math.ceil(total / pageSize);
    const start = (Math.min(page, pages) - 1) * pageSize;
    return {
      run_id: runId,
      total,
      page: Math.min(page, pages),
      page_size: pageSize,
      pages,
      reasons: meta.reasons,
      min_t: meta.min_t,
      max_t: meta.max_t,
      items: slice.slice(start, start + pageSize),
    };
  }

  const allTrades = await loadAllStaticTrades(runId, meta);
  return filterAndPaginateTrades(runId, allTrades, { ...query, page, pageSize });
}
