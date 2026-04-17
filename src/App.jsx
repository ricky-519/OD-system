import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import StudentDashboard from './pages/StudentDashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import AdminDashboard from './pages/AdminDashboard';
import { useAppContext } from './context/AppContext';
import { getDashboardPathByRole, ROLES } from './utils/roles';
import EventFeed from './pages/student/EventFeed';
import MyRegistrations from './pages/student/MyRegistrations';
import StudentQR from './pages/student/StudentQR';
import Approvals from './pages/teacher/Approvals';
import TeacherNotifications from './pages/teacher/TeacherNotifications';
import ManageEvents from './pages/admin/ManageEvents';
import QRScanner from './pages/admin/QRScanner';

function HomeRedirect() {
  const { state } = useAppContext();

  if (state.auth.isInitializing) {
    return <div style={{ padding: '1.25rem' }}>Loading...</div>;
  }

  if (!state.auth.isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const rolePath = getDashboardPathByRole(state.auth.role);
  
  // Redirect to the main page of the dashboard
  let redirectPath = rolePath;
  if (state.auth.role === ROLES.STUDENT) {
    redirectPath = `${rolePath}/feed`;
  } else if (state.auth.role === ROLES.TEACHER) {
    redirectPath = `${rolePath}/approvals`;
  } else if (state.auth.role === ROLES.ADMIN) {
    redirectPath = `${rolePath}/manage-events`;
  }

  return <Navigate to={redirectPath} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
            <StudentDashboard />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="feed" replace />} />
        <Route path="feed" element={<EventFeed />} />
        <Route path="notifications" element={<TeacherNotifications />} />
        <Route path="registrations" element={<MyRegistrations />} />
        <Route path="qr" element={<StudentQR />} />
      </Route>

      <Route
        path="/teacher"
        element={
          <ProtectedRoute allowedRoles={[ROLES.TEACHER]}>
            <TeacherDashboard />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="approvals" replace />} />
        <Route path="feed" element={<EventFeed />} />
        <Route path="approvals" element={<Approvals />} />
        <Route path="notifications" element={<TeacherNotifications />} />
        <Route path="manage-events" element={<ManageEvents />} />
        <Route path="post-event" element={<Navigate to="/teacher/manage-events" replace />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="manage-events" replace />} />
        <Route path="feed" element={<EventFeed />} />
        <Route path="notifications" element={<TeacherNotifications />} />
        <Route path="create-event" element={<Navigate to="/admin/manage-events" replace />} />
        <Route path="manage-events" element={<ManageEvents />} />
        <Route path="qr-scanner" element={<QRScanner />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
