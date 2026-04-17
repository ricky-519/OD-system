import { Outlet } from 'react-router-dom';
import DashboardShell from '../components/DashboardShell';

export default function TeacherDashboard() {
  return (
    <DashboardShell title="Teacher Dashboard" role="teacher">
      <Outlet />
    </DashboardShell>
  );
}
