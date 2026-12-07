// Backend authentication with legacy local data adapter during phased migration
// All data is stored in localStorage with in-memory state

const STORAGE_PREFIX = 'smartod_';
const EVENTS_KEY = `${STORAGE_PREFIX}events`;
const REGISTRATIONS_KEY = `${STORAGE_PREFIX}registrations`;
const NOTIFICATIONS_KEY = `${STORAGE_PREFIX}notifications`;
const USER_PROFILES_KEY = `${STORAGE_PREFIX}userProfiles`;
const AUTH_USER_KEY = `${STORAGE_PREFIX}authUser`;
const AUTH_USERS_KEY = `${STORAGE_PREFIX}authUsers`;

// In-memory listeners for real-time updates
const listeners = {
  events: [],
  registrations: [],
  notifications: [],
  authState: [],
};

// Mock user data for testing
const MOCK_USERS = {
  'student@college.com': {
    uid: 'student_001',
    email: 'student@college.com',
    password: 'password123',
    displayName: 'John Student',
    role: 'student',
    department: 'COMPUTER SCIENCE',
    year: '3',
    section: 'A',
    registerNumber: 'CS2021001',
  },
  'teacher@college.com': {
    uid: 'teacher_001',
    email: 'teacher@college.com',
    password: 'password123',
    displayName: 'Dr. Jane Teacher',
    role: 'teacher',
    handledClasses: ['COMPUTER SCIENCE|3|A'],
  },
  'admin@college.com': {
    uid: 'admin_001',
    email: 'admin@college.com',
    password: 'password123',
    displayName: 'Admin User',
    role: 'admin',
  },
};

// Initialize localStorage with mock data if empty
function initializeStorage() {
  if (!localStorage.getItem(EVENTS_KEY)) {
    localStorage.setItem(EVENTS_KEY, JSON.stringify([]));
  }
  if (!localStorage.getItem(REGISTRATIONS_KEY)) {
    localStorage.setItem(REGISTRATIONS_KEY, JSON.stringify([]));
  }
  if (!localStorage.getItem(NOTIFICATIONS_KEY)) {
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify([]));
  }
  if (!localStorage.getItem(USER_PROFILES_KEY)) {
    const profiles = {};
    Object.values(MOCK_USERS).forEach(user => {
      profiles[user.uid] = {
        id: user.uid,
        email: user.email,
        name: user.displayName,
        role: user.role,
        department: user.department || '',
        year: user.year || '',
        section: user.section || '',
        registerNumber: user.registerNumber || '',
        classKey: user.department && user.year && user.section 
          ? `${user.department}|${user.year}|${user.section}` 
          : '',
        handledClasses: user.handledClasses || [],
        createdAt: new Date().toISOString(),
      };
    });
    localStorage.setItem(USER_PROFILES_KEY, JSON.stringify(profiles));
  }

  if (!localStorage.getItem(AUTH_USERS_KEY)) {
    const authUsers = {};
    Object.values(MOCK_USERS).forEach((user) => {
      authUsers[user.email.toLowerCase()] = {
        uid: user.uid,
        email: user.email.toLowerCase(),
        password: user.password,
        displayName: user.displayName,
      };
    });
    localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(authUsers));
  }
}

initializeStorage();

// Utility functions
export function toIsoDate(value) {
  if (!value) {
    return null;
  }
  if (typeof value === 'string') {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return null;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://od-system-6uwb.onrender.com').replace(/\\/$/, '');
const TOKEN_KEY = 'smartod_access_token';

async function authRequest(path, payload, token) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: payload ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
  } catch {
    const error = new Error('Unable to reach the SmartOD server. Check your internet connection and try again.');
    error.code = 'network-error';
    throw error;
  }

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) {
    const error = new Error(result?.error?.message || 'The request could not be completed.');
    error.code = result?.error?.code || 'api-error';
    error.status = response.status;
    throw error;
  }
  return result.data;
}

function mapBackendUser(user) {
  if (!user) return null;
  return {
    uid: user.id,
    id: user.id,
    email: user.email,
    displayName: user.full_name || user.name || '',
    role: user.role,
    profile_json: user.profile_json || {},
  };
}

export async function login({ email, password }) {
  const data = await authRequest('/v1/auth/login', { email, password });
  localStorage.setItem(TOKEN_KEY, data.token);
  const user = mapBackendUser(data.user);
  auth.currentUser = user;
  listeners.authState.forEach((callback) => callback(user));
  return { user };
}

export async function signup({ email, password, name, role, profile = {} }) {
  const data = await authRequest('/v1/auth/signup', {
    email,
    password,
    role,
    full_name: name,
    profile,
  });
  // Signup is followed by login so the backend issues a JWT.
  return login({ email, password });
}

export async function getCurrentUser() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  const data = await authRequest('/v1/auth/me', null, token);
  return mapBackendUser(data);
}

export async function getEvents() {
  const events = getStorageData(EVENTS_KEY);
  return [...events].sort((a, b) => {
    const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bt - at;
  });
}

export async function createEvent(eventPayload) {
  const newEvent = {
    id: generateId(),
    ...eventPayload,
    createdAt: eventPayload?.createdAt || getCurrentTimestamp(),
    updatedAt: eventPayload?.updatedAt || getCurrentTimestamp(),
  };

  const events = getStorageData(EVENTS_KEY);
  events.push(newEvent);
  setStorageData(EVENTS_KEY, events);
  return newEvent;
}

export async function registerEvent({ registrationId, registration }) {
  const registrations = getStorageData(REGISTRATIONS_KEY);
  const payload = {
    id: registrationId,
    ...registration,
    createdAt: registration?.createdAt || getCurrentTimestamp(),
    updatedAt: registration?.updatedAt || getCurrentTimestamp(),
  };

  const existingIndex = registrations.findIndex((item) => item.id === registrationId);
  if (existingIndex > -1) {
    registrations[existingIndex] = payload;
  } else {
    registrations.push(payload);
  }

  setStorageData(REGISTRATIONS_KEY, registrations);
  return payload;
}

export async function approveRegistration({ registrationId, updates }) {
  const registrations = getStorageData(REGISTRATIONS_KEY);
  const index = registrations.findIndex((item) => item.id === registrationId);

  if (index === -1) {
    const err = new Error('Registration not found.');
    err.code = 'not-found';
    throw err;
  }

  registrations[index] = {
    ...registrations[index],
    ...updates,
    updatedAt: getCurrentTimestamp(),
  };

  setStorageData(REGISTRATIONS_KEY, registrations);
  return registrations[index];
}

export async function getNotifications({ recipientId }) {
  const notifications = getStorageData(NOTIFICATIONS_KEY);
  const filtered = recipientId
    ? notifications.filter((item) => item.recipientId === recipientId)
    : notifications;

  return [...filtered].sort((a, b) => {
    const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bt - at;
  });
}

function generateId() {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function getCurrentTimestamp() {
  return new Date().toISOString();
}

// Storage helpers
function getStorageData(key) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function setStorageData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
  notifyListeners(key);
}

function notifyListeners(key) {
  const events = key === EVENTS_KEY;
  const registrations = key === REGISTRATIONS_KEY;
  const notifications = key === NOTIFICATIONS_KEY;

  if (events) {
    listeners.events.forEach(cb => cb(getStorageData(EVENTS_KEY)));
  }
  if (registrations) {
    listeners.registrations.forEach(cb => cb(getStorageData(REGISTRATIONS_KEY)));
  }
  if (notifications) {
    listeners.notifications.forEach(cb => cb(getStorageData(NOTIFICATIONS_KEY)));
  }
}

// Auth API
export const auth = {
  currentUser: null,
};

export async function createUserWithEmailAndPassword(email, password) {
  const normalizedEmail = email.trim().toLowerCase();

  const authUsers = getAuthUsers();
  if (authUsers[normalizedEmail]) {
    const error = new Error('Error (auth/email-already-in-use).');
    error.code = 'auth/email-already-in-use';
    throw error;
  }

  // If a profile exists from an earlier partial signup, recover it.
  const profiles = getStorageData(USER_PROFILES_KEY);
  const existingProfile = Object.values(profiles).find((p) => p.email === normalizedEmail);

  // Create new user
  const uid = existingProfile?.id || generateId();
  const persistedAuthUser = {
    uid,
    email: normalizedEmail,
    password,
    displayName: existingProfile?.name || '',
  };
  authUsers[normalizedEmail] = persistedAuthUser;
  setAuthUsers(authUsers);

  const user = {
    uid,
    email: normalizedEmail,
    displayName: '',
    getIdToken: () => Promise.resolve('mock_token'),
  };

  auth.currentUser = user;
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  listeners.authState.forEach((cb) => cb(user));

  return { user };
}

export async function signInWithEmailAndPassword(email, password) {
  const normalizedEmail = email.trim().toLowerCase();

  const authUsers = getAuthUsers();
  const persistedUser = authUsers[normalizedEmail];

  if (!persistedUser || persistedUser.password !== password) {
    const error = new Error('Error (auth/user-not-found).');
    error.code = 'auth/invalid-credential';
    throw error;
  }

  const user = {
    uid: persistedUser.uid,
    email: normalizedEmail,
    displayName: persistedUser.displayName,
    getIdToken: () => Promise.resolve('mock_token'),
  };

  auth.currentUser = user;
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  listeners.authState.forEach((cb) => cb(user));

  return { user };
}

export async function signOut() {
  auth.currentUser = null;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  listeners.authState.forEach((callback) => callback(null));
}

export function onAuthStateChanged(authInstance, callback) {
  let active = true;
  listeners.authState.push(callback);

  void getCurrentUser()
    .then((user) => {
      if (!active) return;
      auth.currentUser = user;
      callback(user);
    })
    .catch(() => {
      if (!active) return;
      localStorage.removeItem(TOKEN_KEY);
      auth.currentUser = null;
      callback(null);
    });

  return () => {
    active = false;
    const index = listeners.authState.indexOf(callback);
    if (index >= 0) listeners.authState.splice(index, 1);
  };
}

// Collection/query API
export function collection(db, collectionName) {
  return { _type: 'collection', name: collectionName };
}

export function doc(db, collectionName, docId) {
  return { _type: 'doc', collection: collectionName, id: docId };
}

export function query(collectionRef, ...constraints) {
  return { _type: 'query', collection: collectionRef, constraints };
}

export function where(field, operator, value) {
  return { _type: 'where', field, operator, value };
}

export function orderBy(field, direction = 'asc') {
  return { _type: 'orderBy', field, direction };
}

export function limit(count) {
  return { _type: 'limit', count };
}

// Data operations
export async function getDocs(queryObj) {
  const collectionName = queryObj.collection?.name || queryObj.collection;
  let data = [];

  if (collectionName === 'events') {
    data = getStorageData(EVENTS_KEY);
  } else if (collectionName === 'registrations') {
    data = getStorageData(REGISTRATIONS_KEY);
  } else if (collectionName === 'notifications') {
    data = getStorageData(NOTIFICATIONS_KEY);
  } else if (collectionName === 'userProfiles') {
    const profiles = getStorageData(USER_PROFILES_KEY);
    data = Object.values(profiles);
  }

  // Apply constraints
  if (queryObj.constraints) {
    queryObj.constraints.forEach(constraint => {
      if (constraint._type === 'where') {
        data = applyWhereConstraint(data, constraint);
      } else if (constraint._type === 'orderBy') {
        data = applyOrderBy(data, constraint);
      } else if (constraint._type === 'limit') {
        data = data.slice(0, constraint.count);
      }
    });
  }

  return {
    empty: data.length === 0,
    docs: data.map(item => ({ id: item.id, data: () => item, exists: () => true })),
  };
}

export async function getDoc(docRef) {
  const collectionName = docRef.collection;
  const docId = docRef.id;

  let data;
  if (collectionName === 'events') {
    data = getStorageData(EVENTS_KEY).find(d => d.id === docId);
  } else if (collectionName === 'registrations') {
    data = getStorageData(REGISTRATIONS_KEY).find(d => d.id === docId);
  } else if (collectionName === 'notifications') {
    data = getStorageData(NOTIFICATIONS_KEY).find(d => d.id === docId);
  } else if (collectionName === 'userProfiles') {
    const profiles = getStorageData(USER_PROFILES_KEY);
    data = profiles[docId];
  }

  return {
    exists: () => !!data,
    id: docId,
    data: () => data || {},
  };
}

export async function addDoc(collectionRef, data) {
  const collectionName = collectionRef.name;
  const newDoc = { id: generateId(), ...data, createdAt: data.createdAt || getCurrentTimestamp() };

  if (collectionName === 'events') {
    const events = getStorageData(EVENTS_KEY);
    events.push(newDoc);
    setStorageData(EVENTS_KEY, events);
  } else if (collectionName === 'registrations') {
    const registrations = getStorageData(REGISTRATIONS_KEY);
    registrations.push(newDoc);
    setStorageData(REGISTRATIONS_KEY, registrations);
  } else if (collectionName === 'notifications') {
    const notifications = getStorageData(NOTIFICATIONS_KEY);
    notifications.push(newDoc);
    setStorageData(NOTIFICATIONS_KEY, notifications);
  }

  return { id: newDoc.id };
}

export async function setDoc(docRef, data) {
  const collectionName = docRef.collection;
  const docId = docRef.id;
  const newDoc = { id: docId, ...data, createdAt: data.createdAt || getCurrentTimestamp() };

  if (collectionName === 'registrations') {
    const registrations = getStorageData(REGISTRATIONS_KEY);
    const idx = registrations.findIndex(d => d.id === docId);
    if (idx > -1) {
      registrations[idx] = newDoc;
    } else {
      registrations.push(newDoc);
    }
    setStorageData(REGISTRATIONS_KEY, registrations);
  } else if (collectionName === 'userProfiles') {
    const profiles = getStorageData(USER_PROFILES_KEY);
    profiles[docId] = newDoc;
    setStorageData(USER_PROFILES_KEY, profiles);
  }
}

export async function updateDoc(docRef, updates) {
  const collectionName = docRef.collection;
  const docId = docRef.id;

  if (collectionName === 'events') {
    const events = getStorageData(EVENTS_KEY);
    const idx = events.findIndex(d => d.id === docId);
    if (idx > -1) {
      events[idx] = { ...events[idx], ...updates, updatedAt: getCurrentTimestamp() };
      setStorageData(EVENTS_KEY, events);
    }
  } else if (collectionName === 'registrations') {
    const registrations = getStorageData(REGISTRATIONS_KEY);
    const idx = registrations.findIndex(d => d.id === docId);
    if (idx > -1) {
      registrations[idx] = { ...registrations[idx], ...updates, updatedAt: getCurrentTimestamp() };
      setStorageData(REGISTRATIONS_KEY, registrations);
    }
  } else if (collectionName === 'notifications') {
    const notifications = getStorageData(NOTIFICATIONS_KEY);
    const idx = notifications.findIndex(d => d.id === docId);
    if (idx > -1) {
      notifications[idx] = { ...notifications[idx], ...updates };
      setStorageData(NOTIFICATIONS_KEY, notifications);
    }
  }
}

export async function deleteDoc(docRef) {
  const collectionName = docRef.collection;
  const docId = docRef.id;

  if (collectionName === 'events') {
    const events = getStorageData(EVENTS_KEY);
    setStorageData(EVENTS_KEY, events.filter(d => d.id !== docId));
  } else if (collectionName === 'registrations') {
    const registrations = getStorageData(REGISTRATIONS_KEY);
    setStorageData(REGISTRATIONS_KEY, registrations.filter(d => d.id !== docId));
  } else if (collectionName === 'notifications') {
    const notifications = getStorageData(NOTIFICATIONS_KEY);
    setStorageData(NOTIFICATIONS_KEY, notifications.filter(d => d.id !== docId));
  }
}

// Real-time listeners
export function onSnapshot(queryObj, onNext, onError) {
  const collectionName = queryObj?.collection?.name;
  const listenerBucket = listeners[collectionName];

  if (!listenerBucket) {
    return () => {};
  }

  const refresh = async () => {
    try {
      const snapshot = await getDocs(queryObj);
      onNext(snapshot);
    } catch (err) {
      if (typeof onError === 'function') {
        onError(err);
      }
    }
  };

  listenerBucket.push(refresh);
  void refresh();

  return () => {
    const idx = listenerBucket.indexOf(refresh);
    if (idx > -1) {
      listenerBucket.splice(idx, 1);
    }
  };
}

// Transactions and batches
export async function runTransaction(db, updateFunction) {
  const operations = [];
  const tx = {
    get: async (ref) => getDoc(ref),
    set: (ref, data) => {
      operations.push(() => setDoc(ref, data));
    },
    update: (ref, data) => {
      operations.push(() => updateDoc(ref, data));
    },
    delete: (ref) => {
      operations.push(() => deleteDoc(ref));
    },
  };

  const result = await updateFunction(tx);
  for (const op of operations) {
    await op();
  }
  return result;
}

export function writeBatch(db) {
  const batch = {
    operations: [],
    set: (ref, data) => {
      batch.operations.push({ type: 'set', ref, data });
      return batch;
    },
    update: (ref, data) => {
      batch.operations.push({ type: 'update', ref, data });
      return batch;
    },
    delete: (ref) => {
      batch.operations.push({ type: 'delete', ref });
      return batch;
    },
    commit: async () => {
      for (const op of batch.operations) {
        if (op.type === 'set') {
          await setDoc(op.ref, op.data);
        } else if (op.type === 'update') {
          await updateDoc(op.ref, op.data);
        } else if (op.type === 'delete') {
          await deleteDoc(op.ref);
        }
      }
    },
  };
  return batch;
}

// Server timestamp
export function serverTimestamp() {
  return getCurrentTimestamp();
}

// Helper functions
function applyWhereConstraint(data, constraint) {
  const { field, operator, value } = constraint;
  return data.filter(item => {
    const fieldValue = item[field];
    if (operator === '==') {
      return fieldValue === value;
    } else if (operator === 'in') {
      return Array.isArray(value) && value.includes(fieldValue);
    } else if (operator === 'array-contains') {
      return Array.isArray(fieldValue) && fieldValue.includes(value);
    }
    return true;
  });
}

function applyOrderBy(data, constraint) {
  const { field, direction } = constraint;
  return [...data].sort((a, b) => {
    const aVal = a[field] ? new Date(a[field]).getTime() : 0;
    const bVal = b[field] ? new Date(b[field]).getTime() : 0;
    return direction === 'desc' ? bVal - aVal : aVal - bVal;
  });
}

function getAuthUsers() {
  try {
    const raw = localStorage.getItem(AUTH_USERS_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function setAuthUsers(users) {
  localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users || {}));
}

// Mock transaction support
export const Timestamp = {
  now: () => ({ toDate: () => new Date() }),
};

// Database placeholder
export const db = {};
