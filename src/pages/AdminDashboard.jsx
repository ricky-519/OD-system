import { Outlet } from 'react-router-dom';
import DashboardShell from '../components/DashboardShell';

export default function AdminDashboard() {
  return (
    <DashboardShell title="Admin Dashboard" role="admin">
      <Outlet />
    </DashboardShell>
  );
}
