import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { AuthContainer } from '@/features/auth';
import { StationsContainer } from '@/features/stations';
import { AnalyticsContainer } from '@/features/analytics';
import {
  NotificationsContainer,
  ToastStack,
  updateApiConfig,
} from '@/features/notifications';

type ActiveTab = 'stations' | 'analytics' | 'notifications' | 'account';

export function App() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const stationCount = useAppSelector((s) => s.stations.items.length);
  const unreadCount = useAppSelector(
    (s) => s.notifications.items.filter((n) => !n.read).length
  );
  const { simulateError, replayAsOf } = useAppSelector((s) => s.notifications.apiConfig);

  const [activeTab, setActiveTab] = useState<ActiveTab>('stations');

  if (!user) {
    return (
      <>
        <AuthContainer />
        <ToastStack />
      </>
    );
  }

  const shortClock = replayAsOf.replace('T', ' ').slice(0, 16) + ' UTC';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="topbar__left">
            <span className="brand__title">Bike Forecast</span>
            <nav className="nav-tabs" aria-label="Primary navigation">
              <button
                type="button"
                className={`nav-tab ${activeTab === 'stations' ? 'nav-tab--active' : ''}`}
                onClick={() => setActiveTab('stations')}
              >
                Stations {stationCount > 0 && <span className="tab-count">{stationCount}</span>}
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'analytics' ? 'nav-tab--active' : ''}`}
                onClick={() => setActiveTab('analytics')}
              >
                Analytics
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'notifications' ? 'nav-tab--active' : ''}`}
                onClick={() => setActiveTab('notifications')}
              >
                Alerts {unreadCount > 0 && <span className="tab-count">{unreadCount}</span>}
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'account' ? 'nav-tab--active' : ''}`}
                onClick={() => setActiveTab('account')}
              >
                Account
              </button>
            </nav>
          </div>

          <div className="topbar__right">
            <span className="meta-pill" title="Archive Replay virtual timestamp (as_of)">
              Replay: {shortClock}
            </span>
            <button
              type="button"
              className={`sim-toggle ${simulateError ? 'sim-toggle--active' : ''}`}
              onClick={() => dispatch(updateApiConfig({ simulateError: !simulateError }))}
            >
              {simulateError ? 'API Fault: ON' : 'API Fault: OFF'}
            </button>
          </div>
        </div>
      </header>

      <main className="content">
        {activeTab === 'stations' && <StationsContainer />}
        {activeTab === 'analytics' && <AnalyticsContainer />}
        {activeTab === 'notifications' && <NotificationsContainer />}
        {activeTab === 'account' && <AuthContainer />}
      </main>

      <ToastStack />
    </div>
  );
}
