export const ACTIONS = {
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
  SET_AUTH_INITIALIZED: 'SET_AUTH_INITIALIZED',
  SET_EVENTS: 'SET_EVENTS',
  SET_REGISTRATIONS: 'SET_REGISTRATIONS',
  SET_NOTIFICATIONS: 'SET_NOTIFICATIONS',
  SET_APPROVALS: 'SET_APPROVALS',
  ADD_EVENT: 'ADD_EVENT',
  UPDATE_EVENT: 'UPDATE_EVENT',
  TOGGLE_EVENT_STATUS: 'TOGGLE_EVENT_STATUS',
  DELETE_EVENT: 'DELETE_EVENT',
  REGISTER_EVENT: 'REGISTER_EVENT',
  UPDATE_REGISTRATION_STATUS: 'UPDATE_REGISTRATION_STATUS',
  UPDATE_APPROVAL_STATUS: 'UPDATE_APPROVAL_STATUS',
  PUSH_NOTIFICATION: 'PUSH_NOTIFICATION',
  MARK_NOTIFICATION_READ: 'MARK_NOTIFICATION_READ',
};

export const initialState = {
  auth: {
    isAuthenticated: false,
    isInitializing: true,
    user: null,
    role: null,
  },
  events: [
    {
      id: 'ev-1',
      title: 'Campus Hackathon',
      description: 'A 24-hour coding sprint for interdisciplinary student teams.',
      date: '2026-04-12',
      type: 'Internal',
      organizer: 'Innovation Cell',
      createdBy: 'Teacher Team',
      status: 'published',
    },
    {
      id: 'ev-2',
      title: 'AI Workshop',
      description: 'Hands-on workshop covering modern AI toolchains and deployment.',
      date: '2026-04-18',
      type: 'External',
      organizer: 'Training Cell',
      createdBy: 'Training Cell',
      status: 'draft',
    },
  ],
  registrations: [
    {
      id: 'reg-1',
      eventId: 'ev-1',
      studentName: 'Ravi',
      status: 'Pending',
      qrCode: null,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'reg-2',
      eventId: 'ev-2',
      studentName: 'Anita',
      status: 'Approved',
      qrCode: '4621',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'reg-3',
      eventId: 'ev-2',
      studentName: 'Mohit',
      status: 'Attended',
      qrCode: null,
      createdAt: new Date().toISOString(),
    },
  ],
  approvals: [
    {
      id: 'ap-1',
      studentName: 'Anita',
      reason: 'OD request for inter-college coding contest',
      eventTitle: 'Tech Summit 2026',
      status: 'pending',
    },
    {
      id: 'ap-2',
      studentName: 'Mohit',
      reason: 'Workshop participation approval',
      eventTitle: 'AI Workshop',
      status: 'pending',
    },
  ],
  notifications: [
    {
      id: 'nt-1',
      message: 'Welcome to the Smart OD & Event Management System.',
      read: false,
      createdAt: new Date().toISOString(),
    },
  ],
};

export function appReducer(state, action) {
  switch (action.type) {
    case ACTIONS.LOGIN:
      return {
        ...state,
        auth: {
          isAuthenticated: true,
          isInitializing: false,
          user: action.payload.user,
          role: action.payload.role,
        },
      };

    case ACTIONS.LOGOUT:
      return {
        ...state,
        auth: {
          isAuthenticated: false,
          isInitializing: false,
          user: null,
          role: null,
        },
      };

    case ACTIONS.SET_AUTH_INITIALIZED:
      return {
        ...state,
        auth: {
          ...state.auth,
          isInitializing: action.payload,
        },
      };

    case ACTIONS.SET_EVENTS:
      return {
        ...state,
        events: action.payload,
      };

    case ACTIONS.SET_REGISTRATIONS:
      return {
        ...state,
        registrations: action.payload,
      };

    case ACTIONS.SET_NOTIFICATIONS:
      return {
        ...state,
        notifications: action.payload,
      };

    case ACTIONS.SET_APPROVALS:
      return {
        ...state,
        approvals: action.payload,
      };

    case ACTIONS.ADD_EVENT:
      return {
        ...state,
        events: [action.payload, ...state.events],
      };

    case ACTIONS.UPDATE_EVENT:
      return {
        ...state,
        events: state.events.map((item) =>
          item.id === action.payload.id
            ? {
                ...item,
                ...action.payload,
              }
            : item,
        ),
      };

    case ACTIONS.TOGGLE_EVENT_STATUS:
      return {
        ...state,
        events: state.events.map((item) =>
          item.id === action.payload
            ? { ...item, status: item.status === 'published' ? 'draft' : 'published' }
            : item,
        ),
      };

    case ACTIONS.DELETE_EVENT:
      return {
        ...state,
        events: state.events.filter((item) => item.id !== action.payload),
        registrations: state.registrations.filter((item) => item.eventId !== action.payload),
      };

    case ACTIONS.REGISTER_EVENT:
      return {
        ...state,
        registrations: [action.payload, ...state.registrations],
      };

    case ACTIONS.UPDATE_REGISTRATION_STATUS:
      return {
        ...state,
        registrations: state.registrations.map((item) =>
          item.id === action.payload.id
            ? {
                ...item,
                status: action.payload.status,
                qrCode:
                  Object.prototype.hasOwnProperty.call(action.payload, 'qrCode')
                    ? action.payload.qrCode
                    : item.qrCode,
                qrData:
                  Object.prototype.hasOwnProperty.call(action.payload, 'qrData')
                    ? action.payload.qrData
                    : item.qrData,
              }
            : item,
        ),
      };

    case ACTIONS.UPDATE_APPROVAL_STATUS:
      return {
        ...state,
        approvals: state.approvals.map((item) =>
          item.id === action.payload.id ? { ...item, status: action.payload.status } : item,
        ),
      };

    case ACTIONS.PUSH_NOTIFICATION:
      return {
        ...state,
        notifications: [action.payload, ...state.notifications],
      };

    case ACTIONS.MARK_NOTIFICATION_READ:
      return {
        ...state,
        notifications: state.notifications.map((item) =>
          item.id === action.payload ? { ...item, read: true } : item,
        ),
      };

    default:
      return state;
  }
}
