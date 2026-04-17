import { useMemo, useState } from 'react';
import Sidebar from './Sidebar';
import TopNavbar from './TopNavbar';

const linkMap = {
  student: [
    { key: 'feed', label: 'Event Feed', to: '/student/feed' },
    { key: 'notifications', label: 'Notifications', to: '/student/notifications' },
    { key: 'registrations', label: 'My Registrations', to: '/student/registrations' },
    { key: 'qr', label: 'QR Section', to: '/student/qr' },
  ],
  teacher: [
    { key: 'feed', label: 'Event Feed', to: '/teacher/feed' },
    { key: 'approvals', label: 'Approvals', to: '/teacher/approvals' },
    { key: 'notifications', label: 'Notifications', to: '/teacher/notifications' },
    { key: 'manage-events', label: 'Manage Events', to: '/teacher/manage-events' },
  ],
  admin: [
    { key: 'feed', label: 'Event Feed', to: '/admin/feed' },
    { key: 'notifications', label: 'Notifications', to: '/admin/notifications' },
    { key: 'manage-events', label: 'Manage Events', to: '/admin/manage-events' },
    { key: 'qr-scanner', label: 'QR Scanner', to: '/admin/qr-scanner' },
  ],
};

export default function DashboardShell({ title, role, children }) {
  const [collapsed, setCollapsed] = useState(false);

  const links = useMemo(() => linkMap[role] || [], [role]);

  return (
    <div className={`dashboard-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <Sidebar
        roleLabel={role === 'admin' ? 'Club Admin' : role}
        links={links}
        collapsed={collapsed}
        onToggle={() => setCollapsed((prev) => !prev)}
      />
      <div className="dashboard-content-wrap">
        <TopNavbar title={title} />
        <main className="dashboard-main">{children}</main>
      </div>
    </div>
  );
}
