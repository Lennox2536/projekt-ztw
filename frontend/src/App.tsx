import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import LoginPage     from "./pages/LoginPage";
import DashboardPage  from "./pages/DashboardPage";
import MeetingPage    from "./pages/MeetingPage";
import CalendarPage   from "./pages/CalendarPage";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen text-slate-400">Loading…</div>;
  if (!user)   return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login"       element={<LoginPage />} />
        <Route path="/dashboard"   element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/meeting/:id" element={<ProtectedRoute><MeetingPage /></ProtectedRoute>} />
        <Route path="/calendar"    element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
        <Route path="*"            element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  );
}
