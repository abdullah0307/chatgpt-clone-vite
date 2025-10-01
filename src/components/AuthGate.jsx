// NEW FILE: src/components/AuthGate.jsx
import { useAuth } from '../hooks/useAuth';
import AuthScreen from './AuthScreen';

export default function AuthGate({ children }) {
  const { authReady, user } = useAuth();

  if (!authReady) {
    // session still restoring: DO NOT render app; DO NOT fetch
    return (
      <div className="min-h-screen grid place-items-center text-gray-600">
        <div className="animate-pulse">Finalizing sign-in…</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return children;
}
