import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Comparison from './pages/Comparison';
import NewWalkIn from './pages/NewWalkIn';
import WalkIns from './pages/WalkIns';
import Outlets from './pages/Outlets';
import Sources from './pages/Sources';
import Users from './pages/Users';
import Account from './pages/Account';

function Private({ children, admin }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="splash"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<Private><Layout /></Private>}>
        <Route index element={<Dashboard />} />
        <Route path="new" element={<NewWalkIn />} />
        <Route path="walkins" element={<WalkIns />} />
        <Route path="account" element={<Account />} />
        <Route path="comparison" element={<Private admin><Comparison /></Private>} />
        <Route path="outlets" element={<Private admin><Outlets /></Private>} />
        <Route path="sources" element={<Private admin><Sources /></Private>} />
        <Route path="users" element={<Private admin><Users /></Private>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
