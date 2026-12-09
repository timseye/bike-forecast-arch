import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import type { AsyncStatus } from '@/shared/types/domain';

interface StateBannerProps {
  status: AsyncStatus;
  error: string | null;
  loadingLabel?: string;
  onRetry?: () => void;
}

export function StateBanner({
  status,
  error,
  loadingLabel = 'Fetching forecast data...',
  onRetry,
}: StateBannerProps) {
  if (status === 'loading') {
    return (
      <div className="state-banner state-banner--loading" role="status">
        <Loader2 size={15} className="spin" />
        <span>{loadingLabel}</span>
      </div>
    );
  }

  if (status === 'failed' && error) {
    return (
      <div className="state-banner state-banner--error" role="alert">
        <div className="state-banner__left">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
        {onRetry && (
          <button type="button" className="btn btn--sm" onClick={onRetry}>
            <RefreshCw size={13} />
            Retry
          </button>
        )}
      </div>
    );
  }

  return null;
}
