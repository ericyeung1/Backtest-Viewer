import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ActiveDataMode, HandoffData, RunSummary } from './types/backtest';
import { fetchHandoff, fetchRuns } from './data/client';
import { useTheme } from './hooks/useTheme';
import { Layout } from './components/Layout';
import { StatusPage } from './pages/StatusPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { RunDetailPage } from './pages/RunDetailPage';
import { TradesPage } from './pages/TradesPage';

function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const [handoff, setHandoff] = useState<HandoffData | null>(null);
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [dataMode, setDataMode] = useState<ActiveDataMode>('static');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [handoffRes, runsRes] = await Promise.all([
          fetchHandoff(),
          fetchRuns(),
        ]);
        if (!active) return;
        setHandoff(handoffRes);
        setRuns(runsRes.runs);
        setDataMode(runsRes.mode);
      } catch {
        // Fallback cleanly to empty state
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const latestRunId = handoff?.auto?.run_id || runs[0]?.run_id;

  return (
    <Layout
      theme={theme}
      onToggleTheme={toggleTheme}
      latestRunId={latestRunId}
      dataMode={dataMode}
    >
      <Routes>
        <Route
          path="/"
          element={<StatusPage handoff={handoff} runs={runs} loading={loading} />}
        />
        <Route
          path="/runs"
          element={<LeaderboardPage runs={runs} loading={loading} />}
        />
        <Route
          path="/runs/:runId"
          element={<RunDetailPage isDark={theme === 'dark'} />}
        />
        <Route path="/runs/:runId/trades" element={<TradesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
