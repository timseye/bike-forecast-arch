import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { loginUser, logout, updateUserProfile } from './authSlice';
import { AuthView } from './AuthView';

export function AuthContainer() {
  const dispatch = useAppDispatch();
  const { user, status, error } = useAppSelector((s) => s.auth);

  return (
    <AuthView
      key={user?.id ?? 'logged-out'}
      user={user}
      status={status}
      error={error}
      onLogin={(email) => dispatch(loginUser(email))}
      onLogout={() => dispatch(logout())}
      onUpdateProfile={(profile) => dispatch(updateUserProfile(profile))}
    />
  );
}
