# Bike Availability Forecast — Modular Frontend Architecture

**Assignment 1: Design and Implementation of a Modular Frontend Application Architecture (LO1)**  
**Student:** Temirlan Sayat (Group CSE-2604M, Astana IT University)  
**Thesis Alignment:** *Development of a Machine Learning-Based System for Predicting Bicycle Availability at Bike-Sharing Stations* (Dublin Bikes)

A minimalist, modular Single Page Application (SPA) built with **React 19, TypeScript, Vite, and Redux Toolkit**. It implements strict Feature-Based modularity, the Container/Presenter pattern, predictable asynchronous state management, and decoupled cross-feature event handling against the thesis REST API contract (`GET /api/stations`, `GET /api/stations/{id}/history`, `GET /api/analytics/evaluation`).

## Architectural Highlights

- **Feature-Based Architecture (`src/features/*`)**: Four self-contained modules (`stations`, `analytics`, `notifications`, `auth`) exposed exclusively through public barrel files (`index.ts`) with **zero direct feature-to-feature imports**.
- **Container / Presenter Pattern**: Stateful orchestration (`*Container.tsx`) is strictly separated from store-agnostic pure UI presenters (`*View.tsx`).
- **Predictable Async State (`Redux Toolkit`)**: Typed slices, `createAsyncThunk` with explicit `idle | loading | succeeded | failed` states, and memoized selectors (`createSelector`).
- **Decoupled Cross-Feature Communication**: App-level `listenerMiddleware` (`src/app/listenerMiddleware.ts`) observes forecast syncs, threshold updates, and rejected API calls to push alerts into `features/notifications` without coupling modules.
- **Thesis Domain Fidelity**: Explicitly separates `closed` and `stale` stations (`predicted_bikes: null`, never coerced to `0`), surfaces `input_age_minutes`, supports `Now / +15m / +30m / +60m` horizons, `persistence-v1` vs `catboost-v1` comparison, Archive Replay (`as_of`), and live HTTP 503 fault injection.

## Documentation & Deliverables

- **System Architecture & Diagrams**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) ([System Architecture SVG](docs/diagrams/system-architecture.svg) · [Async Data Flow SVG](docs/diagrams/async-data-flow.svg))
- **Technical Report (5–7 pages)**: [docs/TECHNICAL_REPORT.md](docs/TECHNICAL_REPORT.md) · [PDF](docs/Technical_Report_Assignment1.pdf) · [DOCX](docs/Technical_Report_Assignment1.docx)
- **Oral Defense Guide**: [docs/DEFENSE_CHEATSHEET.md](docs/DEFENSE_CHEATSHEET.md)

## Project Structure

```text
bike-forecast-arch/
├── docs/
│   ├── ARCHITECTURE.md                  # System & async data-flow diagrams + dependency rules
│   ├── TECHNICAL_REPORT.md              # 5-7 page technical report & comparative analysis
│   ├── Technical_Report_Assignment1.pdf # Print-ready PDF technical report
│   ├── Technical_Report_Assignment1.docx# Editable Word technical report
│   ├── DEFENSE_CHEATSHEET.md            # 5-7 minute oral defense script & Q&A prep
│   └── diagrams/                        # Rendered SVG & PNG architecture diagrams
├── src/
│   ├── app/                             # Composition root (App shell, store, listenerMiddleware, typed hooks)
│   ├── features/
│   │   ├── stations/                    # Dublin Bikes table, horizon switcher, inspector, History->Forecast SVG
│   │   ├── analytics/                   # Network KPIs, Horizon MAE chart, live quality/risk breakdown
│   │   ├── notifications/               # Cross-feature alert log, ToastStack, Archive Replay & API fault controls
│   │   └── auth/                        # Operator login, persona switcher, empty-station threshold (τ)
│   ├── services/                        # Data-access layer matching thesis Go/Python REST contract
│   ├── shared/                          # Pure UI primitives (StateBanner), hooks (useDebounce), domain types
│   ├── styles/                          # Minimalist monochrome CSS
│   └── main.tsx
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Installation & Execution

```bash
git clone https://github.com/timseye/bike-forecast-arch.git
cd bike-forecast-arch
npm install
npm run dev        # Start local dev server (http://localhost:5173)
npm run typecheck  # Verify strict TypeScript types
npm run build      # Production build
npm run preview    # Preview production bundle
```

## Live Demo Flow (5 Minutes)

1. **Stations Tab**: Switch horizons (`Now`, `+15m`, `+30m`, `+60m`) and models (`catboost-v1` vs `persistence-v1`). Inspect how `stale` (Leinster Street South, 24m old) and `closed` (Smithfield North) stations are explicitly excluded rather than coerced to `0`. Click a station to view its **History → Forecast** curve.
2. **Cross-Feature Communication**: Switching horizons triggers an automatic alert toast via `listenerMiddleware` summarizing empty-station risks and stale inputs. Open **Alerts** to see the event log and **Analytics** to see the KPIs and donut breakdown updated reactively.
3. **Async Error Handling**: Click **API Fault: OFF → ON** in the top bar, then click **Sync** or switch horizon. Observe the standardized `StateBanner` HTTP 503 error state and error toast. Turn Fault **OFF** and click **Retry** to recover.
4. **Account Tab**: Change the empty-station threshold `τ` (e.g., from `2` to `5` bikes) and switch back to **Stations** to see alerts recompute dynamically.
