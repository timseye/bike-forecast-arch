# System Architecture & Project Structure

## 1. High-Level System Architecture Diagram

![High-Level System Architecture](diagrams/system-architecture.svg)

```mermaid
flowchart TD
    subgraph AppShell["App Composition Root (src/app)"]
        APP["App.tsx (Minimal Shell & Top Navigation)"]
        STORE["Redux Toolkit Store"]
        BUS["listenerMiddleware (Cross-Feature Event Bus)"]
    end

    subgraph Features["Independent Feature Modules (src/features)"]
        STATIONS["features/stations\nStationsContainer -> StationsView\nstationsSlice + createSelector"]
        ANALYTICS["features/analytics\nAnalyticsContainer -> AnalyticsView\nanalyticsSlice"]
        NOTIF["features/notifications\nNotificationsContainer -> NotificationsView\nToastStack + notificationsSlice"]
        AUTH["features/auth\nAuthContainer -> AuthView\nauthSlice"]
    end

    subgraph SharedLayer["Shared Kernel (src/shared)"]
        HOOKS["Custom Hooks\n(useDebounce)"]
        UI["Pure UI Primitives\n(StateBanner)"]
        TYPES["Domain Contracts\n(domain.ts)"]
    end

    subgraph DataLayer["Data Access Layer (src/services)"]
        API["apiClient.ts\n(Dublin Bikes Mock REST API + Archive Replay + Fault Simulator)"]
    end

    APP --> STATIONS
    APP --> ANALYTICS
    APP --> NOTIF
    APP --> AUTH

    STATIONS <--> STORE
    ANALYTICS <--> STORE
    NOTIF <--> STORE
    AUTH <--> STORE

    STORE <--> BUS
    BUS -.->|"Dispatches pushAlert on\nforecast sync / auth / isRejected"| NOTIF

    STATIONS --> API
    ANALYTICS --> API
    AUTH --> API

    STATIONS --> SharedLayer
    ANALYTICS --> SharedLayer
    NOTIF --> SharedLayer
    AUTH --> SharedLayer
```

## 2. Unidirectional Async Data Flow

![Unidirectional Async Data Flow](diagrams/async-data-flow.svg)

```mermaid
sequenceDiagram
    participant U as User
    participant V as StationsView (Presenter)
    participant C as StationsContainer (Container)
    participant S as Redux Store (stationsSlice)
    participant A as apiClient (Service Layer)
    participant L as listenerMiddleware
    participant N as notificationsSlice

    U->>V: Selects "+30m" horizon
    V->>C: onHorizonChange(30)
    C->>S: dispatch(fetchStations)
    S-->>V: status = "loading" (StateBanner shown)
    S->>A: GET /api/stations?horizon=30&model=catboost-v1
    alt Success
        A-->>S: StationRecord[] (with quality_status & empty_alert)
        S-->>V: Immutable state update (status = "succeeded")
        S->>L: Observes fetchStations/fulfilled
        L->>N: dispatch(pushAlert) for empty risks & stale stations
        N-->>U: Toast appears + Alerts tab updated
    else Network Error (503)
        A-->>S: Rejects with HTTP 503
        S-->>V: status = "failed" + Retry button
        S->>L: Observes isRejected matcher
        L->>N: dispatch(pushAlert kind="error")
    end
```

## 3. Dependency Boundary Rules

| Layer | Allowed Imports | Forbidden Imports |
| --- | --- | --- |
| `src/shared/*` | External libraries only | `app`, `features`, `services` |
| `src/services/*` | `shared/types` | `app`, `features`, React components |
| `src/features/<A>/*` | `shared`, `services`, `app/hooks` | `features/<B>` (sibling features) |
| `src/app/*` | `features/<name>` (barrel `index.ts` only), `shared` | Internal private files of features |
