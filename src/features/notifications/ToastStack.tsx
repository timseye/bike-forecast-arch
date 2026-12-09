import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { dismissToast } from './notificationsSlice';

export function ToastStack() {
  const dispatch = useAppDispatch();
  const { items, activeToastIds } = useAppSelector((s) => s.notifications);

  const activeToasts = activeToastIds
    .map((id) => items.find((n) => n.id === id))
    .filter((n): n is NonNullable<typeof n> => Boolean(n));

  useEffect(() => {
    if (activeToasts.length === 0) return;
    const latestId = activeToasts[0].id;
    const timer = setTimeout(() => {
      dispatch(dismissToast(latestId));
    }, 3500);
    return () => clearTimeout(timer);
  }, [activeToasts, dispatch]);

  if (activeToasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {activeToasts.map((toast) => (
        <div key={toast.id} className={`toast ${toast.kind === 'error' ? 'toast--error' : ''}`}>
          <div className="toast__title">
            <span>{toast.title}</span>
            <button
              type="button"
              onClick={() => dispatch(dismissToast(toast.id))}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted)',
                padding: 0,
              }}
              aria-label="Dismiss"
            >
              <X size={13} />
            </button>
          </div>
          <div className="toast__msg">{toast.message}</div>
        </div>
      ))}
    </div>
  );
}
