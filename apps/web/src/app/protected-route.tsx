import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './auth';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="flex h-full items-center justify-center text-muted-foreground">Cargando…</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
