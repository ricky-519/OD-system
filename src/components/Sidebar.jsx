import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  ClipboardList,
  QrCode,
  CheckCircle,
  Bell,
  PlusSquare,
  Settings,
  ScanLine,
  ChevronLeft,
  ChevronRight,
  Users,
} from 'lucide-react';

const iconMap = {
  feed: <LayoutDashboard size={20} />,
  registrations: <ClipboardList size={20} />,
  qr: <QrCode size={20} />,
  approvals: <CheckCircle size={20} />,
  notifications: <Bell size={20} />,
  'post-event': <PlusSquare size={20} />,
  'create-event': <PlusSquare size={20} />,
  'manage-events': <Settings size={20} />,
  'qr-scanner': <ScanLine size={20} />,
  default: <Calendar size={20} />,
};

export default function Sidebar({ roleLabel, links, collapsed, onToggle }) {
  return (
    <aside className={`side-nav ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="side-nav-brand">
        <div className="side-nav-brand-logo" style={{ color: 'var(--brand)', display: 'flex' }}>
          <Users size={28} />
        </div>
        {!collapsed && <h2>SmartOD</h2>}
      </div>

      <nav className="side-nav-links" aria-label="Sidebar Navigation" style={{ flexGrow: 1 }}>
        {links.map((item) => (
          <NavLink
            key={item.key}
            to={item.to}
            className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}
            title={collapsed ? item.label : ''}
          >
            <span className="side-link-icon">
              {iconMap[item.key] || iconMap.default}
            </span>
            {!collapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <button type="button" className="side-nav-toggle" onClick={onToggle} aria-label="Toggle sidebar">
        {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
      </button>
    </aside>
  );
}

