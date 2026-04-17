export const ROLES = {
  STUDENT: 'student',
  TEACHER: 'teacher',
  ADMIN: 'admin',
};

export const DASHBOARD_PATHS = {
  [ROLES.STUDENT]: '/student',
  [ROLES.TEACHER]: '/teacher',
  [ROLES.ADMIN]: '/admin',
};

export function getDashboardPathByRole(role) {
  return DASHBOARD_PATHS[role] || '/login';
}
