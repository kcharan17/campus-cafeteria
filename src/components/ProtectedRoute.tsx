import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export const ProtectedRoute = ({ children, require }: { children: ReactNode; require?: "student" | "vendor" }) => {
  const { user, role, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  if (!user) return <Navigate to="/auth" state={{ from: loc }} replace />;
  if (require && role !== require) return <Navigate to={role === "vendor" ? "/vendor" : "/"} replace />;
  return <>{children}</>;
};
