# Technical Report: Design and Implementation of a Modular Frontend Application Architecture

| Field | Details |
| --- | --- |
| **Assignment** | Assignment 1 — Design and Implementation of a Modular Frontend Application Architecture (LO1) |
| **Course** | Advanced Frontend |
| **Student** | Temirlan Sayat (Group CSE-2604M) |
| **Institution** | Astana IT University |
| **Application** | Bike Availability Forecast — Modular Analytics & Monitoring SPA |
| **Thesis Alignment** | *Development of a Machine Learning-Based System for Predicting Bicycle Availability at Bike-Sharing Stations* (Dublin Bikes) |
| **Technology Stack** | React 19, TypeScript 5.7, Vite 6, Redux Toolkit 2.5 |
| **Repository** | `https://github.com/timseye/bike-forecast-arch` |
| **Date** | December 2026 |

---

## 1. Executive Summary

Data-intensive urban mobility dashboards combine live station telemetry, multi-horizon machine learning forecasts, data-freshness indicators, and operational alerts. When implemented without clear architectural boundaries, Single Page Applications (SPAs) quickly accumulate tight coupling between presentation markup, business rules, state mutations, and transport logic. That coupling stalls parallel development, introduces cascading re-renders, and makes error recovery inconsistent.

This report presents the architectural design, implementation, and critical evaluation of the **Bike Availability Forecast** frontend SPA. Built with **React 19**, **TypeScript**, **Vite**, and **Redux Toolkit**, the architecture combines four complementary patterns:

1. **Feature-Based Architecture** (`src/features/*`) partitioning the application into four isolated vertical domains with barrel-only exports and zero sibling imports.
2. **Container / Presenter Separation** isolating Redux orchestration and custom hooks (`*Container.tsx`) from pure, store-agnostic presentation components (`*View.tsx`).
3. **Predictable Asynchronous State Machines** (`createAsyncThunk` + `createSelector`) enforcing explicit `idle | loading | succeeded | failed` transitions and memoized view projections.
4. **Event-Driven Cross-Feature Communication** (`listenerMiddleware`) decoupling inter-module notifications and global error capture from individual domain slices.

All TypeScript interfaces and service endpoints mirror the target master's thesis REST API (`GET /api/stations`, `GET /api/stations/{id}/history`, `GET /api/analytics/evaluation`), enabling drop-in replacement of the mock replay adapter with the production Go/Python backend without modifying a single UI component.

---

## 2. Functional Requirements & Thesis Alignment

The application fulfills all functional modules specified in Assignment 1 while remaining directly aligned with the Dublin Bikes thesis prototype specification:

1. **Station Explorer & Forecast Inspector (`features/stations`)**: Displays Dublin Bikes stations across forecast horizons (`Now`, `+15m`, `+30m`, `+60m`) and model versions (`catboost-v1` vs. `persistence-v1`), supporting debounced search, quality/alert filtering, and a per-station **History → Forecast** SVG chart bounded strictly by `<= as_of` to prevent future data leakage.
2. **Explicit Data-Quality Semantics**: Stale telemetry (`input_age_minutes > 15`) and closed stations (`is_renting = false`) carry explicit `quality_status` values (`stale`, `closed`, `insufficient_history`) and `predicted_bikes: null`, preventing missing data from being silently coerced into `0 bikes`.
3. **Evaluation Dashboard & Data Visualization (`features/analytics`)**: Renders network-level KPIs, a grouped horizon MAE comparison chart (`persistence-v1` vs. `catboost-v1` across `+15m / +30m / +60m` with empty-alert F1 scores), and a live station status/risk breakdown donut chart derived reactively from store state.
4. **Alerts & Archive Replay Controls (`features/notifications`)**: Captures cross-feature domain events (empty-station risk summaries, stale-input warnings, authentication changes, and HTTP 503 failures) in both an inspectable alert log and a dismissible floating toast stack, while providing Archive Replay timestamp (`as_of`), simulated latency, and API fault injection controls.
5. **Authentication & Operator Profile (`features/auth`)**: Supports operator sign-in, role switching across three operational personas (`ML Researcher`, `Operations Analyst`, `City Dispatcher`), and dynamic tuning of the empty-station risk threshold `τ` (bikes).

---

## 3. Architectural Design & Component Responsibilities

### 3.1 High-Level System Architecture

Rather than grouping files horizontally by technical role (`/components`, `/reducers`, `/hooks`), the codebase is partitioned vertically around domain capabilities under `src/features/`, coordinated by a thin composition root (`src/app/`) and supported by an isolated data-access layer (`src/services/`) and shared kernel (`src/shared/`).

![High-Level System Architecture](diagrams/system-architecture.svg)

### 3.2 Annotated Project Structure

```text
bike-forecast-arch/
├── docs/
│   ├── ARCHITECTURE.md               # Mermaid diagrams & dependency boundary rules
│   ├── TECHNICAL_REPORT.md           # Full technical report (also exported to PDF/DOCX)
│   ├── DEFENSE_CHEATSHEET.md         # 5-7 minute oral defense walkthrough & Q&A
│   └── diagrams/                     # Rendered vector SVG & high-DPI PNG diagrams
├── src/
│   ├── app/                          # Composition root
│   │   ├── App.tsx                   # Minimal shell, tab navigation, global API Fault toggle
│   │   ├── store.ts                  # Redux Toolkit store wiring + listenerMiddleware
│   │   ├── listenerMiddleware.ts     # Cross-feature event bus (fulfilled / isRejected)
│   │   └── hooks.ts                  # Typed useAppDispatch & useAppSelector hooks
│   ├── features/                     # Isolated vertical domain modules (zero sibling imports)
│   │   ├── stations/                 # StationsContainer, StationsView, stationsSlice, index.ts
│   │   ├── analytics/                # AnalyticsContainer, AnalyticsView, analyticsSlice, index.ts
│   │   ├── notifications/            # NotificationsContainer, NotificationsView, ToastStack, slice
│   │   └── auth/                     # AuthContainer, AuthView, authSlice, index.ts
│   ├── services/
│   │   └── apiClient.ts              # Isolated REST adapter (Dublin Bikes replay + 503 fault sim)
│   ├── shared/
│   │   ├── components/StateBanner.tsx # Reusable loading/error banner with Retry callback
│   │   ├── hooks/useDebounce.ts      # Generic debounce hook for search input throttling
│   │   └── types/domain.ts           # Canonical TypeScript contracts matching thesis API
│   ├── styles/global.css             # Minimalist monochrome design tokens & layout
│   └── main.tsx                      # React 19 entry point + Redux <Provider>
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### 3.3 Component Responsibilities & Relationships

| Module / Component | Architectural Role | Responsibilities | Collaborators / Dependencies |
| --- | --- | --- | --- |
| `app/App.tsx` | Composition Root / Shell | Renders top navigation, active feature tab, global `ToastStack`, and `API Fault` toggle; bootstraps initial forecast sync. | Feature public barrels (`index.ts`), `app/hooks`, `apiClient` |
| `app/store.ts` | Global State Container | Combines the four feature reducers (`auth`, `stations`, `analytics`, `notifications`) and prepends `listenerMiddleware`. | Feature reducers, `listenerMiddleware` |
| `app/listenerMiddleware.ts` | Cross-Feature Event Bus | Listens to `fetchStations.fulfilled`, `loginUser.fulfilled`, `updateUserProfile.fulfilled`, and global `isRejected` matcher; dispatches `pushAlert`. | Action creators from `auth`, `stations`, `notifications` |
| `stations/StationsContainer` | Feature Container | Reads `selectFilteredStations`, manages debounced search via `useDebounce`, dispatches `fetchStations` and `fetchStationHistory` on horizon/model/threshold changes. | `app/hooks`, `stationsSlice`, `StationsView`, `useDebounce` |
| `stations/StationsView` | Pure Presenter | Renders station table, horizon/model controls, filter chips, `StateBanner`, and History → Forecast SVG curve strictly from props. | `shared/types`, `StateBanner` (zero Redux/API imports) |
| `analytics/AnalyticsContainer` | Feature Container | Dispatches `fetchAnalyticsSummary` and computes live network KPIs and risk buckets from `state.stations.items` via `useMemo`. | `app/hooks`, `analyticsSlice`, `AnalyticsView` |
| `analytics/AnalyticsView` | Pure Presenter | Renders KPI cards, grouped horizon MAE bar chart (`persistence-v1` vs. `catboost-v1`), and station quality/risk donut chart. | `shared/types`, `StateBanner` (zero Redux/API imports) |
| `notifications/*` | Alert & Simulation Feature | Displays persistent alert feed, unread count, floating `ToastStack`, and Archive Replay / latency / fault controls. | `app/hooks`, `notificationsSlice`, `apiClient` |
| `auth/*` | Identity & Preferences Feature | Manages operator login/logout, persona switching, and empty-station alert threshold `τ`. | `app/hooks`, `authSlice` |
| `services/apiClient.ts` | Data Access Layer | Encapsulates REST contracts, replay clock (`as_of`), simulated network latency, and HTTP 503 fault injection. | `shared/types/domain.ts` only |
| `shared/*` | Shared Kernel | Provides `useDebounce<T>`, `StateBanner`, and strict domain contracts (`StationRecord`, `HistoryPoint`, `AnalyticsSummary`). | External libraries (`react`) only |

### 3.4 Dependency Boundary Rules

To preserve module independence as the codebase grows, imports follow a strict one-way acyclic hierarchy:

| Layer | Allowed Imports | Forbidden Imports |
| --- | --- | --- |
| `src/shared/*` | External libraries (`react`) only | `app`, `features`, `services` |
| `src/services/*` | `shared/types` | `app`, `features`, React components |
| `src/features/<A>/*` | `shared`, `services`, `app/hooks` | `features/<B>` (sibling features) |
| `src/app/*` | `features/<name>` (public `index.ts` barrel), `shared` | Internal private files of sibling features |

---

## 4. Implementation & Separation of Concerns

### 4.1 Strict Container / Presenter Separation

Every functional module separates stateful coordination from visual rendering:

- **Containers** (`*Container.tsx`) own store subscriptions (`useAppSelector`), thunk dispatches (`useAppDispatch`), side-effect hooks (`useEffect`), and custom hooks (`useDebounce`). They pass flat, typed view-models and callback handlers downward.
- **Presenters** (`*View.tsx`) contain **zero Redux and zero `apiClient` imports**. Because every presenter is a deterministic function of its props, UI states (empty tables, stale badges, HTTP 503 banners, SVG forecast curves) can be rendered and tested in isolation without mocking a store or network transport.

### 4.2 Isolated Service Layer & Contract Fidelity

All asynchronous data retrieval resides exclusively inside `src/services/apiClient.ts`, which exposes three namespaced adapters (`apiClient.stations`, `apiClient.analytics`, `apiClient.auth`). Every payload conforms strictly to the thesis PostgreSQL/REST contracts defined in `src/shared/types/domain.ts`:

- `StationRecord` splits live telemetry (`current`) from model output (`forecast`), carrying `input_age_minutes`, `empty_probability: null` (omitted honestly until calibrated probabilities are trained), and `quality_status`.
- Changing the empty-station threshold `τ` in `features/auth` causes `StationsContainer` to re-query `fetchStations({ horizon, modelVersion, emptyThreshold })`, recalculating `empty_alert` without coupling `auth` to `stations`.
- Migrating from the replay mock to the live Go REST API (`:8080`) requires modifying only `src/services/apiClient.ts`.

### 4.3 Reusable Shared Primitives

- **`useDebounce<T>`** (`src/shared/hooks/useDebounce.ts`): Delays propagating fast keystrokes in the station search input by 220 ms before dispatching `setSearchQuery`, avoiding redundant selector runs on every character.
- **`StateBanner`** (`src/shared/components/StateBanner.tsx`): Enforces uniform UX for `loading` indicators and `failed` error banners with an inline **Retry** button across `stations`, `analytics`, and `auth`.

---

## 5. Asynchronous State Management & Cross-Feature Communication

### 5.1 Predictable Async State Machine

All five async thunks (`fetchStations`, `fetchStationHistory`, `fetchAnalyticsSummary`, `loginUser`, `updateUserProfile`) implement a uniform four-state finite state machine (`AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed'`):

1. **`pending`**: Transitions `status = 'loading'` and clears previous `error` strings so `StateBanner` displays a consistent loading indicator.
2. **`fulfilled`**: Commits immutable state updates via Immer (integrated inside Redux Toolkit's `createSlice`), eliminating accidental mutation bugs.
3. **`rejected`**: Captures typed error strings via `rejectWithValue`, sets `status = 'failed'`, preserves the last valid dataset on screen rather than blanking the UI, and surfaces a one-click **Retry** action.

![Unidirectional Async Data Flow](diagrams/async-data-flow.svg)

### 5.2 Memoized Derived State (`createSelector`)

In `src/features/stations/stationsSlice.ts`, `selectFilteredStations` combines `items`, `searchQuery`, and `filter` through Reselect's `createSelector`. As a result, station search and quality-status filtering recompute strictly when one of those three inputs changes—remaining completely insulated from unrelated updates in `notifications` or `auth`.

### 5.3 Zero-Coupling Cross-Feature Communication

Independent modules coordinate through two strictly decoupled mechanisms instead of direct imports:

1. **App-Level Event Bus (`src/app/listenerMiddleware.ts`)**: Registered once in `store.ts`, the middleware reacts to domain actions without modifying the emitting slices:
   - On `fetchStations.fulfilled`, it inspects the returned payload for `empty_alert` and `stale` counts and dispatches `pushAlert` into `features/notifications`.
   - On `loginUser.fulfilled` and `updateUserProfile.fulfilled`, it emits informational audit alerts containing the active operator role and updated threshold `τ`.
   - On any rejected thunk (matched globally via Redux Toolkit's `isRejected` matcher), it infers `sourceFeature` from the action type prefix and pushes a standardized `kind: 'error'` alert toast.
2. **Reactive Store Projection**: `AnalyticsContainer` subscribes directly to `state.stations.items` and computes live network KPIs and quality/risk distributions inside `useMemo`. Switching horizons in `stations` or adjusting `τ` in `auth` updates `analytics` automatically with zero imperative glue code.

---

## 6. Scalability & Maintainability Evaluation

### 6.1 Anticipated Bottlenecks at Production Scale

1. **Static Upfront Bundle Growth**: `store.ts` currently imports all four feature reducers eagerly. While acceptable for 4 modules (current production bundle: `302.5 kB` raw / `94.3 kB` gzipped JS and `1.93 kB` gzipped CSS; Vite build time `~2.25 s`), scaling to 20+ modules would inflate initial JavaScript parse time.
2. **Manual Server-State Lifecycle**: Writing individual `createAsyncThunk` reducers for caching, request deduplication, polling intervals, and stale-while-revalidate invalidation creates growing boilerplate as REST endpoints multiply.
3. **High-Density Station Rendering**: Moving from the 8-station replay sample to all 110+ Dublin Bikes stations (or multi-city GBFS feeds with MapLibre GL WebGL markers) makes linear array scans and full table re-renders measurable bottlenecks.
4. **Architectural Drift in Multi-Developer Teams**: Without automated static enforcement, developers under deadline pressure can accidentally introduce cross-feature imports (`features/stations` importing `features/notifications`), eroding modularity over time.

### 6.2 Concrete Architectural Mitigations

- **Route-Level Code Splitting & Dynamic Slice Injection**: Combine `React.lazy()` with Redux Toolkit 2's `combineSlices` so secondary domains (e.g., historical evaluation reports or admin panels) load code and inject reducers on demand.
- **Migration of Server Cache to RTK Query**: Replace manual read thunks inside `src/services/` with an RTK Query API slice once the Go backend is live, gaining automatic 5-minute polling, cache tag invalidation, and request deduplication while retaining `listenerMiddleware` for cross-feature alerting.
- **Normalized Entity Storage (`createEntityAdapter`) & Virtualization**: Store stations by `station_id` dictionary for `O(1)` lookup and selective row/marker updates, paired with list virtualization (`@tanstack/react-virtual`) for large city feeds.
- **Automated Boundary Enforcement**: Add ESLint `no-restricted-imports` (or `eslint-plugin-boundaries`) rules in CI to fail builds if any file inside `src/features/<A>` imports from `src/features/<B>` or bypasses a feature's `index.ts` barrel.

---

## 7. Comparative Architectural Analysis & Justification

### 7.1 Comparison Across SPA Architectures

| Evaluation Criterion | Feature-Based React + Redux Toolkit (Selected) | Layer-Based React + Context API | Angular Standalone + Hierarchical DI |
| --- | --- | --- | --- |
| **Modularity & Team Scaling** | High — vertical domain folders with barrel-only exports and zero sibling imports | Low — a single feature edit touches `/components`, `/context`, `/hooks`, and `/api` | High — standalone components with route-scoped providers and strict conventions |
| **Cross-Feature Communication** | Clean & centralized via `listenerMiddleware` and shared store selectors | Fragile — nested Context providers, ad-hoc callbacks, or prop drilling | Clean — injectable RxJS / Signal services provided in `Core` or route scopes |
| **Rendering Performance** | High — granular `useAppSelector` subscriptions + `createSelector` memoization | Degrades at scale — Context value updates re-render all consuming subtrees | High — fine-grained Signals and `OnPush` change detection |
| **Async Flow & Debuggability** | Strong — standardized `createAsyncThunk` states + Redux DevTools time-travel | Manual `useEffect`/`useReducer` boilerplate; no unified middleware layer | Strong — RxJS operators and HTTP interceptors, steeper onboarding curve |
| **Dependency Injection** | Lightweight — ES module boundaries, prop injection, and store middleware | Implicit via React Context providers | First-class compile-time hierarchical DI container (`InjectionToken`, `@Injectable`) |
| **Bundle Footprint & Velocity** | Lean (`~94 kB` gzipped JS, `~2.25 s` Vite build), rapid iteration | Smallest initial boilerplate, highest long-term refactoring cost | Larger framework runtime, strongest enterprise standardization |

### 7.2 Justification of Technology and Design Decisions

- **Why Feature-Based React + Redux Toolkit over Layer-Based React + Context API**: React Context excels at low-frequency ambient configuration (theme, locale, active user), not multi-feature asynchronous telemetry where horizon switches, replay clock adjustments, threshold changes, and HTTP 503 faults interact continuously. Redux Toolkit eliminates provider nesting, avoids unnecessary subtree re-renders through `createSelector`, and centralizes cross-cutting error/alert orchestration in a single 82-line `listenerMiddleware.ts` file.
- **Why React + Redux Toolkit over Angular Standalone + Hierarchical DI**: Angular's built-in hierarchical Dependency Injection and opinionated module structure are strong advantages for large multi-squad enterprise organizations. However, for a lean research-oriented analytics SPA that pairs with a Go/Python inference backend and future MapLibre GL JS spatial layers, React 19 + TypeScript + Vite + RTK achieves strict type safety, crisp Container/Presenter decoupling, and a compact ~94 kB gzipped bundle with minimal framework ceremony.

---

## 8. Conclusion

The **Bike Availability Forecast** SPA demonstrates that combining Feature-Based vertical slicing, pure Container/Presenter separation, predictable `createAsyncThunk` state machines, and event-driven `listenerMiddleware` yields a clean, testable, and scalable frontend architecture. All four functional modules operate independently with zero sibling imports, handle simulated HTTP 503 faults and recovery gracefully, and adhere strictly to the thesis REST and data-quality contracts—making the repository both a complete LO1 architectural deliverable and a production-ready foundation for the master's thesis `web/` interface.
