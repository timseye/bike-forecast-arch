import { createListenerMiddleware, isRejected } from '@reduxjs/toolkit';
import { loginUser, updateUserProfile } from '@/features/auth/authSlice';
import { fetchStations } from '@/features/stations/stationsSlice';
import { pushAlert } from '@/features/notifications/notificationsSlice';

/**
 * Decoupled cross-feature event bus.
 * Features never import each other directly; app-level middleware listens to
 * domain actions and emits alerts into `features/notifications`.
 */
export const listenerMiddleware = createListenerMiddleware();

listenerMiddleware.startListening({
  actionCreator: fetchStations.fulfilled,
  effect: (action, listenerApi) => {
    const emptyRiskCount = action.payload.filter((s) => s.forecast.empty_alert).length;
    const staleCount = action.payload.filter((s) => s.forecast.quality_status === 'stale').length;
    const horizon = action.meta.arg.horizon;
    const model = action.meta.arg.modelVersion;

    if (emptyRiskCount > 0 || staleCount > 0) {
      listenerApi.dispatch(
        pushAlert({
          title: `Forecast synced (+${horizon}m · ${model})`,
          message: `${emptyRiskCount} station(s) flagged for empty-station risk; ${staleCount} stale input(s) excluded from forecast.`,
          kind: emptyRiskCount > 0 ? 'warning' : 'info',
          sourceFeature: 'stations',
        })
      );
    }
  },
});

listenerMiddleware.startListening({
  actionCreator: loginUser.fulfilled,
  effect: (action, listenerApi) => {
    listenerApi.dispatch(
      pushAlert({
        title: `Signed in as ${action.payload.name}`,
        message: `${action.payload.role} · empty-alert threshold τ = ${action.payload.emptyThresholdBikes} bikes.`,
        kind: 'info',
        sourceFeature: 'auth',
      })
    );
  },
});

listenerMiddleware.startListening({
  actionCreator: updateUserProfile.fulfilled,
  effect: (action, listenerApi) => {
    listenerApi.dispatch(
      pushAlert({
        title: 'Profile & threshold updated',
        message: `Empty-station alert threshold τ set to ${action.payload.emptyThresholdBikes} bikes.`,
        kind: 'info',
        sourceFeature: 'auth',
      })
    );
  },
});

listenerMiddleware.startListening({
  matcher: isRejected,
  effect: (action, listenerApi) => {
    const message =
      typeof action.payload === 'string'
        ? action.payload
        : action.error?.message || 'Unexpected async error';
    const prefix = action.type.split('/')[0];
    const sourceFeature =
      prefix === 'auth' || prefix === 'stations' || prefix === 'analytics' ? prefix : 'system';

    listenerApi.dispatch(
      pushAlert({
        title: 'API request failed',
        message,
        kind: 'error',
        sourceFeature,
      })
    );
  },
});
