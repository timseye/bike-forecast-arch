import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  clearAllAlerts,
  markAllRead,
  updateApiConfig,
} from './notificationsSlice';
import { NotificationsView } from './NotificationsView';

export function NotificationsContainer() {
  const dispatch = useAppDispatch();
  const { items, apiConfig } = useAppSelector((s) => s.notifications);

  return (
    <NotificationsView
      items={items}
      apiConfig={apiConfig}
      onMarkAllRead={() => dispatch(markAllRead())}
      onClearAll={() => dispatch(clearAllAlerts())}
      onToggleError={() =>
        dispatch(updateApiConfig({ simulateError: !apiConfig.simulateError }))
      }
      onLatencyChange={(latencyMs) => dispatch(updateApiConfig({ latencyMs }))}
      onReplayClockChange={(replayAsOf) => dispatch(updateApiConfig({ replayAsOf }))}
    />
  );
}
