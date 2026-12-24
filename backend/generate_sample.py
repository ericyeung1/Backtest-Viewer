"""Deterministic synthetic backtest data & PWA PNG icon generator.

Uses only the Python standard library (struct, zlib, json, math, random) so it
works out of the box anywhere without heavy dependencies. Generates:
  1. Valid PWA PNG icons in public/ (192x192, 512x512, maskable 512x512, 180x180).
  2. Pre-exported synthetic sample runs in public/dist-data/ matching the exact
     static export schema (including real rendered equity.png curves with IS/OOS
     split lines, interactive equity.json series, config.yaml, and chunked trades).
"""

from __future__ import annotations

import json
import math
import random
import struct
import zlib
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", crc)


def write_rgb_png(path: Path, width: int, height: int, pixels: bytearray) -> None:
    """Write a valid RGB PNG from a flat bytearray of length width*height*3."""
    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
        start = y * stride
        raw.extend(pixels[start : start + stride])

    ihdr = struct.pack("!IIBBBBB", width, height, 8, 2, 0, 0, 0)
    compressed = zlib.compress(bytes(raw), level=6)
    png_bytes = (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", compressed)
        + _png_chunk(b"IEND", b"")
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png_bytes)


def _set_px(buf: bytearray, w: int, h: int, x: int, y: int, rgb: tuple[int, int, int]) -> None:
    if 0 <= x < w and 0 <= y < h:
        idx = (y * w + x) * 3
        buf[idx] = rgb[0]
        buf[idx + 1] = rgb[1]
        buf[idx + 2] = rgb[2]


def _draw_line(
    buf: bytearray,
    w: int,
    h: int,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    rgb: tuple[int, int, int],
    thickness: int = 1,
    dashed: bool = False,
) -> None:
    dx = abs(x1 - x0)
    dy = abs(y1 - y0)
    steps = max(dx, dy, 1)
    r = thickness // 2
    for i in range(steps + 1):
        if dashed and (i // 8) % 2 == 1:
            continue
        t = i / steps
        x = int(round(x0 + (x1 - x0) * t))
        y = int(round(y0 + (y1 - y0) * t))
        for oy in range(-r, r + 1):
            for ox in range(-r, r + 1):
                _set_px(buf, w, h, x + ox, y + oy, rgb)


def _draw_circle(
    buf: bytearray,
    w: int,
    h: int,
    cx: int,
    cy: int,
    radius: int,
    rgb: tuple[int, int, int],
) -> None:
    r2 = radius * radius
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dx * dx + dy * dy <= r2:
                _set_px(buf, w, h, cx + dx, cy + dy, rgb)


def generate_pwa_icon_png(path: Path, size: int, maskable: bool = False) -> None:
    """Render a crisp dark-slate equity-curve brand icon PNG."""
    bg = (11, 17, 32)
    border = (30, 41, 59)
    axis = (51, 65, 85)
    split_c = (249, 115, 22)
    curve_c = (56, 189, 248)
    dot_c = (248, 250, 252)

    buf = bytearray(bg * (size * size))
    pad = int(size * (0.20 if maskable else 0.12))
    inner = size - 2 * pad

    # Subtle outer frame for non-maskable icons
    if not maskable:
        frame = max(2, size // 36)
        for t in range(frame):
            _draw_line(buf, size, size, t, t, size - 1 - t, t, border, 1)
            _draw_line(buf, size, size, t, size - 1 - t, size - 1 - t, size - 1 - t, border, 1)
            _draw_line(buf, size, size, t, t, t, size - 1 - t, border, 1)
            _draw_line(buf, size, size, size - 1 - t, t, size - 1 - t, size - 1 - t, border, 1)

    # Baseline axis
    base_y = pad + int(inner * 0.78)
    _draw_line(buf, size, size, pad, base_y, size - pad, base_y, axis, max(2, size // 42))

    # IS/OOS dashed split line
    split_x = pad + int(inner * 0.56)
    _draw_line(buf, size, size, split_x, pad + int(inner * 0.12), split_x, base_y, split_c, max(2, size // 64), dashed=True)

    # Crisp rising equity polyline
    pts_norm = [
        (0.02, 0.72),
        (0.22, 0.54),
        (0.38, 0.62),
        (0.56, 0.40),
        (0.76, 0.28),
        (0.96, 0.14),
    ]
    pts = [(pad + int(inner * nx), pad + int(inner * ny)) for nx, ny in pts_norm]
    thick = max(4, size // 22)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        _draw_line(buf, size, size, x0, y0, x1, y1, curve_c, thick)

    _draw_circle(buf, size, size, pts[-1][0], pts[-1][1], max(4, size // 26), curve_c)
    _draw_circle(buf, size, size, pts[3][0], pts[3][1], max(3, size // 36), dot_c)
    write_rgb_png(path, size, size, buf)


def render_equity_png(
    path: Path,
    series: list[dict[str, Any]],
    split_index: int,
    verdict: str,
) -> None:
    """Render a clean 960x420 matplotlib-style dark equity curve PNG with IS/OOS split line."""
    w, h = 960, 420
    bg = (15, 23, 42)
    panel = (11, 17, 32)
    grid = (30, 41, 59)
    axis_c = (71, 85, 105)
    split_c = (249, 115, 22)
    is_line = (148, 163, 184)
    oos_line = (56, 189, 248) if verdict == "PASS" else (249, 115, 22)
    dd_fill = (124, 45, 18)

    buf = bytearray(bg * (w * h))
    ml, mr, mt, mb = 64, 28, 28, 44
    pw = w - ml - mr
    ph = h - mt - mb

    # Plot panel background
    for y in range(mt, h - mb):
        row_start = (y * w + ml) * 3
        buf[row_start : row_start + pw * 3] = bytes(panel) * pw

    # Horizontal & vertical gridlines
    for i in range(5):
        gy = mt + int(ph * i / 4)
        _draw_line(buf, w, h, ml, gy, w - mr, gy, grid, 1)
    for i in range(6):
        gx = ml + int(pw * i / 5)
        _draw_line(buf, w, h, gx, mt, gx, h - mb, grid, 1)

    if len(series) >= 2:
        vals = [float(p["equity"]) for p in series]
        vmin = min(vals) * 0.97
        vmax = max(vals) * 1.03
        if vmax <= vmin:
            vmax = vmin + 1.0

        def to_xy(i: int, eq: float) -> tuple[int, int]:
            x = ml + int(pw * i / (len(series) - 1))
            norm = (eq - vmin) / (vmax - vmin)
            y = mt + int(ph * (1.0 - norm))
            return x, y

        # Subtle underwater drawdown band near top of curve
        peak = vals[0]
        for i, eq in enumerate(vals):
            if eq > peak:
                peak = eq
            if eq < peak:
                x, y_eq = to_xy(i, eq)
                _, y_pk = to_xy(i, peak)
                for yy in range(y_pk, min(y_eq, h - mb), 2):
                    _set_px(buf, w, h, x, yy, dd_fill)

        # Baseline equity = initial equity
        _, y_base = to_xy(0, vals[0])
        _draw_line(buf, w, h, ml, y_base, w - mr, y_base, axis_c, 1, dashed=True)

        # IS/OOS vertical split line
        sx, _ = to_xy(min(split_index, len(series) - 1), vals[0])
        _draw_line(buf, w, h, sx, mt, sx, h - mb, split_c, 2, dashed=True)

        # Draw equity polyline (slate for IS, sky/orange for OOS)
        prev = to_xy(0, vals[0])
        for i in range(1, len(series)):
            curr = to_xy(i, vals[i])
            color = is_line if i <= split_index else oos_line
            _draw_line(buf, w, h, prev[0], prev[1], curr[0], curr[1], color, 3)
            prev = curr

    # Panel border
    _draw_line(buf, w, h, ml, mt, w - mr, mt, axis_c, 1)
    _draw_line(buf, w, h, ml, h - mb, w - mr, h - mb, axis_c, 1)
    _draw_line(buf, w, h, ml, mt, ml, h - mb, axis_c, 1)
    _draw_line(buf, w, h, w - mr, mt, w - mr, h - mb, axis_c, 1)

    write_rgb_png(path, w, h, buf)


def generate_equity_series(
    seed: int,
    start_date: str,
    days: int,
    is_drift: float,
    oos_drift: float,
    vol: float,
    split_ratio: float = 0.65,
) -> tuple[list[dict[str, Any]], int]:
    rng = random.Random(seed)
    start_dt = datetime.strptime(start_date, "%Y-%m-%d")
    points = min(max(days, 45), 160)
    step_days = max(1, days // points)
    split_idx = int(points * split_ratio)

    equity = 10000.0
    peak = equity
    series: list[dict[str, Any]] = []
    for i in range(points):
        dt = start_dt + timedelta(days=i * step_days)
        drift = is_drift if i <= split_idx else oos_drift
        shock = rng.gauss(drift, vol)
        equity = max(4500.0, equity * (1.0 + shock))
        if equity > peak:
            peak = equity
        dd_pct = round(((equity - peak) / peak) * 100.0, 2)
        series.append({
            "t": dt.strftime("%Y-%m-%d"),
            "equity": round(equity, 2),
            "dd_pct": dd_pct,
        })
    return series, split_idx


def generate_trades(
    seed: int,
    count: int,
    start_date: str,
    end_date: str,
    base_price: float,
    win_prob: float,
    avg_win_pct: float,
    avg_loss_pct: float,
    fee_rate: float,
    drawdowns: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    if count <= 0:
        return []
    rng = random.Random(seed)
    start_dt = datetime.strptime(start_date, "%Y-%m-%d")
    end_dt = datetime.strptime(end_date, "%Y-%m-%d")
    total_hours = max(24, int((end_dt - start_dt).total_seconds() // 3600))

    trades: list[dict[str, Any]] = []
    px = base_price

    # Ensure each drawdown window has several trades inside it so click-through always shows matching trades
    dd_windows = [
        (
            datetime.strptime(d["start"], "%Y-%m-%d"),
            datetime.strptime(d["trough"], "%Y-%m-%d"),
        )
        for d in drawdowns
    ]

    for i in range(count):
        if i < len(dd_windows) * 4:
            w_start, w_end = dd_windows[i % len(dd_windows)]
            span_h = max(6, int((w_end - w_start).total_seconds() // 3600))
            entry_dt = w_start + timedelta(hours=rng.randint(1, max(1, span_h - 2)))
            is_win = rng.random() < max(0.18, win_prob - 0.30)
        else:
            offset_h = int((i / max(1, count)) * total_hours) + rng.randint(0, 12)
            entry_dt = min(end_dt - timedelta(hours=2), start_dt + timedelta(hours=offset_h))
            is_win = rng.random() < win_prob

        hold_hours = rng.choice([1, 2, 4, 6, 12, 18, 24, 36])
        exit_dt = min(end_dt, entry_dt + timedelta(hours=hold_hours))
        side = rng.choice(["long", "short"])

        px = max(base_price * 0.65, min(base_price * 1.55, px * (1.0 + rng.gauss(0.001, 0.015))))
        entry_px = round(px, 2 if base_price > 20 else 4)

        if is_win:
            ret_pct = round(abs(rng.gauss(avg_win_pct, avg_win_pct * 0.45)) + 0.15, 2)
            reason = rng.choices(["tp", "signal", "eod"], weights=[0.52, 0.40, 0.08])[0]
        else:
            ret_pct = -round(abs(rng.gauss(avg_loss_pct, avg_loss_pct * 0.5)) + 0.18, 2)
            reason = rng.choices(["sl", "signal", "eod"], weights=[0.58, 0.34, 0.08])[0]

        direction = 1.0 if side == "long" else -1.0
        exit_px = round(entry_px * (1.0 + direction * (ret_pct / 100.0)), 2 if base_price > 20 else 4)
        notional = rng.uniform(2200.0, 4800.0)
        qty = round(notional / entry_px, 4 if base_price > 50 else 2)
        gross_pnl = notional * (ret_pct / 100.0)
        fees = round(notional * fee_rate * 2.0, 2)
        net_pnl = round(gross_pnl - fees, 2)
        net_ret_pct = round((net_pnl / notional) * 100.0, 2)

        trades.append({
            "id": i + 1,
            "entry_time": entry_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "exit_time": exit_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "side": side,
            "qty": qty,
            "entry_px": entry_px,
            "exit_px": exit_px,
            "pnl": net_pnl,
            "ret_pct": net_ret_pct,
            "fees": fees,
            "reason": reason,
        })

    trades.sort(key=lambda t: t["entry_time"], reverse=True)
    for idx, t in enumerate(trades, start=1):
        t["id"] = idx
    return trades


def build_demo_dataset(public_dir: Path) -> None:
    # 1. Generate PWA icons
    generate_pwa_icon_png(public_dir / "pwa-192x192.png", 192, maskable=False)
    generate_pwa_icon_png(public_dir / "pwa-512x512.png", 512, maskable=False)
    generate_pwa_icon_png(public_dir / "pwa-maskable-512x512.png", 512, maskable=True)
    generate_pwa_icon_png(public_dir / "apple-touch-icon.png", 180, maskable=False)

    # 2. Generate static dist-data/ demo runs
    out_dir = public_dir / "dist-data"
    runs_dir = out_dir / "runs"
    runs_dir.mkdir(parents=True, exist_ok=True)

    handoff = {
        "exists": True,
        "auto": {
            "status": "OK",
            "timestamp_utc": "2026-12-24T02:18:44Z",
            "command": "python -m backtest.cli run --strategy vol_breakout --market bybit_perp --symbol BTCUSDT --tf 30m",
            "run_id": "20261223_2215_vol_breakout_btc_30m_9c4e21ab",
            "verdict": "PASS",
            "headline_metrics": {
                "OOS Sharpe": "1.84",
                "OOS Return": "+34.62%",
                "OOS Max DD": "-8.41%",
                "Profit Factor": "1.58",
                "Trades": "142",
            },
            "cached_datasets": [
                "bybit_perp / BTCUSDT 30m (2023-01-01 .. 2024-12-01, 33,600 bars)",
                "bybit_spot / ETHUSDT 15m (2023-06-01 .. 2024-11-30, 52,512 bars)",
                "moomoo_us_stock / NVDA 5m (2024-01-02 .. 2024-11-29, 17,940 bars)",
                "bybit_perp / SOLUSDT 1h (2023-01-01 .. 2024-11-30, 16,776 bars)",
            ],
            "raw": (
                "STATUS: OK\n"
                "TIMESTAMP_UTC: 2026-12-24T02:18:44Z\n"
                "COMMAND: python -m backtest.cli run --strategy vol_breakout --market bybit_perp --symbol BTCUSDT --tf 30m\n"
                "RUN_ID: 20261223_2215_vol_breakout_btc_30m_9c4e21ab\n"
                "VERDICT: PASS"
            ),
        },
        "notes": {
            "goal": "Validate regime-filtered breakout & mean-reversion candidates that survive 2x transaction cost stress with OOS Sharpe >= 1.2 and max drawdown <= 12% across crypto perps and US equities.",
            "dead_ends": [
                "Unfiltered SMA crossover on BTCUSDT 30m bleeds heavily during sideways compression and fails 2x cost stress (-14.8% OOS).",
                "5m mean reversion on SOLUSDT overtrades funding windows; maker-only limits reduced fill rate below 40%.",
                "Tight 0.6 ATR trailing stops clipped winners too early on NVDA opening-range breakouts.",
            ],
            "next_steps": [
                "Walk-forward test vol_breakout across ETHUSDT and SOLUSDT 30m with identical ATR multiplier (2.2x) to check cross-symbol robustness.",
                "Add volatility-scaled position sizing cap (max 1.5x leverage) to cut Q2 drawdown on bybit_perp runs.",
                "Export static snapshot with export_static.py and inspect worst 10 trades on mobile before paper trading.",
            ],
            "raw": "",
        },
    }
    (out_dir / "handoff.json").write_text(json.dumps(handoff, indent=2), encoding="utf-8")

    specs = [
        {
            "summary": {
                "run_id": "20261223_2215_vol_breakout_btc_30m_9c4e21ab",
                "strategy": "vol_breakout",
                "market": "bybit_perp",
                "verdict": "PASS",
                "fail_reasons": [],
                "universe": {
                    "symbol": "BTCUSDT",
                    "tf": "30m",
                    "start": "2023-01-01",
                    "end": "2024-11-30",
                    "bars": 33552,
                },
                "split": {"is_end": "2024-03-15", "oos_start": "2024-03-15"},
                "metrics_is": {
                    "ret_pct": 48.14,
                    "cagr_pct": 38.22,
                    "sharpe": 2.08,
                    "sortino": 3.12,
                    "max_dd_pct": -9.15,
                    "calmar": 4.18,
                    "pf": 1.69,
                    "trades": 214,
                    "win_rate": 54.67,
                },
                "metrics_oos": {
                    "ret_pct": 34.62,
                    "cagr_pct": 51.40,
                    "sharpe": 1.84,
                    "sortino": 2.74,
                    "max_dd_pct": -8.41,
                    "calmar": 6.11,
                    "pf": 1.58,
                    "trades": 142,
                    "win_rate": 52.82,
                },
                "costs_paid_pct": {"fees": 3.42, "slippage": 1.68, "funding": 1.15, "borrow": 0.0},
                "stress_2x_costs": {"oos_ret_pct": 25.18, "oos_sharpe": 1.37},
                "yearly_ret_pct": {"2023": 36.84, "2024": 44.12},
                "worst_3_drawdowns": [
                    {"start": "2024-04-12", "trough": "2024-05-03", "dd_pct": -8.41, "days": 21},
                    {"start": "2024-07-29", "trough": "2024-08-14", "dd_pct": -6.72, "days": 16},
                    {"start": "2023-08-17", "trough": "2023-09-11", "dd_pct": -5.94, "days": 25},
                ],
                "notes": "ATR squeeze + ADX regime filter; survives 2x costs cleanly.",
            },
            "has_equity_json": True,
            "seed": 101,
            "days": 700,
            "is_drift": 0.0042,
            "oos_drift": 0.0049,
            "vol": 0.015,
            "base_px": 62500.0,
            "win_prob": 0.54,
            "avg_win": 2.35,
            "avg_loss": 1.45,
            "fee_rate": 0.00055,
            "config_yaml": """run:
  strategy: vol_breakout
  market: bybit_perp
  symbol: BTCUSDT
  timeframe: 30m
  initial_cash: 10000
data:
  start: "2023-01-01"
  end: "2024-11-30"
  oos_split: "2024-03-15"
parameters:
  keltner_len: 20
  atr_mult: 2.2
  adx_min: 22
  stop_atr: 1.8
  take_profit_r: 2.4
  max_positions: 1
costs:
  taker_fee_bps: 5.5
  slippage_bps: 2.5
  funding_model: historical_8h
""",
        },
        {
            "summary": {
                "run_id": "20261224_0218_smoke_btc_30m_0460a6fe",
                "strategy": "sma_cross",
                "market": "bybit_perp",
                "verdict": "FAIL",
                "fail_reasons": ["oos_sharpe_below_0.5", "oos_pf_below_1.05", "2x_cost_negative"],
                "universe": {
                    "symbol": "BTCUSDT",
                    "tf": "30m",
                    "start": "2024-01-01",
                    "end": "2024-03-03",
                    "bars": 3000,
                },
                "split": {"is_end": "2024-02-10", "oos_start": "2024-02-10"},
                "metrics_is": {
                    "ret_pct": 6.42,
                    "cagr_pct": 54.10,
                    "sharpe": 0.89,
                    "sortino": 1.18,
                    "max_dd_pct": -11.84,
                    "calmar": 1.42,
                    "pf": 1.18,
                    "trades": 44,
                    "win_rate": 45.45,
                },
                "metrics_oos": {
                    "ret_pct": -9.79,
                    "cagr_pct": -46.30,
                    "sharpe": -0.62,
                    "sortino": -0.81,
                    "max_dd_pct": -20.35,
                    "calmar": -0.98,
                    "pf": 0.78,
                    "trades": 68,
                    "win_rate": 36.76,
                },
                "costs_paid_pct": {"fees": 4.82, "slippage": 2.35, "funding": 1.44, "borrow": 0.0},
                "stress_2x_costs": {"oos_ret_pct": -18.40, "oos_sharpe": -1.24},
                "yearly_ret_pct": {"2024": -9.79},
                "worst_3_drawdowns": [
                    {"start": "2024-01-23", "trough": "2024-03-01", "dd_pct": -20.35, "days": 39},
                    {"start": "2024-01-11", "trough": "2024-01-19", "dd_pct": -8.14, "days": 8},
                    {"start": "2024-02-14", "trough": "2024-02-21", "dd_pct": -6.52, "days": 7},
                ],
                "notes": "Baseline smoke test (static equity.png only); whipsaws in chop.",
            },
            "has_equity_json": False,
            "seed": 202,
            "days": 62,
            "is_drift": 0.0015,
            "oos_drift": -0.0055,
            "vol": 0.021,
            "base_px": 46200.0,
            "win_prob": 0.37,
            "avg_win": 1.55,
            "avg_loss": 1.68,
            "fee_rate": 0.0006,
            "config_yaml": """run:
  strategy: sma_cross
  market: bybit_perp
  symbol: BTCUSDT
  timeframe: 30m
  initial_cash: 10000
data:
  start: "2024-01-01"
  end: "2024-03-03"
  oos_split: "2024-02-10"
parameters:
  fast_sma: 12
  slow_sma: 48
  stop_loss_pct: 1.5
  take_profit_pct: 2.5
costs:
  taker_fee_bps: 6.0
  slippage_bps: 3.0
  funding_model: historical_8h
""",
        },
        {
            "summary": {
                "run_id": "20261223_1505_orb_nvda_5m_e104f92c",
                "strategy": "opening_range_breakout",
                "market": "moomoo_us_stock",
                "verdict": "PASS",
                "fail_reasons": [],
                "universe": {
                    "symbol": "NVDA",
                    "tf": "5m",
                    "start": "2024-01-02",
                    "end": "2024-11-29",
                    "bars": 17940,
                },
                "split": {"is_end": "2024-07-15", "oos_start": "2024-07-15"},
                "metrics_is": {
                    "ret_pct": 31.85,
                    "cagr_pct": 66.20,
                    "sharpe": 1.92,
                    "sortino": 2.86,
                    "max_dd_pct": -7.40,
                    "calmar": 4.95,
                    "pf": 1.61,
                    "trades": 128,
                    "win_rate": 56.25,
                },
                "metrics_oos": {
                    "ret_pct": 27.40,
                    "cagr_pct": 78.10,
                    "sharpe": 1.61,
                    "sortino": 2.38,
                    "max_dd_pct": -6.92,
                    "calmar": 5.42,
                    "pf": 1.49,
                    "trades": 94,
                    "win_rate": 53.19,
                },
                "costs_paid_pct": {"fees": 1.12, "slippage": 1.85, "funding": 0.0, "borrow": 0.64},
                "stress_2x_costs": {"oos_ret_pct": 20.15, "oos_sharpe": 1.19},
                "yearly_ret_pct": {"2024": 67.97},
                "worst_3_drawdowns": [
                    {"start": "2024-08-01", "trough": "2024-08-08", "dd_pct": -6.92, "days": 7},
                    {"start": "2024-09-03", "trough": "2024-09-12", "dd_pct": -5.34, "days": 9},
                    {"start": "2024-04-16", "trough": "2024-04-22", "dd_pct": -4.88, "days": 6},
                ],
                "notes": "15m ORB with RVOL >= 1.4 filter and EOD flat.",
            },
            "has_equity_json": True,
            "seed": 303,
            "days": 330,
            "is_drift": 0.0046,
            "oos_drift": 0.0052,
            "vol": 0.013,
            "base_px": 118.5,
            "win_prob": 0.54,
            "avg_win": 1.95,
            "avg_loss": 1.22,
            "fee_rate": 0.0002,
            "config_yaml": """run:
  strategy: opening_range_breakout
  market: moomoo_us_stock
  symbol: NVDA
  timeframe: 5m
  initial_cash: 25000
data:
  start: "2024-01-02"
  end: "2024-11-29"
  oos_split: "2024-07-15"
parameters:
  orb_minutes: 15
  min_rvol: 1.4
  stop_atr: 1.2
  eod_flatten_et: "15:55"
costs:
  commission_per_share: 0.005
  slippage_bps: 3.0
  short_borrow_apr_pct: 1.2
""",
        },
        {
            "summary": {
                "run_id": "20261223_1940_mean_rev_eth_15m_7b31d8e0",
                "strategy": "mean_rev_rsi",
                "market": "bybit_spot",
                "verdict": "PASS",
                "fail_reasons": [],
                "universe": {
                    "symbol": "ETHUSDT",
                    "tf": "15m",
                    "start": "2023-06-01",
                    "end": "2024-11-30",
                    "bars": 52512,
                },
                "split": {"is_end": "2024-05-01", "oos_start": "2024-05-01"},
                "metrics_is": {
                    "ret_pct": 29.40,
                    "cagr_pct": 32.18,
                    "sharpe": 1.65,
                    "sortino": 2.41,
                    "max_dd_pct": -7.85,
                    "calmar": 4.10,
                    "pf": 1.52,
                    "trades": 176,
                    "win_rate": 61.36,
                },
                "metrics_oos": {
                    "ret_pct": 21.85,
                    "cagr_pct": 39.20,
                    "sharpe": 1.42,
                    "sortino": 2.09,
                    "max_dd_pct": -7.12,
                    "calmar": 5.51,
                    "pf": 1.41,
                    "trades": 118,
                    "win_rate": 59.32,
                },
                "costs_paid_pct": {"fees": 2.64, "slippage": 1.22, "funding": 0.0, "borrow": 0.0},
                "stress_2x_costs": {"oos_ret_pct": 14.90, "oos_sharpe": 1.04},
                "yearly_ret_pct": {"2023": 19.45, "2024": 31.18},
                "worst_3_drawdowns": [
                    {"start": "2024-08-02", "trough": "2024-08-07", "dd_pct": -7.12, "days": 5},
                    {"start": "2024-06-11", "trough": "2024-06-24", "dd_pct": -5.68, "days": 13},
                    {"start": "2023-10-02", "trough": "2023-10-18", "dd_pct": -4.95, "days": 16},
                ],
                "notes": "Long-only spot RSI(4) pullback above 200 EMA; zero funding drag.",
            },
            "has_equity_json": True,
            "seed": 404,
            "days": 545,
            "is_drift": 0.0031,
            "oos_drift": 0.0036,
            "vol": 0.012,
            "base_px": 2840.0,
            "win_prob": 0.60,
            "avg_win": 1.48,
            "avg_loss": 1.42,
            "fee_rate": 0.0004,
            "config_yaml": """run:
  strategy: mean_rev_rsi
  market: bybit_spot
  symbol: ETHUSDT
  timeframe: 15m
  initial_cash: 10000
data:
  start: "2023-06-01"
  end: "2024-11-30"
  oos_split: "2024-05-01"
parameters:
  rsi_period: 4
  rsi_entry: 22
  rsi_exit: 68
  trend_ema: 200
  long_only: true
costs:
  maker_fee_bps: 4.0
  slippage_bps: 2.0
""",
        },
        {
            "summary": {
                "run_id": "20261222_2130_trend_sol_1h_3a89c512",
                "strategy": "donchian_trend",
                "market": "bybit_perp",
                "verdict": "FAIL",
                "fail_reasons": ["max_dd_above_20pct", "2x_cost_negative"],
                "universe": {
                    "symbol": "SOLUSDT",
                    "tf": "1h",
                    "start": "2023-01-01",
                    "end": "2024-11-30",
                    "bars": 16776,
                },
                "split": {"is_end": "2024-03-01", "oos_start": "2024-03-01"},
                "metrics_is": {
                    "ret_pct": 74.20,
                    "cagr_pct": 61.50,
                    "sharpe": 1.48,
                    "sortino": 2.15,
                    "max_dd_pct": -18.90,
                    "calmar": 3.25,
                    "pf": 1.38,
                    "trades": 112,
                    "win_rate": 41.96,
                },
                "metrics_oos": {
                    "ret_pct": 4.18,
                    "cagr_pct": 5.60,
                    "sharpe": 0.34,
                    "sortino": 0.48,
                    "max_dd_pct": -24.65,
                    "calmar": 0.23,
                    "pf": 1.04,
                    "trades": 86,
                    "win_rate": 38.37,
                },
                "costs_paid_pct": {"fees": 3.95, "slippage": 2.88, "funding": 2.14, "borrow": 0.0},
                "stress_2x_costs": {"oos_ret_pct": -5.12, "oos_sharpe": -0.22},
                "yearly_ret_pct": {"2023": 68.40, "2024": 6.12},
                "worst_3_drawdowns": [
                    {"start": "2024-04-01", "trough": "2024-05-02", "dd_pct": -24.65, "days": 31},
                    {"start": "2024-07-28", "trough": "2024-09-06", "dd_pct": -17.42, "days": 40},
                    {"start": "2023-06-05", "trough": "2023-06-16", "dd_pct": -14.10, "days": 11},
                ],
                "notes": "Overfitted to 2023 SOL trend; heavy funding + slippage drag in 2024 range.",
            },
            "has_equity_json": True,
            "seed": 505,
            "days": 698,
            "is_drift": 0.0058,
            "oos_drift": 0.0004,
            "vol": 0.024,
            "base_px": 148.0,
            "win_prob": 0.39,
            "avg_win": 3.40,
            "avg_loss": 2.15,
            "fee_rate": 0.0006,
            "config_yaml": """run:
  strategy: donchian_trend
  market: bybit_perp
  symbol: SOLUSDT
  timeframe: 1h
  initial_cash: 10000
data:
  start: "2023-01-01"
  end: "2024-11-30"
  oos_split: "2024-03-01"
parameters:
  entry_channel: 40
  exit_channel: 20
  atr_stop: 2.5
costs:
  taker_fee_bps: 6.0
  slippage_bps: 4.5
  funding_model: historical_8h
""",
        },
        {
            "summary": {
                "run_id": "20261222_1410_gap_fade_spy_15m_00empty1",
                "strategy": "gap_fade_filter",
                "market": "moomoo_us_stock",
                "verdict": "FAIL",
                "fail_reasons": ["zero_oos_trades", "insufficient_sample_size"],
                "universe": {
                    "symbol": "SPY",
                    "tf": "15m",
                    "start": "2024-06-01",
                    "end": "2024-11-29",
                    "bars": 3250,
                },
                "split": {"is_end": "2024-09-01", "oos_start": "2024-09-01"},
                "metrics_is": {
                    "ret_pct": 0.0,
                    "cagr_pct": 0.0,
                    "sharpe": 0.0,
                    "sortino": 0.0,
                    "max_dd_pct": 0.0,
                    "calmar": 0.0,
                    "pf": 0.0,
                    "trades": 0,
                    "win_rate": 0.0,
                },
                "metrics_oos": {
                    "ret_pct": 0.0,
                    "cagr_pct": 0.0,
                    "sharpe": 0.0,
                    "sortino": 0.0,
                    "max_dd_pct": 0.0,
                    "calmar": 0.0,
                    "pf": 0.0,
                    "trades": 0,
                    "win_rate": 0.0,
                },
                "costs_paid_pct": {"fees": 0.0, "slippage": 0.0, "funding": 0.0, "borrow": 0.0},
                "stress_2x_costs": {"oos_ret_pct": 0.0, "oos_sharpe": 0.0},
                "yearly_ret_pct": {"2024": 0.0},
                "worst_3_drawdowns": [],
                "notes": "Threshold min_gap_pct=4.5% was too strict; 0 trades triggered.",
            },
            "has_equity_json": False,
            "seed": 606,
            "days": 180,
            "is_drift": 0.0,
            "oos_drift": 0.0,
            "vol": 0.0,
            "base_px": 560.0,
            "win_prob": 0.5,
            "avg_win": 0.0,
            "avg_loss": 0.0,
            "fee_rate": 0.0001,
            "config_yaml": """run:
  strategy: gap_fade_filter
  market: moomoo_us_stock
  symbol: SPY
  timeframe: 15m
  initial_cash: 25000
parameters:
  min_gap_pct: 4.5
  max_vix: 18
""",
        },
    ]

    index_runs: list[dict[str, Any]] = []
    page_size = 50

    for spec in specs:
        summary = dict(spec["summary"])
        run_id = summary["run_id"]
        run_target = runs_dir / run_id
        trades_target = run_target / "trades"
        trades_target.mkdir(parents=True, exist_ok=True)

        series, split_idx = generate_equity_series(
            seed=spec["seed"],
            start_date=summary["universe"]["start"],
            days=spec["days"],
            is_drift=spec["is_drift"],
            oos_drift=spec["oos_drift"],
            vol=spec["vol"],
        )
        render_equity_png(run_target / "equity.png", series, split_idx, summary["verdict"])

        if spec["has_equity_json"]:
            (run_target / "equity.json").write_text(json.dumps(series), encoding="utf-8")

        (run_target / "config.yaml").write_text(spec["config_yaml"], encoding="utf-8")

        trades = generate_trades(
            seed=spec["seed"] + 999,
            count=int(summary["metrics_oos"]["trades"]),
            start_date=summary["universe"]["start"],
            end_date=summary["universe"]["end"],
            base_price=spec["base_px"],
            win_prob=spec["win_prob"],
            avg_win_pct=spec["avg_win"],
            avg_loss_pct=spec["avg_loss"],
            fee_rate=spec["fee_rate"],
            drawdowns=summary["worst_3_drawdowns"],
        )

        total = len(trades)
        pages = (total + page_size - 1) // page_size if total > 0 else 0
        for p in range(1, pages + 1):
            chunk = trades[(p - 1) * page_size : p * page_size]
            (trades_target / f"page_{p}.json").write_text(json.dumps(chunk), encoding="utf-8")

        trades_meta = {
            "run_id": run_id,
            "total": total,
            "page_size": page_size,
            "pages": pages,
            "reasons": sorted({t["reason"] for t in trades}),
            "min_t": min((t["entry_time"] for t in trades), default=None),
            "max_t": max((t["exit_time"] for t in trades), default=None),
            "worst_20": sorted(trades, key=lambda t: t["pnl"])[:20],
        }
        (trades_target / "meta.json").write_text(json.dumps(trades_meta, indent=2), encoding="utf-8")

        summary["artifacts"] = {
            "has_equity_png": True,
            "has_equity_json": bool(spec["has_equity_json"]),
            "has_trades": total > 0,
            "has_config": True,
        }
        (run_target / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
        index_runs.append(summary)

    pass_count = sum(1 for r in index_runs if r["verdict"] == "PASS")
    best_sharpe = max((r["metrics_oos"]["sharpe"] for r in index_runs), default=None)
    best_ret = max((r["metrics_oos"]["ret_pct"] for r in index_runs), default=None)

    index_payload = {
        "exported_at": "2026-12-24T02:19:00Z",
        "mode": "static",
        "kpis": {
            "total_runs": len(index_runs),
            "pass_count": pass_count,
            "best_oos_sharpe": best_sharpe,
            "best_oos_ret_pct": best_ret,
        },
        "runs": index_runs,
    }
    (out_dir / "index.json").write_text(json.dumps(index_payload, indent=2), encoding="utf-8")


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    build_demo_dataset(root / "public")
    print(f"Generated PWA icons and 6 synthetic demo runs in {(root / 'public' / 'dist-data').resolve()}")
