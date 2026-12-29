# Nimbus Haul — Weather-Aware Truck Routing

React + Django MVP that recommends the **safest driving route** for a truck by combining live routes, forecasted weather at estimated arrival times, load weight, and lexicographic risk ranking.

## What it does

1. Geocodes origin and destination (OpenStreetMap Nominatim).
2. Requests up to **3 real alternative driving routes** from OSRM (never fabricated or duplicated).
3. Samples weather checkpoints every **10 / 25 / 50 miles** along each route geometry.
4. Estimates arrival time at each checkpoint from route distance and duration.
5. Fetches **Open-Meteo** hourly wind, rain, and snow, converted to mph and inches/hour.
6. Classifies risk with the assignment thresholds and load overrides.
7. Ranks routes by: fewest Severe miles → fewest High miles → lowest average risk → shortest time.
8. Shows routes, checkpoints, and a **0–48 hour corridor heatmap** on a pitched 3D MapLibre map, with a cartoon truck driving the selected route.

## Repository layout

```
backend/                 Django REST API
  routing/services/      geocoding, OSRM, weather, risk, ranking
  routing/tests/         unit tests for risk + recommendation
frontend/                React + Vite + Tailwind + MapLibre GL (3D)
```

## Local setup

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py runserver 8000
```

API: `http://127.0.0.1:8000/api/health`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

App: `http://127.0.0.1:5173` (Vite proxies `/api` to Django).

### Tests

```bash
cd backend
source .venv/bin/activate
pytest -q
```

## API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | API + upstream service probes |
| `GET` | `/api/geocode?q=` | Nominatim location search |
| `POST` | `/api/plan-route` | Full plan: routes, weather, risk, heatmap |

### `POST /api/plan-route`

```json
{
  "origin": "Chicago, IL",
  "destination": "Detroit, MI",
  "departure": "2026-12-19T12:00:00Z",
  "load_lb": 28000,
  "interval_miles": 25
}
```

`interval_miles` must be `10`, `25`, or `50`.

Response includes route geometry, checkpoints (coords, ETA, weather, risk), severe/high miles, average risk, recommended route id, and heatmap hourly series (0–48 hours from now).

## Risk rules

Wind (mph): `<25` Low, `25–34` Moderate, `35–44` High, `45–54` Severe, `≥55` No Travel  
Rain (in/hr): `<0.10` Low, `0.10–0.25` Moderate, `0.25–0.50` High, `0.50–1.00` Severe, `>1.00` No Travel  
Snow (in/hr): `<0.5` Low, `0.5–1.0` Moderate, `1.0–2.0` High, `2.0–3.0` Severe, `>3.0` No Travel  

Load overrides:

- Wind `≥55` mph → No Travel for any load
- Wind `45–54` mph and load `>30,000` lb → No Travel
- Wind `35–44` mph and load `>40,000` lb → Severe

Overall checkpoint risk is the **highest** of wind, rain, and snow, then load overrides. Missing observations are **Unknown**, never Low.

Severe/High miles use each checkpoint’s **segment length** along the polyline, not checkpoint counts.

## Architecture

- **Frontend** never talks to Nominatim, OSRM, or Open-Meteo directly (no secrets in the browser; Nominatim also requires a server-side User-Agent).
- **Weather calls are batched and cached** (~15 minutes) by rounded coordinates.
- **Heatmap** uses real hourly forecasts at sampled corridor points. Color between points is a **visual approximation** (stated in the UI).

## Assumptions and limitations

- Public OSRM (`router.project-osrm.org`) is a demo server. It may be rate-limited and is not truck-restriction-aware (no height/weight legal routing).
- Open-Meteo hourly rain/snow is the accumulation for that hour, used as in/hr.
- If OSRM returns fewer than 3 unique alternatives, the app shows only the real routes.
- Forecasts beyond Open-Meteo coverage (or unmatched hours) are Unknown.
- Heatmap slider is **hours from now** (0–48), which is the forecast product; checkpoint risk still uses the truck’s ETA.

## Deployment

This repo is ready to host as two services:

1. **Backend:** Render / Railway / Fly — Python, `gunicorn config.wsgi:application`, set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=false`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`.
2. **Frontend:** Vercel / Netlify / Cloudflare Pages — `npm run build`, set `VITE_API_BASE` to `https://<api-host>/api`.

No database is required for the product (SQLite is only Django’s default bootstrap).

Hosting accounts cannot be created from this workspace. After you deploy, put the live URLs here.

## Loom walkthrough (5–10 min)

Suggested outline:

1. Problem and stack (45s)
2. Plan Chicago → Detroit, show 1–3 live routes (2 min)
3. Checkpoint popups: ETA, wind/rain/snow, risk (2 min)
4. Load rule: raise weight and show ranking / No Travel (1 min)
5. Heatmap slider 0–48h, wind/rain/snow (1 min)
6. Status page + tests + architecture (1 min)

## License

Assignment / educational use.
