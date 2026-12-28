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
import MyReport from './pages/MyReport';
import Reports from './pages/Reports';
import Leads from './pages/Leads';
import BdmReport from './pages/BdmReport';
import BdmReports from './pages/BdmReports';
import { isFieldRole } from './utils/bdmFields';

function Private({ children, admin, report, bdm, staff }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="splash"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
   if (report && !user.reportEnabled) return <Navigate to="/" replace />;
  if (bdm && !isFieldRole(user.role)) return <Navigate to="/" replace />;
  if (staff && isFieldRole(user.role)) return <Navigate to="/bdm-report" replace />; // BDMs / ASMs only see their report
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<Private><Layout /></Private>}>
              <Route index element={<Private staff><Dashboard /></Private>} />
        <Route path="new" element={<Private staff><NewWalkIn /></Private>} />
        <Route path="walkins" element={<Private staff><WalkIns /></Private>} />
        <Route path="account" element={<Account />} />
        <Route path="comparison" element={<Private admin><Comparison /></Private>} />
        <Route path="outlets" element={<Private admin><Outlets /></Private>} />
        <Route path="sources" element={<Private admin><Sources /></Private>} />
              <Route path="users" element={<Private admin><Users /></Private>} />
        <Route path="my-report" element={<Private report><MyReport /></Private>} />
        <Route path="reports" element={<Private admin><Reports /></Private>} />
        <Route path="leads" element={<Private admin><Leads /></Private>} />
        <Route path="bdm-report" element={<Private bdm><BdmReport /></Private>} />
        <Route path="bdm-reports" element={<Private admin><BdmReports /></Private>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
