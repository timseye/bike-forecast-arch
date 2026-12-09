# Technical Report: Design and Implementation of a Modular Frontend Application Architecture

**Application:** Bike Availability Forecast — Modular Analytics & Monitoring SPA  
**Thesis Alignment:** *Development of a Machine Learning-Based System for Predicting Bicycle Availability at Bike-Sharing Stations* (Dublin Bikes)  
**Technology Stack:** React 19, TypeScript 5.7, Vite 6, Redux Toolkit 2.5  
**Learning Outcome:** LO1 — Modern SPA Architecture, Component Design Patterns, State Management, and Dependency Injection  

---

## 1. Executive Summary

Data-intensive urban mobility dashboards combine real-time station telemetry, multi-horizon machine learning forecasts, data-freshness indicators, and operational alerts. When implemented without clear architectural boundaries, frontend codebases quickly accumulate tight coupling between UI markup, state mutations, and transport logic, making parallel feature development and reliable error handling difficult.

This report documents the architectural design, implementation, and evaluation of the **Bike Availability Forecast** frontend SPA. Built around **Feature-Based Architecture**, the **Container/Presenter pattern**, **Redux Toolkit**, and an **event-driven middleware bus**, the application cleanly isolates four independent functional domains: Station Forecast Exploration (`stations`), Model & Quality Analytics (`analytics`), Alerts & Archive Replay Settings (`notifications`), and Operator Authentication & Alert Thresholds (`auth`). All data contracts mirror the target thesis Go/Python REST API (`GET /api/stations`, `GET /api/stations/{id}/history`, `GET /api/analytics/evaluation`), allowing seamless transition from mock replay data to live backend services without modifying UI components.

---

## 2. Functional Requirements & Thesis Alignment

The frontend addresses five functional requirements directly aligned with both Assignment 1 and the master's thesis prototype specification:

1. **Station Explorer & Forecast Inspector (`features/stations`)**: Displays Dublin Bikes stations across forecast horizons (`Now`, `+15m`, `+30m`, `+60m`) and model versions (`catboost-v1` vs `persistence-v1`), with debounced search, status filtering, and a per-station **History → Forecast** curve bounded strictly by `<= as_of` to prevent data leakage.
2. **Explicit Data Quality Semantics**: Stale inputs (`input_age_minutes > 15`) and closed stations (`is_renting = false`) are represented with explicit `quality_status` flags (`stale`, `closed`) and `predicted_bikes: null`, never coerced to `0 bikes`.
3. **Evaluation Dashboard & Visualization (`features/analytics`)**: Presents network-level KPIs, horizon-wise MAE comparison (`persistence-v1` vs `catboost-v1` across `+15m / +30m / +60m`), and a live station quality/risk donut chart derived reactively from the store.
4. **Alerts & Archive Replay Controls (`features/notifications`)**: Captures cross-feature events (empty-station alerts, stale-input warnings, API failures) in a persistent log and floating toast stack, while exposing Archive Replay clock (`as_of`), mock latency, and HTTP 503 fault injection.
5. **Authentication & Operator Profile (`features/auth`)**: Supports signing in, switching operator personas (`ML Researcher`, `Operations Analyst`, `City Dispatcher`), and configuring the empty-station alert threshold `τ`.

---

## 3. Architectural Design & Patterns

### 3.1 Feature-Based Architecture

Source code is partitioned vertically by business capability under `src/features/` rather than horizontally by technical role:

```text
src/
├── app/            # Composition root (App shell, store, listenerMiddleware, typed hooks)
├── features/       # Isolated domain slices (stations, analytics, notifications, auth)
├── services/       # Data-access abstraction matching thesis Go/Python REST contracts
└── shared/         # Reusable UI primitives (StateBanner), hooks (useDebounce), domain types
```

Each feature exposes a single public barrel (`index.ts`). No feature imports from a sibling feature. This enforces high internal cohesion and allows independent parallel development (e.g., replacing the station table with a MapLibre GL map inside `features/stations` without touching `analytics`, `notifications`, or `auth`).

### 3.2 Container / Presenter Pattern

Every feature separates stateful coordination from visual rendering:

- **Containers** (`StationsContainer`, `AnalyticsContainer`, `NotificationsContainer`, `AuthContainer`) subscribe to Redux via `useAppSelector`, dispatch async thunks via `useAppDispatch`, manage custom hooks (`useDebounce`), and compute memoized view-models.
- **Presenters** (`StationsView`, `AnalyticsView`, `NotificationsView`, `AuthView`) contain **zero Redux or API imports** and receive all data and callbacks strictly via typed props. Presenters remain deterministic, lightweight, and trivially unit-testable.

### 3.3 Isolated Data Access Layer (`src/services/apiClient.ts`)

All asynchronous data retrieval, Archive Replay timestamp logic, latency simulation, and HTTP 503 fault injection live exclusively inside `src/services/apiClient.ts`. Components and slices depend only on TypeScript domain contracts (`StationRecord`, `HistoryPoint`, `AnalyticsSummary`). Migrating from the mock adapter to the thesis Go API (`:8080`) requires replacing only `apiClient.ts`.

### 3.4 Reusable Shared Utilities (`src/shared/`)

- `useDebounce<T>`: Prevents excessive store updates and selector recomputations during live station filtering.
- `StateBanner`: Standardizes `loading` indicators and `failed` error banners with `Retry` actions across all modules.
- `domain.ts`: Centralizes canonical TypeScript interfaces matching the thesis PostgreSQL/REST schema.

---

## 4. Asynchronous State Management & Cross-Feature Communication

### 4.1 Predictable Async Lifecycle (`createAsyncThunk`)

All asynchronous operations (`fetchStations`, `fetchStationHistory`, `fetchAnalyticsSummary`, `loginUser`, `updateUserProfile`) follow a strict finite state machine (`idle | loading | succeeded | failed`):

- `pending`: Displays `StateBanner` loading state and clears stale error strings.
- `fulfilled`: Commits immutable updates via Immer (built into Redux Toolkit).
- `rejected`: Captures structured errors via `rejectWithValue`, preserves last valid UI state, and surfaces an inline **Retry** button.

### 4.2 Memoized Selectors

`selectFilteredStations` (`src/features/stations/stationsSlice.ts`) uses `createSelector` so station search and quality filtering recompute only when `items`, `searchQuery`, or `filter` change—remaining unaffected by notification or profile updates.

### 4.3 Zero-Coupling Cross-Feature Communication

Cross-feature coordination is achieved without direct feature-to-feature imports:

1. **Event-Driven `listenerMiddleware`** (`src/app/listenerMiddleware.ts`): Registered at the composition root (`src/app/store.ts`), it observes `fetchStations.fulfilled`, `loginUser.fulfilled`, `updateUserProfile.fulfilled`, and any rejected thunk (`isRejected`), automatically dispatching `pushAlert` into `features/notifications`.
2. **Shared Store Reactivity**: `AnalyticsContainer` derives live station health and empty-alert counts from `state.stations.items` via `useMemo`. Updating threshold `τ` in `features/auth` or changing horizon in `features/stations` updates `features/analytics` automatically.

---

## 5. Scalability & Maintainability Evaluation

### 5.1 Potential Bottlenecks at Scale

1. **Upfront Bundle Growth**: Static imports of all feature reducers in `store.ts` scale poorly beyond ~20 features.
2. **Manual Server-State Boilerplate**: Managing REST caching, polling, and stale-while-revalidate lifecycles manually with `createAsyncThunk` increases boilerplate as endpoints grow.
3. **Large Station Lists / Map Rendering**: When scaling from 8 pilot stations to 110+ Dublin Bikes stations (or multi-city GBFS feeds), linear array updates and full table re-renders become costly.
4. **Boundary Erosion**: Without automated lint rules, developers may accidentally introduce direct cross-feature imports.

### 5.2 Architectural Mitigations

- **Code Splitting & Dynamic Slice Injection**: Pair `React.lazy()` with Redux Toolkit's `combineSlices` for on-demand feature loading.
- **RTK Query**: Adopt RTK Query in `src/services/` once the Go REST API is live to automate caching, deduplication, and background 5-minute polling.
- **Normalized State (`createEntityAdapter`)**: Store station records by `station_id` map for `O(1)` updates when integrating MapLibre GL markers.
- **ESLint Module Boundaries**: Enforce `no-restricted-imports` so `src/features/<A>` cannot import `src/features/<B>`.

---

## 6. Comparative Architectural Analysis

| Criterion | Feature-Based React + Redux Toolkit (Selected) | Layer-Based React + Context API | Angular Standalone + Hierarchical DI |
| --- | --- | --- | --- |
| **Modularity** | High — vertical domain folders with strict barrel APIs | Low — single change spans `/components`, `/context`, `/hooks`, `/api` | High — standalone components with scoped route providers |
| **Cross-Feature Events** | Clean via `listenerMiddleware` & shared store | Awkward — nested Context providers or prop drilling | Clean via injectable RxJS/Signal services in `Core` |
| **Render Performance** | High — granular `useAppSelector` + `createSelector` | Degrades at scale — Context updates re-render all consumers | High — Signals / OnPush change detection |
| **Async & Debugging** | Strong (`createAsyncThunk`, Redux DevTools time-travel) | Manual `useEffect` + `useReducer`, no unified middleware | Strong (RxJS pipelines, HTTP interceptors), steeper curve |
| **Dependency Injection** | Implicit via ES modules, props, and store middleware | Implicit via React Context | First-class compile-time hierarchical DI container |
| **Bundle & Velocity** | Lean (~94 kB gzipped), fast Vite builds (~2.1 s) | Smallest initial setup, high long-term maintenance cost | Larger framework footprint, strongest enterprise conventions |

### Justification of Selected Approach

- **Over Layer-Based React + Context API**: React Context is suited for low-frequency configuration (theme, locale), not multi-feature asynchronous telemetry where horizon switches, replay clock changes, and global error alerts interact continuously. Feature-based Redux Toolkit avoids cascading re-renders and centralizes cross-cutting error/alert handling in `listenerMiddleware`.
- **Over Angular Standalone + Hierarchical DI**: While Angular's built-in DI is well-suited to large multi-team organizations, this thesis prototype prioritizes a minimal, fast-iterating analytics SPA that integrates cleanly with MapLibre GL JS and a Go/Python backend. React + TypeScript + RTK delivers strict type safety, clear Container/Presenter separation, and a compact ~94 kB gzipped bundle with minimal ceremony.

---

## 7. Conclusion

The Bike Availability Forecast SPA demonstrates that Feature-Based modularity, Container/Presenter separation, explicit async state machines, and event-driven middleware produce a clean, maintainable frontend architecture. Because all domain models and service boundaries align directly with the master's thesis API specification, the codebase serves both as a complete architectural reference for LO1 and as a ready-to-extend foundation for the thesis `web/` prototype.
