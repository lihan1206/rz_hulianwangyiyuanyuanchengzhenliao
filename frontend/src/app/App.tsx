import { Navigate, Route, Routes } from 'react-router-dom';

import { LoginPage } from '../pages/LoginPage';
import { WorkspacePage } from '../pages/WorkspacePage';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { useAuth } from '../store/auth';

export default function App() {
  const { token } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/workspace" replace /> : <LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/workspace" element={<WorkspacePage />} />
      </Route>
      <Route path="*" element={<Navigate to={token ? '/workspace' : '/login'} replace />} />
    </Routes>
  );
}
