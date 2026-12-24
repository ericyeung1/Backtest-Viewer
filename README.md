# Backtest Viewer

A fast, strictly read-only, mobile-first web & PWA results viewer for Python trading backtests. Supports both a **local FastAPI backend on port 6000** (`pyarrow`/`pandas`/`PyYAML`) and a **zero-server static export (`dist-data/`)** for checking results from your phone away from home.

> **Keep this folder outside Google Drive** (e.g. `C:\dev\backtest-viewer\`) so Google Drive for Desktop never syncs `node_modules/` or `.venv/`. Point it at your backtest output folder exclusively via environment variables.

---

## 1. Setup (Outside Google Drive)

### Python Backend (Read-Only FastAPI)

```powershell
# PowerShell (Windows)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
```

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

### Frontend (React + Vite + Tailwind + Recharts)

```bash
npm install
```

---

## 2. Run Locally Against Your Backtest Artifacts (Port 6000)

Copy `.env.example` to `.env` (or pass environment variables directly in your shell). Never hardcode Google Drive paths in source code.

### PowerShell (Windows)

```powershell
$env:BACKTEST_RESULTS_DIR="G:\My Drive\project\Backtest\results"
$env:BACKTEST_EXPERIMENTS_MD="G:\My Drive\project\Backtest\EXPERIMENTS.md"
$env:BACKTEST_HANDOFF_MD="G:\My Drive\project\Backtest\HANDOFF.md"
$env:PORT="6000"

# Terminal 1: FastAPI backend on port 6000
uvicorn backend.main:app --host 0.0.0.0 --port 6000

# Terminal 2: Vite frontend (proxies /api/* -> http://127.0.0.1:6000)
npm run dev
```

### macOS / Linux

```bash
export BACKTEST_RESULTS_DIR="/path/to/Backtest/results"
export BACKTEST_EXPERIMENTS_MD="/path/to/Backtest/EXPERIMENTS.md"
export BACKTEST_HANDOFF_MD="/path/to/Backtest/HANDOFF.md"
export PORT=6000

# Terminal 1: FastAPI backend on port 6000
uvicorn backend.main:app --host 0.0.0.0 --port 6000

# Terminal 2: Vite frontend (proxies /api/* -> http://127.0.0.1:6000)
npm run dev
```

### Single-Server Production Mode (One Port)

After building the frontend once (`npm run build`), FastAPI automatically serves `dist/` alongside `/api/*`:

```bash
npm run build
uvicorn backend.main:app --host 0.0.0.0 --port 6000
```

---

## 3. View on Your Phone Over Same Wi-Fi (LAN)

1. Find your PC's local IP (`ipconfig` on Windows -> `IPv4 Address`, e.g. `192.168.1.42`, or `ip addr` / `ifconfig` on Linux/macOS).
2. Allow inbound TCP on your chosen port in Windows Defender Firewall for Private networks.
3. Open on your phone:
   - **Dev mode (recommended for browsers):** `http://192.168.1.42:3000` (Vite serves the UI and proxies `/api/*` to FastAPI on port `6000`).
   - **Direct FastAPI port 6000:** `http://192.168.1.42:6000`
   - *Browser note:* Chromium/Safari block direct browser navigation to TCP port `6000` (`ERR_UNSAFE_PORT`) because port 6000 is reserved for legacy X11. Using the Vite proxy on `:3000` avoids this automatically; if browsing FastAPI directly in Chrome, either launch with `--explicitly-allowed-ports=6000` or override `PORT=6001`.
4. Tap **Install App** (or **Share → Add to Home Screen** on iOS Safari) to use it as a full-screen PWA.

---

## 4. Static Export & Remote Phone Deployment (Cloudflare Pages / Vercel)

Generate a self-contained static snapshot (`index.json`, `handoff.json`, per-run `summary.json`, `config.yaml`, `equity.png`, optional `equity.json`, and 50-row trade chunks):

```bash
# Export your latest backtest results into public/dist-data
python backend/export_static.py --out public/dist-data

# Build the static PWA bundle (dist/ includes dist-data/)
VITE_DATA_MODE=static npm run build
```

Deploy `dist/` to **Cloudflare Pages** (protected with Cloudflare Access) or **Vercel**:

```bash
# Cloudflare Pages (Wrangler)
npx wrangler pages deploy dist --project-name backtest-viewer

# Or Vercel
npx vercel deploy dist --prod
```

*(To regenerate the synthetic demo runs & PWA PNG icons locally at any time, run `python backend/generate_sample.py`.)*

---

## Read-Only & Privacy Guarantees

- Never writes to, renames, or modifies `results/`, `EXPERIMENTS.md`, or `HANDOFF.md`.
- Strictly confines reads to allowlisted artifact filenames (`summary.json`, `config_snapshot.yaml`, `equity.png`, `equity.json`, `trades.parquet`) inside `BACKTEST_RESULTS_DIR/<run_id>/`.
- Never reads, serves, or bundles `.env`, credentials, or raw OHLCV `data/` Parquet files.
