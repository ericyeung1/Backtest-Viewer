"""Read-only filesystem reader & parser for immutable backtest artifacts.

Strictly read-only: never mutates BACKTEST_RESULTS_DIR, BACKTEST_EXPERIMENTS_MD,
or BACKTEST_HANDOFF_MD, and never reads .env, credentials, or raw OHLCV data/.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

try:
    import pandas as pd  # type: ignore
except ImportError:  # pragma: no cover
    pd = None

try:
    import pyarrow.parquet as pq  # type: ignore
except ImportError:  # pragma: no cover
    pq = None

try:
    import yaml  # type: ignore
except ImportError:  # pragma: no cover
    yaml = None

RUN_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
AUTO_BLOCK_RE = re.compile(r"<!--\s*AUTO:START\s*-->(.*?)<!--\s*AUTO:END\s*-->", re.DOTALL | re.IGNORECASE)
NOTES_BLOCK_RE = re.compile(r"<!--\s*NOTES:START\s*-->(.*?)<!--\s*NOTES:END\s*-->", re.DOTALL | re.IGNORECASE)

# Explicit allowlist of artifact filenames permitted inside a run directory
ALLOWED_RUN_FILES = frozenset({
    "summary.json",
    "config_snapshot.yaml",
    "equity.png",
    "equity.json",
    "trades.parquet",
})


def validate_run_id(run_id: str) -> str:
    """Validate run_id to prevent path traversal or injection."""
    if not run_id or ".." in run_id or "/" in run_id or "\\" in run_id:
        raise ValueError("Invalid run_id")
    if not RUN_ID_PATTERN.match(run_id):
        raise ValueError("Invalid run_id format")
    return run_id


def parse_handoff_markdown(content: str) -> dict[str, Any]:
    """Parse HANDOFF.md AUTO and NOTES blocks into structured JSON."""
    auto_match = AUTO_BLOCK_RE.search(content)
    notes_match = NOTES_BLOCK_RE.search(content)
    auto_raw = auto_match.group(1).strip() if auto_match else ""
    notes_raw = notes_match.group(1).strip() if notes_match else ""

    status = "IDLE"
    timestamp_utc = ""
    command = ""
    last_run_id = ""
    verdict = ""
    headline_metrics: dict[str, str] = {}
    cached_datasets: list[str] = []

    in_datasets = False
    for raw_line in auto_raw.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        lower = line.lower()

        if lower.startswith("#") and "cached" in lower:
            in_datasets = True
            continue
        if "cached dataset" in lower and line.endswith(":"):
            in_datasets = True
            continue

        if in_datasets and (line.startswith("-") or line.startswith("*")):
            cached_datasets.append(line.lstrip("-* ").strip("` "))
            continue
        if in_datasets and not (line.startswith("-") or line.startswith("*")):
            in_datasets = False

        cleaned = line.lstrip("-* ").strip()
        if ":" in cleaned:
            key, val = cleaned.split(":", 1)
            k = key.strip("*_` ").lower()
            v = val.strip().strip("`")
            if k in {"status", "last status", "job status"}:
                upper_v = v.upper()
                if "FAIL" in upper_v or "ERR" in upper_v:
                    status = "FAILED"
                elif "OK" in upper_v or "PASS" in upper_v or "SUCCESS" in upper_v:
                    status = "OK"
                else:
                    status = "IDLE"
            elif k in {"timestamp", "utc", "timestamp_utc", "updated", "last_run_utc"}:
                timestamp_utc = v
            elif k in {"command", "last command", "cmd"}:
                command = v
            elif k in {"run_id", "last run", "last_run_id"}:
                last_run_id = v
            elif k == "verdict":
                verdict = v.upper()
            elif k in {"cached datasets", "datasets"} and v:
                cached_datasets.extend([item.strip("` ") for item in v.split(",") if item.strip()])
            elif k in {"headline", "metrics", "oos_sharpe", "oos_ret_pct", "oos_dd_pct", "pf", "trades"}:
                headline_metrics[key.strip("*_` ")] = v

    goal = ""
    dead_ends: list[str] = []
    next_steps: list[str] = []
    section = ""
    for raw_line in notes_raw.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        lower = line.lower().lstrip("#* ").rstrip(":")
        if "goal" in lower and (line.startswith("#") or line.endswith(":") or line.startswith("**")):
            section = "goal"
            if ":" in line and not line.endswith(":"):
                goal = line.split(":", 1)[1].strip(" *")
            continue
        if "dead end" in lower:
            section = "dead_ends"
            continue
        if "next" in lower and ("step" in lower or "todo" in lower or "action" in lower):
            section = "next_steps"
            continue

        item = re.sub(r"^([-*]|\d+\.)\s+", "", line).strip()
        if section == "goal":
            goal = f"{goal} {item}".strip() if goal else item
        elif section == "dead_ends":
            dead_ends.append(item)
        elif section == "next_steps":
            next_steps.append(item)
        elif not goal:
            goal = item

    return {
        "exists": bool(content.strip()),
        "auto": {
            "status": status,
            "timestamp_utc": timestamp_utc,
            "command": command,
            "run_id": last_run_id,
            "verdict": verdict,
            "headline_metrics": headline_metrics,
            "cached_datasets": cached_datasets,
            "raw": auto_raw,
        },
        "notes": {
            "goal": goal,
            "dead_ends": dead_ends,
            "next_steps": next_steps,
            "raw": notes_raw,
        },
    }


def _safe_float(val: str, default: float = 0.0) -> float:
    cleaned = val.strip().replace("%", "").replace(",", "")
    try:
        return float(cleaned)
    except ValueError:
        return default


def _safe_int(val: str, default: int = 0) -> int:
    cleaned = val.strip().replace(",", "")
    try:
        return int(float(cleaned))
    except ValueError:
        return default


def parse_experiments_markdown(content: str) -> list[dict[str, Any]]:
    """Parse EXPERIMENTS.md leaderboard table into fallback run summaries."""
    rows: list[dict[str, Any]] = []
    headers: list[str] = []

    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line.startswith("|") or not line.endswith("|"):
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        if all(set(c) <= {"-", ":", " "} for c in cells):
            continue
        if not headers:
            headers = [c.lower().replace(" ", "_") for c in cells]
            continue
        if len(cells) < 5:
            continue

        record = {headers[i]: cells[i] if i < len(cells) else "" for i in range(len(headers))}
        run_id = record.get("run_id", "").strip("` ")
        if not run_id:
            continue

        period = record.get("period", "")
        start_date, end_date = "", ""
        if ".." in period:
            parts = period.split("..", 1)
            start_date, end_date = parts[0].strip(), parts[1].strip()
        elif " to " in period:
            parts = period.split(" to ", 1)
            start_date, end_date = parts[0].strip(), parts[1].strip()

        verdict_raw = record.get("verdict", "FAIL").strip("`* ").upper()
        verdict = "PASS" if "PASS" in verdict_raw else "FAIL"

        rows.append({
            "run_id": run_id,
            "strategy": record.get("strategy", "unknown"),
            "market": record.get("market", "unknown"),
            "verdict": verdict,
            "fail_reasons": [],
            "universe": {
                "symbol": record.get("symbol", ""),
                "tf": record.get("tf", ""),
                "start": start_date,
                "end": end_date,
                "bars": 0,
            },
            "split": {"is_end": "", "oos_start": ""},
            "metrics_is": {
                "ret_pct": 0.0,
                "cagr_pct": 0.0,
                "sharpe": _safe_float(record.get("is_sharpe", "0")),
                "sortino": 0.0,
                "max_dd_pct": 0.0,
                "calmar": 0.0,
                "pf": 0.0,
                "trades": 0,
                "win_rate": 0.0,
            },
            "metrics_oos": {
                "ret_pct": _safe_float(record.get("oos_ret%", record.get("oos_ret_pct", "0"))),
                "cagr_pct": 0.0,
                "sharpe": _safe_float(record.get("oos_sharpe", "0")),
                "sortino": 0.0,
                "max_dd_pct": _safe_float(record.get("oos_dd%", record.get("oos_dd_pct", "0"))),
                "calmar": 0.0,
                "pf": _safe_float(record.get("pf", "0")),
                "trades": _safe_int(record.get("trades", "0")),
                "win_rate": 0.0,
            },
            "costs_paid_pct": {"fees": 0.0, "slippage": 0.0, "funding": 0.0, "borrow": 0.0},
            "stress_2x_costs": {"oos_ret_pct": 0.0, "oos_sharpe": 0.0},
            "yearly_ret_pct": {},
            "worst_3_drawdowns": [],
            "notes": record.get("notes", ""),
            "source": "experiments_md",
        })

    return rows


class ArtifactStore:
    """Strictly read-only interface over backtest result directories."""

    def __init__(
        self,
        results_dir: str | Path | None = None,
        experiments_md: str | Path | None = None,
        handoff_md: str | Path | None = None,
    ) -> None:
        raw_results = results_dir if results_dir is not None else os.environ.get("BACKTEST_RESULTS_DIR", "")
        raw_experiments = experiments_md if experiments_md is not None else os.environ.get("BACKTEST_EXPERIMENTS_MD", "")
        raw_handoff = handoff_md if handoff_md is not None else os.environ.get("BACKTEST_HANDOFF_MD", "")

        self.results_dir = Path(raw_results).expanduser().resolve() if str(raw_results).strip() else None
        self.experiments_md = Path(raw_experiments).expanduser().resolve() if str(raw_experiments).strip() else None
        self.handoff_md = Path(raw_handoff).expanduser().resolve() if str(raw_handoff).strip() else None

    def _resolve_run_file(self, run_id: str, filename: str) -> Path | None:
        """Confine file access strictly to allowlisted files inside results_dir/<run_id>/."""
        if filename not in ALLOWED_RUN_FILES:
            raise ValueError(f"Disallowed artifact filename: {filename}")
        safe_id = validate_run_id(run_id)
        if not self.results_dir or not self.results_dir.is_dir():
            return None

        base = self.results_dir.resolve()
        run_dir = (base / safe_id).resolve()
        # Strict path confinement check
        if run_dir.parent != base or not run_dir.is_dir():
            return None

        target = (run_dir / filename).resolve()
        if target.parent != run_dir or not target.is_file():
            return None
        return target

    def get_handoff(self) -> dict[str, Any]:
        if self.handoff_md and self.handoff_md.is_file():
            content = self.handoff_md.read_text(encoding="utf-8", errors="replace")
            return parse_handoff_markdown(content)
        return parse_handoff_markdown("")

    def _experiments_notes_map(self) -> tuple[dict[str, str], list[dict[str, Any]]]:
        if not self.experiments_md or not self.experiments_md.is_file():
            return {}, []
        content = self.experiments_md.read_text(encoding="utf-8", errors="replace")
        parsed = parse_experiments_markdown(content)
        return {row["run_id"]: row.get("notes", "") for row in parsed}, parsed

    def load_all_runs(self) -> list[dict[str, Any]]:
        notes_map, fallback_rows = self._experiments_notes_map()
        runs: list[dict[str, Any]] = []
        seen_ids: set[str] = set()

        if self.results_dir and self.results_dir.is_dir():
            base = self.results_dir.resolve()
            for entry in sorted(base.iterdir(), key=lambda p: p.name, reverse=True):
                if not entry.is_dir() or not RUN_ID_PATTERN.match(entry.name):
                    continue
                summary_path = self._resolve_run_file(entry.name, "summary.json")
                if not summary_path:
                    continue
                try:
                    data = json.loads(summary_path.read_text(encoding="utf-8"))
                except (OSError, json.JSONDecodeError):
                    continue
                if not isinstance(data, dict):
                    continue
                run_id = str(data.get("run_id") or entry.name)
                data["run_id"] = run_id
                data["notes"] = notes_map.get(run_id, data.get("notes", ""))
                data["artifacts"] = {
                    "has_equity_png": self._resolve_run_file(entry.name, "equity.png") is not None,
                    "has_equity_json": self._resolve_run_file(entry.name, "equity.json") is not None,
                    "has_trades": self._resolve_run_file(entry.name, "trades.parquet") is not None,
                    "has_config": self._resolve_run_file(entry.name, "config_snapshot.yaml") is not None,
                }
                runs.append(data)
                seen_ids.add(run_id)

        if not runs and fallback_rows:
            for row in fallback_rows:
                row["artifacts"] = {
                    "has_equity_png": False,
                    "has_equity_json": False,
                    "has_trades": False,
                    "has_config": False,
                }
                runs.append(row)
        else:
            for row in fallback_rows:
                if row["run_id"] not in seen_ids:
                    row["artifacts"] = {
                        "has_equity_png": False,
                        "has_equity_json": False,
                        "has_trades": False,
                        "has_config": False,
                    }
                    runs.append(row)

        return runs

    def list_runs(
        self,
        market: str | None = None,
        strategy: str | None = None,
        symbol: str | None = None,
        tf: str | None = None,
        verdict: str | None = None,
        q: str | None = None,
        sort: str = "run_id",
        order: str = "desc",
    ) -> list[dict[str, Any]]:
        runs = self.load_all_runs()
        filtered: list[dict[str, Any]] = []
        q_lower = q.strip().lower() if q else ""

        for run in runs:
            universe = run.get("universe") or {}
            if market and run.get("market") != market:
                continue
            if strategy and run.get("strategy") != strategy:
                continue
            if symbol and universe.get("symbol") != symbol:
                continue
            if tf and universe.get("tf") != tf:
                continue
            if verdict and str(run.get("verdict", "")).upper() != verdict.upper():
                continue
            if q_lower:
                haystack = " ".join([
                    str(run.get("run_id", "")),
                    str(run.get("strategy", "")),
                    str(run.get("market", "")),
                    str(universe.get("symbol", "")),
                    str(universe.get("tf", "")),
                    str(run.get("notes", "")),
                ]).lower()
                if q_lower not in haystack:
                    continue
            filtered.append(run)

        def sort_key(item: dict[str, Any]) -> Any:
            oos = item.get("metrics_oos") or {}
            if sort == "oos_sharpe":
                return float(oos.get("sharpe", -1e9))
            if sort == "oos_ret_pct":
                return float(oos.get("ret_pct", -1e9))
            if sort == "oos_dd_pct":
                return float(oos.get("max_dd_pct", -1e9))
            if sort == "pf":
                return float(oos.get("pf", -1e9))
            if sort == "trades":
                return int(oos.get("trades", 0))
            return str(item.get("run_id", ""))

        filtered.sort(key=sort_key, reverse=(order.lower() != "asc"))
        return filtered

    def get_run_detail(self, run_id: str) -> dict[str, Any] | None:
        safe_id = validate_run_id(run_id)
        summary_path = self._resolve_run_file(safe_id, "summary.json")
        if not summary_path:
            # Check EXPERIMENTS.md fallback
            for run in self.load_all_runs():
                if run.get("run_id") == safe_id:
                    return {**run, "config_yaml": ""}
            return None

        data = json.loads(summary_path.read_text(encoding="utf-8"))
        notes_map, _ = self._experiments_notes_map()
        data["run_id"] = str(data.get("run_id") or safe_id)
        data["notes"] = notes_map.get(data["run_id"], data.get("notes", ""))

        config_path = self._resolve_run_file(safe_id, "config_snapshot.yaml")
        config_yaml = config_path.read_text(encoding="utf-8", errors="replace") if config_path else ""
        config_parsed = None
        if config_yaml and yaml is not None:
            try:
                config_parsed = yaml.safe_load(config_yaml)
            except Exception:
                config_parsed = None

        data["config_yaml"] = config_yaml
        data["config_parsed"] = config_parsed
        data["artifacts"] = {
            "has_equity_png": self._resolve_run_file(safe_id, "equity.png") is not None,
            "has_equity_json": self._resolve_run_file(safe_id, "equity.json") is not None,
            "has_trades": self._resolve_run_file(safe_id, "trades.parquet") is not None,
            "has_config": bool(config_yaml),
        }
        return data

    def get_equity_png_path(self, run_id: str) -> Path | None:
        return self._resolve_run_file(run_id, "equity.png")

    def get_equity_json(self, run_id: str) -> list[dict[str, Any]] | None:
        path = self._resolve_run_file(run_id, "equity.json")
        if not path:
            return None
        return json.loads(path.read_text(encoding="utf-8"))

    def read_trades_df(self, run_id: str):
        path = self._resolve_run_file(run_id, "trades.parquet")
        if not path:
            return None
        if pq is None or pd is None:
            raise RuntimeError("pyarrow and pandas are required to read trades.parquet")
        table = pq.read_table(path)
        return table.to_pandas()

    def query_trades(
        self,
        run_id: str,
        page: int = 1,
        page_size: int = 25,
        date_from: str | None = None,
        date_to: str | None = None,
        side: str | None = None,
        reason: str | None = None,
        outcome: str | None = None,
        worst_n: int | None = None,
        sort: str = "entry_time",
        order: str = "desc",
    ) -> dict[str, Any]:
        safe_page = max(1, page)
        safe_size = max(1, min(100, page_size))
        df = self.read_trades_df(run_id)
        if df is None or len(df) == 0:
            return {
                "run_id": run_id,
                "total": 0,
                "page": safe_page,
                "page_size": safe_size,
                "pages": 0,
                "reasons": [],
                "min_t": None,
                "max_t": None,
                "items": [],
            }

        df = df.copy()
        df["entry_time_str"] = df["entry_time"].astype(str)
        df["exit_time_str"] = df["exit_time"].astype(str)
        reasons = sorted(df["reason"].dropna().astype(str).unique().tolist()) if "reason" in df.columns else []
        min_t = str(df["entry_time_str"].min()) if len(df) else None
        max_t = str(df["exit_time_str"].max()) if len(df) else None

        if date_from:
            df = df[df["entry_time_str"] >= date_from]
        if date_to:
            bound = f"{date_to}T23:59:59" if len(date_to) == 10 else date_to
            df = df[df["entry_time_str"] <= bound]
        if side and side in {"long", "short"}:
            df = df[df["side"].astype(str).str.lower() == side]
        if reason:
            df = df[df["reason"].astype(str).str.lower() == reason.lower()]
        if outcome == "winners":
            df = df[df["pnl"] > 0]
        elif outcome == "losers":
            df = df[df["pnl"] < 0]

        if worst_n and worst_n > 0:
            df = df.sort_values(by="pnl", ascending=True).head(min(worst_n, 200))
        else:
            sort_col = sort if sort in df.columns else "entry_time"
            df = df.sort_values(by=sort_col, ascending=(order.lower() == "asc"))

        total = int(len(df))
        pages = (total + safe_size - 1) // safe_size if total > 0 else 0
        start = (safe_page - 1) * safe_size
        page_df = df.iloc[start : start + safe_size]

        items: list[dict[str, Any]] = []
        for idx, row in page_df.iterrows():
            items.append({
                "id": int(idx) + 1,
                "entry_time": str(row.get("entry_time", "")),
                "exit_time": str(row.get("exit_time", "")),
                "side": str(row.get("side", "long")).lower(),
                "qty": float(row.get("qty", 0.0)),
                "entry_px": float(row.get("entry_px", 0.0)),
                "exit_px": float(row.get("exit_px", 0.0)),
                "pnl": float(row.get("pnl", 0.0)),
                "ret_pct": float(row.get("ret_pct", 0.0)),
                "fees": float(row.get("fees", 0.0)),
                "reason": str(row.get("reason", "signal")).lower(),
            })

        return {
            "run_id": run_id,
            "total": total,
            "page": safe_page,
            "page_size": safe_size,
            "pages": pages,
            "reasons": reasons,
            "min_t": min_t,
            "max_t": max_t,
            "items": items,
        }
