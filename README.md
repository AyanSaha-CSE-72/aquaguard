# AquaGuard

An uncertainty-aware drinking water risk assessment and decision-support application built around an explicit Bayesian network.

> **Safety notice:** AquaGuard is a research/educational prototype, not a certified water test or a determination that water is safe to drink. Its current conditional probabilities are illustrative and uncalibrated. Use accredited laboratory testing and official public-health guidance for real-world decisions.

## What works

- FastAPI backend with validated assessments, evidence updates, What-if simulations, history, dashboard summaries, network metadata, and CSV import.
- A discrete Bayesian network evaluated with pgmpy's exact variable elimination plus a reproducible likelihood-weighting approximation.
- React + TypeScript dashboard with responsive layout, light/dark themes, English/Bangla interface copy, Recharts data summaries, and an interactive React Flow network.
- SQLite persistence for assessment history.
- Explicit missing-evidence reporting, model explanations, and safety-oriented recommendations.

The network's priors and conditional probability tables are documented in `backend/app/bayesian.py`. They demonstrate probabilistic reasoning; they are not derived from an external validated dataset. Conductivity is a weak model input, while TDS is displayed as context only; neither independently establishes safety. The thresholds used to discretize pH and turbidity are screening assumptions, not regulatory declarations.

## Run locally

Requirements: Python 3.11+ and Node.js 20+.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload
```

In another terminal:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The API is available at `http://localhost:8000`; interactive API documentation is at `http://localhost:8000/docs`. Set `VITE_API_URL` if the frontend should use a different backend URL.

## Deploy to Render

1. Sign in to [Render](https://render.com) and [deploy this repository](https://render.com/deploy?repo=https://github.com/AyanSaha-CSE-72/aquaguard).
2. Render reads `render.yaml` to create the frontend and API services. When both finish deploying, open the `aquaguard-frontend` URL shown in the Render dashboard.

The free API service uses temporary local storage, so saved assessments may be lost when it restarts. The app has no authentication; do not enter personal or sensitive information into a public deployment.

## GitHub Pages frontend preview

Before the first deployment, a repository administrator must enable GitHub Pages under **Settings → Pages → Build and deployment → Source: GitHub Actions**. Then run **Deploy frontend to GitHub Pages** from the Actions tab. The site is published at [ayansaha-cse-72.github.io/aquaguard](https://ayansaha-cse-72.github.io/aquaguard/). This static preview does not include the FastAPI backend, so assessment data and API-powered features require the full-stack Render deployment above.

## Tests and build

```bash
pip install -r backend/requirements-dev.txt
cd backend && pytest
cd ..
npm run build
```

## CSV import

Upload a `.csv` from the assessment page. Supported column names match the assessment request fields: `source_type`, `ph`, `turbidity_ntu`, `conductivity_us_cm`, `tds_mg_l`, `ecoli_result`, `recent_rainfall`, `sanitation_risk`, and `notes`. Blank numeric fields remain unknown. The API reports invalid rows and continues importing valid rows. Files are limited to 2 MB.

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service status |
| GET | `/api/dashboard` | Real aggregates from saved assessments |
| GET | `/api/network` | Bayesian network nodes and edges |
| POST | `/api/assess` | Assess evidence and persist the result |
| POST | `/api/update-evidence` | Recalculate and persist with updated evidence |
| POST | `/api/simulate` | Compare baseline with changed evidence (not persisted) |
| GET | `/api/history` | Recent saved assessments |
| GET | `/api/assessment/{id}` | Retrieve a saved assessment |
| POST | `/api/import-csv` | Import and assess CSV rows |

## Limitations and responsible use

- The probabilities are not calibrated and should not be interpreted as measured real-world contamination rates.
- The model handles unknown evidence by marginalizing unobserved variables; sparse evidence still produces a posterior, but its uncertainty is explicitly reported.
- pH, turbidity, electrical conductivity, and TDS cannot establish microbiological safety. A negative E. coli result also does not guarantee potability.
- SQLite is suitable for a local prototype. A production deployment needs authentication, privacy controls, database migrations, deployment hardening, and a validated model.
- No weather service is called automatically. Any environmental observations currently come from manual user input.

Built by Ayan Saha.
