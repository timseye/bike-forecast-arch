# Assignment 1: Modular Frontend Application Architecture

**Course:** Advanced Frontend (LO1)  
**Student:** Temirlan Sayat, CSE-2604M  
**University:** Astana IT University  
**Application:** Bike Availability Forecast (Dublin Bikes prototype)  
**Stack:** React 19, TypeScript, Vite, Redux Toolkit  
**Repository:** https://github.com/timseye/bike-forecast-arch  
**Date:** December 2026

## 1. Introduction and Requirements

This report describes the frontend architecture implemented for Assignment 1. Instead of building a generic CRUD demo, I aligned the application domain with my master's thesis project on forecasting bicycle availability for Dublin Bikes stations. The application is a single-page analytics and monitoring tool designed to keep UI components, state logic, and API access separated so features can be developed independently.

The main functional requirements covered in the app are:

1. **Station Explorer and Forecast View (`stations`):** Lists Dublin Bikes stations with current bike counts and predicted availability for `Now`, `+15m`, `+30m`, and `+60m` horizons using two models (`catboost-v1` and `persistence-v1`). Includes search, status filtering, and a station detail panel with an SVG history-to-forecast chart.
2. **Data Quality Handling:** Stations with old telemetry (`input_age_minutes > 15`) or closed status (`is_renting = false`) are marked as `stale` or `closed` with `predicted_bikes: null`, rather than showing `0 bikes`.
3. **Analytics Dashboard (`analytics`):** Shows network summary KPIs, a bar chart comparing MAE across `+15m`, `+30m`, and `+60m` for both models, and a live breakdown of station statuses and empty-station risk.
4. **Alerts and Replay Controls (`notifications`):** Displays cross-feature alerts in a log and toast notifications, and lets the operator change the Archive Replay timestamp (`as_of`), simulated latency, and an HTTP 503 fault toggle.
5. **Authentication and User Settings (`auth`):** Supports login/logout, switching between three demo operator profiles (`ML Researcher`, `Operations Analyst`, `City Dispatcher`), and changing the empty-station alert threshold `τ`.

## 2. System Architecture and Project Structure

### 2.1 High-Level Architecture

The project uses a Feature-Based Architecture. Code is grouped by domain feature under `src/features/` instead of grouping by file type (`/components`, `/reducers`, `/hooks`). Each feature exposes only what is needed through an `index.ts` file, and features do not import from each other directly.

![System Architecture](diagrams/system-architecture.svg)

### 2.2 Project Structure

```text
bike-forecast-arch/
├── docs/
│   ├── ARCHITECTURE.md               # Mermaid diagrams and import rules
│   ├── TECHNICAL_REPORT.md           # Technical report
│   └── diagrams/                     # System and async flow diagrams
├── src/
│   ├── app/
│   │   ├── App.tsx                   # Top navigation, active tab, toast host, API fault toggle
│   │   ├── store.ts                  # Redux store configuration
│   │   ├── listenerMiddleware.ts     # Cross-feature alert listener
│   │   └── hooks.ts                  # Typed useAppDispatch and useAppSelector
│   ├── features/
│   │   ├── stations/                 # StationsContainer, StationsView, stationsSlice, index.ts
│   │   ├── analytics/                # AnalyticsContainer, AnalyticsView, analyticsSlice, index.ts
│   │   ├── notifications/            # NotificationsContainer, NotificationsView, ToastStack, slice
│   │   └── auth/                     # AuthContainer, AuthView, authSlice, index.ts
│   ├── services/
│   │   └── apiClient.ts              # Mock REST client matching the thesis API schema
│   ├── shared/
│   │   ├── components/StateBanner.tsx # Shared loading and error/retry banner
│   │   ├── hooks/useDebounce.ts      # Debounce hook for search input
│   │   └── types/domain.ts           # Shared TypeScript interfaces
│   ├── styles/global.css
│   └── main.tsx
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### 2.3 Component Responsibilities and Relationships

| Module / Component | Role | Main Responsibility | Dependencies |
| --- | --- | --- | --- |
| `app/App.tsx` | App Shell | Renders top nav, switches between feature tabs, hosts `ToastStack` and `API Fault` toggle. | Feature `index.ts` barrels, `app/hooks`, `apiClient` |
| `app/store.ts` | Global Store | Combines `auth`, `stations`, `analytics`, and `notifications` reducers and attaches `listenerMiddleware`. | Feature reducers, `listenerMiddleware` |
| `app/listenerMiddleware.ts` | Event Bus | Watches `fetchStations.fulfilled`, auth actions, and rejected thunks (`isRejected`) to dispatch alerts. | Action creators from `auth`, `stations`, `notifications` |
| `StationsContainer` | Container | Subscribes to `selectFilteredStations`, debounces search input, dispatches `fetchStations` and `fetchStationHistory`. | `app/hooks`, `stationsSlice`, `StationsView`, `useDebounce` |
| `StationsView` | Presenter | Renders station table, filters, `StateBanner`, and SVG history/forecast chart strictly from props. | `shared/types`, `StateBanner` |
| `AnalyticsContainer` | Container | Fetches evaluation metrics (`fetchAnalyticsSummary`) and derives live station counts from `state.stations.items`. | `app/hooks`, `analyticsSlice`, `AnalyticsView` |
| `AnalyticsView` | Presenter | Renders KPI cards, MAE comparison bars, and status/risk donut chart from props. | `shared/types`, `StateBanner` |
| `notifications/*` | Feature | Shows alert history, unread counter, toast notifications, and Archive Replay / fault settings. | `app/hooks`, `notificationsSlice`, `apiClient` |
| `auth/*` | Feature | Handles login/logout, demo personas, and updating the empty-station threshold `τ`. | `app/hooks`, `authSlice` |
| `services/apiClient.ts` | Data Layer | Implements mock endpoints (`/api/stations`, `/api/stations/{id}/history`, `/api/analytics/evaluation`) with latency and 503 errors. | `shared/types/domain.ts` |
| `shared/*` | Shared Layer | Reusable `useDebounce` hook, `StateBanner` component, and TypeScript domain types. | `react` only |

### 2.4 Import Rules

| Layer | Allowed Imports | Not Allowed |
| --- | --- | --- |
| `src/shared/*` | External libraries (`react`) | `app`, `features`, `services` |
| `src/services/*` | `shared/types` | `app`, `features`, UI components |
| `src/features/<A>/*` | `shared`, `services`, `app/hooks` | `features/<B>` (other features) |
| `src/app/*` | `features/<name>` (`index.ts` only), `shared` | Internal files inside features |

## 3. Implementation Details

### 3.1 Container / Presenter Pattern

Each feature splits state logic from presentation:

- **Containers** (`StationsContainer`, `AnalyticsContainer`, `NotificationsContainer`, `AuthContainer`) read from Redux using `useAppSelector`, dispatch thunks via `useAppDispatch`, and manage effects or hooks like `useDebounce`.
- **Presenters** (`StationsView`, `AnalyticsView`, `NotificationsView`, `AuthView`) have no Redux or `apiClient` imports. They only receive typed props and callbacks, which makes them easy to read, reuse, and test without mocking the store.

### 3.2 Data Access Layer and Shared Utilities

All API logic is placed in `src/services/apiClient.ts`. It follows the same REST data structures defined in `src/shared/types/domain.ts` (`StationRecord`, `HistoryPoint`, `AnalyticsSummary`) as my thesis backend. When the real Go API is connected later, only `apiClient.ts` needs to change while the Redux slices and views stay untouched.

Two shared utilities are reused across modules:

- **`useDebounce<T>` (`src/shared/hooks/useDebounce.ts`):** Delays search input updates by 220 ms before updating Redux, avoiding unnecessary filtering on every keystroke.
- **`StateBanner` (`src/shared/components/StateBanner.tsx`):** Provides a consistent loading message and error banner with a `Retry` button across `stations`, `analytics`, and `auth`.

## 4. Asynchronous State Management and Module Communication

### 4.1 Async Lifecycle with `createAsyncThunk`

Every async request (`fetchStations`, `fetchStationHistory`, `fetchAnalyticsSummary`, `loginUser`, `updateUserProfile`) tracks a simple status field: `idle | loading | succeeded | failed`.

- On `pending`, `status` becomes `loading` and previous error text is cleared.
- On `fulfilled`, Redux Toolkit updates the slice immutably via Immer.
- On `rejected`, `rejectWithValue` stores a readable error message, keeps the previously loaded data visible instead of clearing the screen, and shows a `Retry` button via `StateBanner`.

To test error handling live, the top bar has an `API Fault` toggle that makes `apiClient.ts` reject requests with HTTP 503.

![Unidirectional Async Data Flow](diagrams/async-data-flow.svg)

### 4.2 Memoized Selectors and Cross-Feature Communication

Station filtering (`selectFilteredStations` in `stationsSlice.ts`) uses `createSelector` so the filtered array is only recomputed when `items`, `searchQuery`, or `filter` change. Updates to notifications or auth state do not trigger re-filtering.

Independent modules communicate in two ways without importing each other:

1. **`listenerMiddleware` (`src/app/listenerMiddleware.ts`):** Registered in `store.ts`. It listens to `fetchStations.fulfilled` (to notify about empty-station risks and stale feeds), `loginUser.fulfilled` and `updateUserProfile.fulfilled` (to log profile/threshold changes), and any rejected thunk via `isRejected` (to push an error alert). All of these dispatch `pushAlert` into `features/notifications`.
2. **Shared Store Subscriptions:** `AnalyticsContainer` reads `state.stations.items` with `useMemo`. When the user changes the forecast horizon in `stations` or updates threshold `τ` in `auth`, the station list re-fetches and the `analytics` KPIs and donut chart update automatically.

## 5. Scalability Issues and Planned Improvements

The current build is compact (`302 kB` raw / `94 kB` gzipped JS, `1.9 kB` gzipped CSS, builds in ~2.1 s), but several issues would appear as the project grows:

1. **Static Reducer Imports:** `store.ts` imports all four feature slices upfront. With 20+ features, initial load time would grow. *Fix:* use `React.lazy()` with Redux Toolkit's `combineSlices` to load features on demand.
2. **Repeated Thunk Boilerplate:** Writing manual `createAsyncThunk` handlers for caching, retries, and periodic 5-minute polling gets repetitive as more endpoints are added. *Fix:* move read endpoints to RTK Query inside `src/services/`.
3. **Larger Station Lists and Maps:** Scaling from 8 sample stations to 110+ Dublin Bikes stations (plus a MapLibre map) makes linear array scans slower. *Fix:* normalize station state by `station_id` using `createEntityAdapter` and virtualize long tables.
4. **Accidental Cross-Feature Imports:** Developers can break module boundaries by importing directly between features. *Fix:* enforce import boundaries automatically in CI with ESLint `no-restricted-imports`.

## 6. Architecture Comparison and Design Justification

| Criterion | Feature-Based React + Redux Toolkit (Used) | Layer-Based React + Context API | Angular Standalone + Hierarchical DI |
| --- | --- | --- | --- |
| **Modularity** | High. Code is grouped by feature with `index.ts` entry points. | Low. One feature change touches `/components`, `/context`, `/hooks`, `/api`. | High. Standalone components with route-level providers. |
| **Cross-Feature Events** | Handled centrally via `listenerMiddleware` and store selectors. | Requires nested Context providers or callback drilling. | Handled via injectable services and RxJS / Signals. |
| **Render Performance** | Good. `useAppSelector` and `createSelector` limit re-renders. | Can degrade as Context updates re-render all consumers. | Good. Fine-grained Signals and `OnPush` change detection. |
| **Async & Debugging** | Clear `createAsyncThunk` lifecycle + Redux DevTools history. | Manual `useEffect` / `useReducer`, no built-in middleware. | Strong (RxJS, HTTP interceptors), steeper learning curve. |
| **Dependency Injection** | Module imports, props, and store middleware. | React Context providers. | Built-in hierarchical DI container (`@Injectable`, tokens). |
| **Bundle & Setup** | Small bundle (~94 kB gzip), fast Vite builds (~2.1 s). | Minimal initial setup, harder to maintain later. | Larger framework footprint, strong enterprise structure. |

### Why This Architecture Was Chosen

- **Compared to Layer-Based React + Context API:** Context works fine for static settings like theme or language, but it becomes messy when multiple features share async data, filters, and global error alerts. Redux Toolkit keeps state updates predictable, avoids re-rendering unrelated views, and keeps cross-feature alert logic in one small `listenerMiddleware.ts` file (82 lines).
- **Compared to Angular + Hierarchical DI:** Angular's built-in DI is great for large enterprise teams with strict conventions. For this project and thesis prototype, React + TypeScript + Redux Toolkit is lighter, builds in two seconds, integrates directly with MapLibre GL JS later, and still enforces clean module boundaries and Container/Presenter separation.

## 7. Conclusion

The Bike Availability Forecast application implements a modular React + Redux Toolkit architecture across four independent features (`stations`, `analytics`, `notifications`, and `auth`). Separating Containers from pure Views, isolating API access in `apiClient.ts`, tracking explicit async states with retry support, and routing cross-feature alerts through `listenerMiddleware` keeps the codebase easy to extend and ready to connect to the live thesis backend.
