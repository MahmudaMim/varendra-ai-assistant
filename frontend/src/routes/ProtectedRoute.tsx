import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "@/contexts/AuthContext";

function FullScreenLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-mist-100">
      <Loader2 className="h-8 w-8 animate-spin text-forest-700" />
      <p className="text-sm text-charcoal-700/70">{label}</p>
    </div>
  );
}

/** Blocks admin routes until the session is verified with the backend. */
export function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) return <FullScreenLoader label="Checking session…" />;
  if (!user) return <Navigate to="/admin/login" replace />;
  return <Outlet />;
}

/** Renders children only while authenticated (used for inline guards). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <FullScreenLoader label="Checking session…" />;
  if (!user) return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}
