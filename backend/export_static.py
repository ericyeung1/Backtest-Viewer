"""Static exporter for remote phone viewing (Cloudflare Pages / Vercel).

Reads BACKTEST_RESULTS_DIR, BACKTEST_EXPERIMENTS_MD, and BACKTEST_HANDOFF_MD
strictly read-only and writes a clean static data tree into dist-data/.

Usage:
    python backend/export_static.py --out public/dist-data
"""

from __future__ import annotations

import argparse
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

try:
    from backend.artifacts import ArtifactStore, validate_run_id
except ImportError:
    from artifacts import ArtifactStore, validate_run_id


def compute_kpis(runs: list[dict[str, Any]]) -> dict[str, Any]:
    total_runs = len(runs)
    pass_count = sum(1 for r in runs if str(r.get("verdict", "")).upper() == "PASS")
    best_sharpe = None
    best_ret = None
    for r in runs:
        oos = r.get("metrics_oos") or {}
        sharpe = float(oos.get("sharpe", 0.0))
        ret = float(oos.get("ret_pct", 0.0))
        if best_sharpe is None or sharpe > best_sharpe:
            best_sharpe = sharpe
        if best_ret is None or ret > best_ret:
            best_ret = ret
    return {
        "total_runs": total_runs,
        "pass_count": pass_count,
        "best_oos_sharpe": best_sharpe,
        "best_oos_ret_pct": best_ret,
    }


def export_static(
    out_dir: Path,
    results_dir: str | None = None,
    experiments_md: str | None = None,
    handoff_md: str | None = None,
    page_size: int = 50,
) -> dict[str, Any]:
    store = ArtifactStore(
        results_dir=results_dir,
        experiments_md=experiments_md,
        handoff_md=handoff_md,
    )

    out_dir = out_dir.resolve()
    runs_out = out_dir / "runs"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    runs_out.mkdir(parents=True, exist_ok=True)

    handoff = store.get_handoff()
    (out_dir / "handoff.json").write_text(json.dumps(handoff, indent=2), encoding="utf-8")

    runs = store.load_all_runs()
    index_runs: list[dict[str, Any]] = []

    for run in runs:
        run_id = validate_run_id(str(run["run_id"]))
        run_target = runs_out / run_id
        run_target.mkdir(parents=True, exist_ok=True)

        detail = store.get_run_detail(run_id) or run
        config_yaml = detail.pop("config_yaml", "")
        detail.pop("config_parsed", None)

        if config_yaml:
            (run_target / "config.yaml").write_text(config_yaml, encoding="utf-8")

        png_path = store.get_equity_png_path(run_id)
        if png_path:
            shutil.copy2(png_path, run_target / "equity.png")

        equity_json = store.get_equity_json(run_id)
        if equity_json is not None:
            (run_target / "equity.json").write_text(json.dumps(equity_json), encoding="utf-8")

        trades_dir = run_target / "trades"
        trades_dir.mkdir(parents=True, exist_ok=True)
        trades_meta: dict[str, Any] = {
            "run_id": run_id,
            "total": 0,
            "page_size": page_size,
            "pages": 0,
            "reasons": [],
            "min_t": None,
            "max_t": None,
            "worst_20": [],
        }

        if detail.get("artifacts", {}).get("has_trades"):
            df = store.read_trades_df(run_id)
            if df is not None and len(df) > 0:
                df = df.copy()
                df["entry_time_str"] = df["entry_time"].astype(str)
                df["exit_time_str"] = df["exit_time"].astype(str)
                df = df.sort_values(by="entry_time_str", ascending=False).reset_index(drop=True)

                records: list[dict[str, Any]] = []
                for idx, row in df.iterrows():
                    records.append({
                        "id": int(idx) + 1,
                        "entry_time": str(row.get("entry_time", "")),
                        "exit_time": str(row.get("exit_time", "")),
                        "side": str(row.get("side", "long")).lower(),
                        "qty": round(float(row.get("qty", 0.0)), 6),
                        "entry_px": round(float(row.get("entry_px", 0.0)), 4),
                        "exit_px": round(float(row.get("exit_px", 0.0)), 4),
                        "pnl": round(float(row.get("pnl", 0.0)), 2),
                        "ret_pct": round(float(row.get("ret_pct", 0.0)), 4),
                        "fees": round(float(row.get("fees", 0.0)), 2),
                        "reason": str(row.get("reason", "signal")).lower(),
                    })

                total = len(records)
                pages = (total + page_size - 1) // page_size
                for page_num in range(1, pages + 1):
                    chunk = records[(page_num - 1) * page_size : page_num * page_size]
                    (trades_dir / f"page_{page_num}.json").write_text(
                        json.dumps(chunk),
                        encoding="utf-8",
                    )

                worst_20 = sorted(records, key=lambda r: r["pnl"])[:20]
                trades_meta = {
                    "run_id": run_id,
                    "total": total,
                    "page_size": page_size,
                    "pages": pages,
                    "reasons": sorted({r["reason"] for r in records}),
                    "min_t": min(r["entry_time"] for r in records),
                    "max_t": max(r["exit_time"] for r in records),
                    "worst_20": worst_20,
                }

        (trades_dir / "meta.json").write_text(json.dumps(trades_meta, indent=2), encoding="utf-8")
        (run_target / "summary.json").write_text(json.dumps(detail, indent=2), encoding="utf-8")
        index_runs.append(detail)

    index_payload = {
        "exported_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "mode": "static",
        "kpis": compute_kpis(index_runs),
        "runs": index_runs,
    }
    (out_dir / "index.json").write_text(json.dumps(index_payload, indent=2), encoding="utf-8")
    return index_payload


def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Export read-only backtest artifacts to static JSON/PNG files.")
    parser.add_argument("--out", default="dist-data", help="Output directory (e.g. dist-data or public/dist-data)")
    parser.add_argument("--results-dir", default=None, help="Override BACKTEST_RESULTS_DIR")
    parser.add_argument("--experiments-md", default=None, help="Override BACKTEST_EXPERIMENTS_MD")
    parser.add_argument("--handoff-md", default=None, help="Override BACKTEST_HANDOFF_MD")
    parser.add_argument("--page-size", type=int, default=50, help="Trades per static JSON chunk")
    args = parser.parse_args()

    payload = export_static(
        out_dir=Path(args.out),
        results_dir=args.results_dir,
        experiments_md=args.experiments_md,
        handoff_md=args.handoff_md,
        page_size=args.page_size,
    )
    print(f"Exported {len(payload['runs'])} runs to {Path(args.out).resolve()}")


if __name__ == "__main__":
    main()
