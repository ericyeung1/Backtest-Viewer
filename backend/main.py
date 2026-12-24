"""Strictly read-only FastAPI server for the Backtest Results Viewer.

Defaults to port 6000 (overrideable via PORT env var) and reads backtest
artifacts exclusively via BACKTEST_RESULTS_DIR, BACKTEST_EXPERIMENTS_MD, and
BACKTEST_HANDOFF_MD. Never mutates files or accesses .env / raw data/.
"""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

try:
    from backend.artifacts import ArtifactStore, validate_run_id
except ImportError:
    from artifacts import ArtifactStore, validate_run_id

load_dotenv()

app = FastAPI(
    title="Backtest Viewer API",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

cors_origins_env = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173",
)
cors_origins = [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_methods=["GET", "HEAD", "OPTIONS"],
    allow_headers=["*"],
)


def get_store() -> ArtifactStore:
    return ArtifactStore()


@app.get("/api/health")
def health() -> dict[str, object]:
    store = get_store()
    runs = store.load_all_runs()
    return {
        "status": "ok",
        "mode": "live",
        "port": int(os.environ.get("PORT", "6000")),
        "results_count": len(runs),
        "has_results_dir": bool(store.results_dir and store.results_dir.is_dir()),
        "has_handoff_md": bool(store.handoff_md and store.handoff_md.is_file()),
    }


@app.get("/api/handoff")
def handoff() -> dict[str, object]:
    return get_store().get_handoff()


@app.get("/api/runs")
def list_runs(
    market: str | None = None,
    strategy: str | None = None,
    symbol: str | None = None,
    tf: str | None = None,
    verdict: str | None = None,
    q: str | None = None,
    sort: str = Query(default="run_id"),
    order: str = Query(default="desc"),
) -> dict[str, object]:
    store = get_store()
    runs = store.list_runs(
        market=market,
        strategy=strategy,
        symbol=symbol,
        tf=tf,
        verdict=verdict,
        q=q,
        sort=sort,
        order=order,
    )
    return {"runs": runs, "total": len(runs)}


@app.get("/api/runs/{run_id}")
def run_detail(run_id: str) -> dict[str, object]:
    try:
        safe_id = validate_run_id(run_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    detail = get_store().get_run_detail(safe_id)
    if detail is None:
        raise HTTPException(status_code=404, detail="Run not found")
    return detail


@app.get("/api/runs/{run_id}/equity.png")
def run_equity_png(run_id: str) -> FileResponse:
    try:
        safe_id = validate_run_id(run_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    png_path = get_store().get_equity_png_path(safe_id)
    if png_path is None:
        raise HTTPException(status_code=404, detail="equity.png not found")
    return FileResponse(
        path=png_path,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600, immutable"},
    )


@app.get("/api/runs/{run_id}/equity.json")
def run_equity_json(run_id: str) -> list[dict[str, object]]:
    try:
        safe_id = validate_run_id(run_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    series = get_store().get_equity_json(safe_id)
    if series is None:
        raise HTTPException(status_code=404, detail="equity.json not found")
    return series


@app.get("/api/runs/{run_id}/trades")
def run_trades(
    run_id: str,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    date_from: str | None = Query(default=None, alias="from"),
    date_to: str | None = Query(default=None, alias="to"),
    side: str | None = None,
    reason: str | None = None,
    outcome: str | None = None,
    worst_n: int | None = Query(default=None, ge=1, le=200),
    sort: str = Query(default="entry_time"),
    order: str = Query(default="desc"),
) -> dict[str, object]:
    try:
        safe_id = validate_run_id(run_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        return get_store().query_trades(
            run_id=safe_id,
            page=page,
            page_size=page_size,
            date_from=date_from,
            date_to=date_to,
            side=side,
            reason=reason,
            outcome=outcome,
            worst_n=worst_n,
            sort=sort,
            order=order,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# Optional: serve the built frontend (dist/) when running single-server LAN mode
DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
if DIST_DIR.is_dir():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        candidate = (DIST_DIR / full_path).resolve()
        if str(candidate).startswith(str(DIST_DIR.resolve()) + os.sep) and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(DIST_DIR / "index.html")


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "6000"))
    host = os.environ.get("HOST", "0.0.0.0")
    uvicorn.run("main:app", host=host, port=port, reload=False)
