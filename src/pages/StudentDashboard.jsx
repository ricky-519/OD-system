import { Outlet } from 'react-router-dom';
import DashboardShell from '../components/DashboardShell';

export default function StudentDashboard() {
  return (
    <DashboardShell title="Student Dashboard" role="student">
      <Outlet />
    </DashboardShell>
  );
}
