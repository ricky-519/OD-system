import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import {
  login as apiLogin,
  signup as apiSignup,
  getEvents,
  createEvent,
  registerEvent,
  approveRegistration,
  getNotifications,
  onAuthStateChanged,
  signOut,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  auth,
  db,
  toIsoDate,
} from '../services/api';
import { ACTIONS, appReducer, initialState } from './appReducer';
import { ROLES } from '../utils/roles';

const AppContext = createContext(null);

function isExternalEventType(type) {
  return `${type || ''}`.trim().toLowerCase() === 'external';
}

function isValidRole(role) {
  return [ROLES.STUDENT, ROLES.TEACHER, ROLES.ADMIN].includes(role);
}

function nowIso() {
  return new Date().toISOString();
}

function todayLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function assertDateIsTodayOrFuture(dateValue) {
  const cleanDate = `${dateValue || ''}`.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    const err = new Error('Please provide a valid event date.');
    err.code = 'invalid-argument';
    throw err;
  }

  if (cleanDate < todayLocalDateString()) {
    const err = new Error('Event date cannot be before today.');
    err.code = 'invalid-argument';
    throw err;
  }
}

function normalizeEmail(email) {
  return `${email || ''}`.trim().toLowerCase();
}

function defaultNameFromEmail(email) {
  const clean = `${email || ''}`.trim();
  if (!clean) {
    return 'User';
  }
  return clean.split('@')[0] || 'User';
}

function normalizeProfileField(value, maxLength = 64) {
  const normalized = `${value || ''}`.trim().toUpperCase();
  if (!normalized) {
    return '';
  }
  return normalized.slice(0, maxLength);
}

function buildClassKey({ department, year, section }) {
  const cleanDepartment = normalizeProfileField(department, 32);
  const cleanYear = normalizeProfileField(year, 16);
  const cleanSection = normalizeProfileField(section, 16);
  if (!cleanDepartment || !cleanYear || !cleanSection) {
    return '';
  }
  return `${cleanDepartment}|${cleanYear}|${cleanSection}`;
}

function normalizeHandledClasses(entries = []) {
  const unique = new Set();
  (entries || []).forEach((entry) => {
    let classKey = '';
    if (typeof entry === 'string') {
      classKey = `${entry || ''}`.trim().toUpperCase();
    } else {
      classKey = buildClassKey(entry || {});
    }
    if (classKey) {
      unique.add(classKey);
    }
  });
  return Array.from(unique);
}

function normalizeProfileMetadata(role, metadata = {}) {
  if (role === ROLES.STUDENT) {
    const department = normalizeProfileField(metadata.department, 32);
    const year = normalizeProfileField(metadata.year, 16);
    const section = normalizeProfileField(metadata.section, 16);
    const registerNumber = normalizeProfileField(metadata.registerNumber, 32);
    const classKey = buildClassKey({ department, year, section });
    return { department, year, section, registerNumber, classKey, handledClasses: [] };
  }

  if (role === ROLES.TEACHER) {
    const handledClasses = normalizeHandledClasses(metadata.handledClasses || []);
    const fallbackClassKey =
      `${metadata.classKey || ''}`.trim().toUpperCase() ||
      buildClassKey({
        department: metadata.department,
        year: metadata.year,
        section: metadata.section,
      });
    const classInchargeClass = handledClasses[0] || fallbackClassKey || '';
    return {
      department: '',
      year: '',
      section: '',
      registerNumber: '',
      classKey: '',
      handledClasses: classInchargeClass ? [classInchargeClass] : [],
    };
  }

  return {
    department: '',
    year: '',
    section: '',
    registerNumber: '',
    classKey: '',
    handledClasses: [],
  };
}

function hasCompleteProfileForRole(user) {
  if (!user) {
    return false;
  }

  if (user.role === ROLES.STUDENT) {
    return Boolean(user.department && user.year && user.section && user.registerNumber && user.classKey);
  }

  if (user.role === ROLES.TEACHER) {
    return Array.isArray(user.handledClasses) && user.handledClasses.length > 0;
  }

  return true;
}

function authErrorMessage(error) {
  const code = `${error?.code || ''}`;

  switch (code) {
    case 'auth/email-already-in-use':
      return 'Account already exists. Please login.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Invalid email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}

function assertEventWritePermission(role) {
  if (role === ROLES.TEACHER || role === ROLES.ADMIN) {
    return;
  }
  const err = new Error('Insufficient permissions to manage events.');
  err.code = 'permission-denied';
  throw err;
}

function canUserManageEvent(event, user) {
  if (!event || !user?.id) {
    return false;
  }

  const eventOwnerId = `${event.createdById || event.createdBy || ''}`.trim();
  if (eventOwnerId) {
    return eventOwnerId === user.id;
  }

  const organizer = `${event.organizer || ''}`.trim().toLowerCase();
  const userName = `${user.name || ''}`.trim().toLowerCase();
  return Boolean(organizer && userName && organizer === userName);
}

function assertEventOwnerPermission(event, user) {
  if (canUserManageEvent(event, user)) {
    return;
  }

  const err = new Error('You can only edit or delete events created by your account.');
  err.code = 'permission-denied';
  throw err;
}

function assertApprovalWritePermission(role) {
  if (role === ROLES.TEACHER || role === ROLES.ADMIN) {
    return;
  }
  const err = new Error('Insufficient permissions to manage approvals.');
  err.code = 'permission-denied';
  throw err;
}

function mapEventDoc(docSnapshot) {
  const data = docSnapshot.data() || {};
  const createdById = data.createdBy || null;
  const createdByName = `${data.createdByName || ''}`.trim();
  const organizer = `${data.organizer || createdByName || ''}`.trim();

  return {
    id: docSnapshot.id,
    title: `${data.title || ''}`.trim(),
    description: `${data.description || ''}`.trim() || 'No description provided.',
    date: `${data.date || ''}`.trim(),
    time: `${data.time || ''}`.trim(),
    location: `${data.location || ''}`.trim(),
    type: `${data.type || ''}`.trim() || 'Internal',
    organizer: organizer || 'Organizer',
    createdById,
    createdByName: createdByName || null,
    // UI expects `createdBy` to be human-readable.
    createdBy: createdByName || organizer || createdById || 'Unknown',
    status: `${data.status || ''}`.trim() || 'published',
    createdAt: toIsoDate(data.createdAt) || null,
    updatedAt: toIsoDate(data.updatedAt) || null,
    cancellationReason: data.cancellationReason || null,
    cancelledAt: toIsoDate(data.cancelledAt) || null,
    cancelledBy: data.cancelledBy || null,
  };
}

function mapRegistrationDoc(docSnapshot) {
  const data = docSnapshot.data() || {};
  const attendanceCode = data.attendanceCode || null;
  const qrCode = data.qrCode || attendanceCode || null;
  const registrationProofValue =
    data.registrationProof?.proofValue || data.registration_proof_value || data.registrationProofValue || null;
  const attendanceProofValue =
    data.attendanceProof?.proofValue || data.attendance_proof_value || data.attendanceProofValue || null;

  return {
    id: docSnapshot.id,
    studentId: data.studentId || null,
    studentName: `${data.studentName || ''}`.trim() || 'Student',
    studentClassKey: `${data.studentClassKey || ''}`.trim().toUpperCase() || null,
    eventId: data.eventId || null,
    eventCreatorId: data.eventCreatorId || null,
    eventTitle: `${data.eventTitle || ''}`.trim() || 'Unknown Event',
    eventType: `${data.eventType || ''}`.trim() || 'Internal',
    status: `${data.status || ''}`.trim() || 'Pending',
    attendanceCode,
    qrCode,
    qrData: data.qrData || null,
    registrationProof: registrationProofValue
      ? {
          ...(data.registrationProof || {}),
          proofValue: registrationProofValue,
        }
      : null,
    attendanceProof: attendanceProofValue
      ? {
          ...(data.attendanceProof || {}),
          proofValue: attendanceProofValue,
        }
      : null,
    proofRemarks: `${data.proofRemarks || ''}`.trim() || null,
    approvedBy: data.approvedBy || null,
    approvedAt: toIsoDate(data.approvedAt) || null,
    attendedMarkedBy: data.attendedMarkedBy || null,
    attendedAt: toIsoDate(data.attendedAt) || null,
    createdAt: toIsoDate(data.createdAt) || null,
    updatedAt: toIsoDate(data.updatedAt) || null,
  };
}

function mapNotificationDoc(docSnapshot) {
  const data = docSnapshot.data() || {};

  return {
    id: docSnapshot.id,
    recipientId: data.recipientId || null,
    message: `${data.message || ''}`.trim() || 'Notification',
    type: `${data.type || ''}`.trim() || 'system',
    read: Boolean(data.read),
    createdAt: toIsoDate(data.createdAt) || null,
  };
}

function mapApprovalFromRegistration(registration) {
  return {
    id: registration.id,
    eventId: registration.eventId,
    eventTitle: registration.eventTitle,
    eventType: registration.eventType,
    studentId: registration.studentId,
    studentName: registration.studentName,
    reason: `Action required for ${registration.eventTitle || 'selected event'}`,
    status: registration.status,
    registrationProof: registration.registrationProof || null,
    attendanceProof: registration.attendanceProof || null,
    createdAt: registration.createdAt || null,
  };
}

async function ensureUserProfile({ uid, email, name, role, metadata, allowCreate = true }) {
  const normalizedEmail = normalizeEmail(email);
  const normalizedName = `${name || ''}`.trim();
  const normalizedRole = isValidRole(role) ? role : ROLES.STUDENT;
  const normalizedMetadata = normalizeProfileMetadata(normalizedRole, metadata);
  const profileRef = doc(db, 'userProfiles', uid);

  const createdProfile = {
    name: normalizedName || defaultNameFromEmail(normalizedEmail),
    email: normalizedEmail,
    role: normalizedRole,
    department: normalizedMetadata.department,
    year: normalizedMetadata.year,
    section: normalizedMetadata.section,
    registerNumber: normalizedMetadata.registerNumber,
    classKey: normalizedMetadata.classKey,
    handledClasses: normalizedMetadata.handledClasses,
    createdAt: serverTimestamp(),
  };

  const profileData = await runTransaction(db, async (tx) => {
    const snapshot = await tx.get(profileRef);
    if (snapshot.exists()) {
      return snapshot.data();
    }

    if (!allowCreate) {
      const err = new Error('Profile not found for this account.');
      err.code = 'profile-not-found';
      throw err;
    }

    tx.set(profileRef, createdProfile);
    return createdProfile;
  });

  const resolvedRole = isValidRole(profileData?.role) ? profileData.role : ROLES.STUDENT;
  const finalName = `${profileData?.name || createdProfile.name || ''}`.trim() || defaultNameFromEmail(normalizedEmail);
  const finalEmail = normalizeEmail(profileData?.email || normalizedEmail);
  const finalMetadata = normalizeProfileMetadata(resolvedRole, {
    department: profileData?.department,
    year: profileData?.year,
    section: profileData?.section,
    registerNumber: profileData?.registerNumber,
    handledClasses: profileData?.handledClasses,
  });

  return {
    id: uid,
    name: finalName,
    email: finalEmail,
    role: resolvedRole,
    department: finalMetadata.department,
    year: finalMetadata.year,
    section: finalMetadata.section,
    registerNumber: finalMetadata.registerNumber,
    classKey: finalMetadata.classKey,
    handledClasses: finalMetadata.handledClasses,
  };
}

function normalizeAudience(audience) {
  if (!audience || audience === 'all') {
    return 'all';
  }

  if (Array.isArray(audience)) {
    const validRoles = audience.filter((role) => isValidRole(role));
    return validRoles.length > 0 ? validRoles : 'all';
  }

  return isValidRole(audience) ? [audience] : 'all';
}

function buildNotification(message, options = {}) {
  return {
    id: `nt-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    message,
    read: false,
    createdAt: nowIso(),
    audience: normalizeAudience(options.audience),
  };
}

function generateUniqueFourDigitCode(registrations) {
  const usedCodes = new Set(registrations.map((item) => item.qrCode).filter(Boolean));

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const code = `${Math.floor(1000 + Math.random() * 9000)}`;
    if (!usedCodes.has(code)) {
      return code;
    }
  }

  for (let code = 1000; code <= 9999; code += 1) {
    const value = `${code}`;
    if (!usedCodes.has(value)) {
      return value;
    }
  }

  return null;
}

async function generateUniqueFourDigitCodeFromStore(registrations = []) {
  const inMemorySuggestion = generateUniqueFourDigitCode(registrations);
  const triedCodes = new Set();

  async function isCodeAvailable(code) {
    if (!code || triedCodes.has(code)) {
      return false;
    }
    triedCodes.add(code);

    const legacyQuery = query(collection(db, 'registrations'), where('qrCode', '==', code), limit(1));
    const attendanceQuery = query(
      collection(db, 'registrations'),
      where('attendanceCode', '==', code),
      limit(1),
    );

    const [legacySnapshot, attendanceSnapshot] = await Promise.all([
      getDocs(legacyQuery),
      getDocs(attendanceQuery),
    ]);

    return legacySnapshot.empty && attendanceSnapshot.empty;
  }

  if (inMemorySuggestion && (await isCodeAvailable(inMemorySuggestion))) {
    return inMemorySuggestion;
  }

  for (let attempt = 0; attempt < 250; attempt += 1) {
    const candidate = `${Math.floor(1000 + Math.random() * 9000)}`;
    if (await isCodeAvailable(candidate)) {
      return candidate;
    }
  }

  for (let code = 1000; code <= 9999; code += 1) {
    const candidate = `${code}`;
    if (await isCodeAvailable(candidate)) {
      return candidate;
    }
  }

  return null;
}

function generateSecureQrToken() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

function buildQrData(registration, token = generateSecureQrToken()) {
  return {
    registrationId: registration.id,
    studentId: registration.studentId || null,
    eventId: registration.eventId || null,
    token,
    issuedAt: nowIso(),
  };
}

function sortByCreatedAtDesc(items) {
  return [...items].sort((a, b) => {
    const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bt - at;
  });
}

async function withTimeout(promise, ms, timeoutMessage) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error(timeoutMessage || 'Request timed out. Please try again.');
      err.code = 'deadline-exceeded';
      reject(err);
    }, ms);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
}

async function withPermissionRetry(task, authUser) {
  try {
    return await task();
  } catch (err) {
    const code = `${err?.code || ''}`;
    if (code !== 'permission-denied') {
      throw err;
    }

    if (authUser?.getIdToken) {
      await authUser.getIdToken(true);
    }
    return task();
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const authInitRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (cancelled) {
        return;
      }

      if (!fbUser) {
        dispatch({ type: ACTIONS.LOGOUT });
        dispatch({ type: ACTIONS.SET_NOTIFICATIONS, payload: [] });
        dispatch({ type: ACTIONS.SET_AUTH_INITIALIZED, payload: false });
        authInitRef.current = true;
        return;
      }

      try {
        const user = await withPermissionRetry(
          () =>
            ensureUserProfile({
              uid: fbUser.uid,
              email: fbUser.email,
              name: fbUser.displayName,
              role: fbUser.role,
              metadata: fbUser.profile_json || {},
              allowCreate: false,
            }),
          fbUser,
        );

        if (cancelled) {
          return;
        }

        dispatch({
          type: ACTIONS.LOGIN,
          payload: {
            user,
            role: user.role,
          },
        });
      } catch {
        if (!cancelled) {
          dispatch({ type: ACTIONS.LOGOUT });
        }
      } finally {
        if (!cancelled) {
          dispatch({ type: ACTIONS.SET_AUTH_INITIALIZED, payload: false });
        }
        authInitRef.current = true;
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!state.auth.isAuthenticated) {
      return undefined;
    }

    void getEvents()
      .then((items) => {
        const events = items.map((item) => mapEventDoc({ id: item.id, data: () => item }));
        dispatch({ type: ACTIONS.SET_EVENTS, payload: events });
      })
      .catch(() => {
        // Keep existing state if initial load fails.
      });

    const eventsQuery = query(collection(db, 'events'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      eventsQuery,
      (snapshot) => {
        const events = snapshot.docs.map(mapEventDoc);
        dispatch({ type: ACTIONS.SET_EVENTS, payload: events });
      },
      () => {
        // Avoid hard failures; keep last known state.
      },
    );

    return () => unsubscribe();
  }, [state.auth.isAuthenticated]);

  useEffect(() => {
    if (!state.auth.isAuthenticated || !state.auth.user?.id) {
      return undefined;
    }

    void getNotifications({ recipientId: state.auth.user.id })
      .then((items) => {
        const notifications = sortByCreatedAtDesc(
          items.map((item) => mapNotificationDoc({ id: item.id, data: () => item })),
        );
        dispatch({ type: ACTIONS.SET_NOTIFICATIONS, payload: notifications });
      })
      .catch(() => {
        // Keep existing state if initial load fails.
      });

    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('recipientId', '==', state.auth.user.id),
    );
    const unsubscribe = onSnapshot(
      notificationsQuery,
      (snapshot) => {
        const notifications = sortByCreatedAtDesc(snapshot.docs.map(mapNotificationDoc));
        dispatch({ type: ACTIONS.SET_NOTIFICATIONS, payload: notifications });
      },
      () => {
        // Keep existing notifications state on listener errors.
      },
    );

    return () => unsubscribe();
  }, [state.auth.isAuthenticated, state.auth.user?.id]);

  useEffect(() => {
    if (!state.auth.isAuthenticated) {
      return undefined;
    }

    if (!(state.auth.role === ROLES.TEACHER || state.auth.role === ROLES.ADMIN)) {
      dispatch({ type: ACTIONS.SET_APPROVALS, payload: [] });
      return undefined;
    }

    const actionableStatuses = ['Pending', 'ProofSubmitted', 'AttendanceProofSubmitted'];
    const pendingQuery = query(collection(db, 'registrations'), where('status', 'in', actionableStatuses));
    const unsubscribe = onSnapshot(
      pendingQuery,
      (snapshot) => {
        const pendingApprovals = snapshot.docs
          .map(mapRegistrationDoc)
          .map(mapApprovalFromRegistration)
          .sort((a, b) => {
            const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return bt - at;
          });

        dispatch({ type: ACTIONS.SET_APPROVALS, payload: pendingApprovals });
      },
      () => {
        // Keep existing approvals state if listener fails.
      },
    );

    return () => unsubscribe();
  }, [state.auth.isAuthenticated, state.auth.role]);

  useEffect(() => {
    if (!state.auth.isAuthenticated || !state.auth.user?.id) {
      return undefined;
    }

    const registrationsQuery =
      state.auth.role === ROLES.STUDENT
        ? query(
            collection(db, 'registrations'),
            where('studentId', '==', state.auth.user.id),
          )
        : query(collection(db, 'registrations'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      registrationsQuery,
      (snapshot) => {
        const registrations = sortByCreatedAtDesc(snapshot.docs.map(mapRegistrationDoc));
        dispatch({ type: ACTIONS.SET_REGISTRATIONS, payload: registrations });
      },
      () => {
        // Keep existing state on listener errors.
      },
    );

    return () => unsubscribe();
  }, [state.auth.isAuthenticated, state.auth.role, state.auth.user?.id]);

  const value = useMemo(() => {
    const createNotification = async ({ recipientId, message, type = 'system' }) => {
      const cleanMessage = `${message || ''}`.trim();
      const cleanRecipientId = `${recipientId || ''}`.trim();

      if (!cleanRecipientId || !cleanMessage) {
        return;
      }

      await addDoc(collection(db, 'notifications'), {
        recipientId: cleanRecipientId,
        message: cleanMessage,
        type,
        read: false,
        createdAt: serverTimestamp(),
      });
    };

    const notifyUsersByRoles = async ({ roles, message, type = 'system', excludeRecipientIds = [] }) => {
      const validRoles = Array.from(new Set((roles || []).filter(isValidRole)));
      if (validRoles.length === 0) {
        return;
      }

      const excludeSet = new Set((excludeRecipientIds || []).filter(Boolean));
      const roleQuery =
        validRoles.length === 1
          ? query(collection(db, 'userProfiles'), where('role', '==', validRoles[0]))
          : query(collection(db, 'userProfiles'), where('role', 'in', validRoles));

      const usersSnapshot = await getDocs(roleQuery);
      const writes = [];

      usersSnapshot.docs.forEach((profileDoc) => {
        const recipientId = profileDoc.id;
        if (excludeSet.has(recipientId)) {
          return;
        }
        writes.push(
          createNotification({
            recipientId,
            message,
            type,
          }),
        );
      });

      await Promise.all(writes);
    };

    const resolveClassInchargeTeacherIds = async (classKey) => {
      const normalizedClassKey = `${classKey || ''}`.trim().toUpperCase();
      if (!normalizedClassKey) {
        return [];
      }

      const teacherQuery = query(
        collection(db, 'userProfiles'),
        where('handledClasses', 'array-contains', normalizedClassKey),
      );
      const snapshot = await getDocs(teacherQuery);
      return snapshot.docs
        .map((item) => ({ id: item.id, role: item.data()?.role }))
        .filter((item) => item.role === ROLES.TEACHER)
        .map((item) => item.id);
    };

    const getRegistrationStakeholderTeacherIds = async ({ event, registration }) => {
      const recipientIds = new Set();
      const eventCreatorId = `${
        event?.createdById || event?.createdBy || registration?.eventCreatorId || ''
      }`.trim();
      if (eventCreatorId) {
        recipientIds.add(eventCreatorId);
      }

      const studentClassKey = `${state.auth.user?.classKey || registration?.studentClassKey || ''}`
        .trim()
        .toUpperCase();
      if (studentClassKey) {
        const classInchargeIds = await resolveClassInchargeTeacherIds(studentClassKey);
        classInchargeIds.forEach((id) => recipientIds.add(id));
      }

      return Array.from(recipientIds).filter(Boolean);
    };

    const notifySpecificUsers = async ({ recipientIds, message, type = 'system' }) => {
      const uniqueIds = Array.from(new Set((recipientIds || []).filter(Boolean)));
      if (uniqueIds.length === 0) {
        return;
      }

      await Promise.all(
        uniqueIds.map((recipientId) =>
          createNotification({
            recipientId,
            message,
            type,
          }),
        ),
      );
    };

    const notifyWorkflowParticipants = async ({ registration, message, type, excludeRecipientIds = [] }) => {
      const exclusions = (excludeRecipientIds || []).filter(Boolean);

      await Promise.all([
        createNotification({
          recipientId: registration.studentId,
          message,
          type,
        }),
        notifyUsersByRoles({
          roles: [ROLES.TEACHER, ROLES.ADMIN],
          message,
          type,
          excludeRecipientIds: exclusions,
        }),
      ]);
    };

    const notifyStudentAndStaff = async ({
      registration,
      studentMessage,
      staffMessage,
      studentType = 'registration_status',
      staffType = 'registration_status_staff',
      excludeStaffRecipientIds = [],
    }) => {
      const studentText = `${studentMessage || ''}`.trim();
      const staffText = `${staffMessage || ''}`.trim();

      const writes = [];

      if (registration?.studentId && studentText) {
        writes.push(
          createNotification({
            recipientId: registration.studentId,
            message: studentText,
            type: studentType,
          }),
        );
      }

      if (staffText) {
        writes.push(
          notifyUsersByRoles({
            roles: [ROLES.TEACHER, ROLES.ADMIN],
            message: staffText,
            type: staffType,
            excludeRecipientIds: excludeStaffRecipientIds,
          }),
        );
      }

      await Promise.all(writes);
    };

    const normalizeProofInput = (proofInput) => {
      const resolvedValue =
        typeof proofInput === 'object' && proofInput !== null
          ? proofInput.publicUrl || proofInput.url || proofInput.downloadUrl || proofInput.proofValue || ''
          : proofInput;

      const value = `${resolvedValue || ''}`.trim();
      if (!value) {
        const err = new Error('Please provide proof details or link before submitting.');
        err.code = 'invalid-argument';
        throw err;
      }

      if (!/^https?:\/\//i.test(value) && !/^blob:/i.test(value)) {
        const err = new Error('Proof must be a valid URL. Use uploaded file public URL.');
        err.code = 'invalid-argument';
        throw err;
      }

      if (value.length > 1000) {
        const err = new Error('Proof details are too long. Keep it under 1000 characters.');
        err.code = 'invalid-argument';
        throw err;
      }

      return value;
    };

    const uploadRegistrationProof = async (registrationId, proofInput) => {
      const proofValue = normalizeProofInput(proofInput);

      if (state.auth.role !== ROLES.STUDENT || !state.auth.user?.id) {
        const err = new Error('Only students can submit registration proof.');
        err.code = 'permission-denied';
        throw err;
      }

      const registration = state.registrations.find((item) => item.id === registrationId);
      if (!registration || registration.studentId !== state.auth.user.id) {
        const err = new Error('Registration not found for this account.');
        err.code = 'not-found';
        throw err;
      }

      if (!isExternalEventType(registration.eventType)) {
        const err = new Error('Proof submission is required only for external events.');
        err.code = 'invalid-argument';
        throw err;
      }

      if (!['PendingProof', 'Rejected'].includes(registration.status)) {
        const err = new Error('Registration proof can only be submitted before approval review.');
        err.code = 'failed-precondition';
        throw err;
      }

      await withTimeout(
        updateDoc(doc(db, 'registrations', registrationId), {
          status: 'ProofSubmitted',
          registrationProof: {
            proofValue,
            submittedAt: serverTimestamp(),
          },
          proofRemarks: null,
          updatedAt: serverTimestamp(),
        }),
        15000,
        'Saving proof details timed out. Please try again.',
      );

      void notifyWorkflowParticipants({
        registration,
        message: `${registration.studentName} submitted registration proof for ${registration.eventTitle}.`,
        type: 'external_registration_proof_submitted',
      }).catch(() => {});
    };

    const uploadAttendanceProof = async (registrationId, proofInput) => {
      const proofValue = normalizeProofInput(proofInput);

      if (state.auth.role !== ROLES.STUDENT || !state.auth.user?.id) {
        const err = new Error('Only students can submit attendance proof.');
        err.code = 'permission-denied';
        throw err;
      }

      const registration = state.registrations.find((item) => item.id === registrationId);
      if (!registration || registration.studentId !== state.auth.user.id) {
        const err = new Error('Registration not found for this account.');
        err.code = 'not-found';
        throw err;
      }

      if (!isExternalEventType(registration.eventType)) {
        const err = new Error('Attendance proof submission is required only for external events.');
        err.code = 'invalid-argument';
        throw err;
      }

      if (registration.status !== 'Approved') {
        const err = new Error('Attendance proof can only be submitted after approval.');
        err.code = 'failed-precondition';
        throw err;
      }

      await withTimeout(
        updateDoc(doc(db, 'registrations', registrationId), {
          status: 'AttendanceProofSubmitted',
          attendanceProof: {
            proofValue,
            submittedAt: serverTimestamp(),
          },
          proofRemarks: null,
          updatedAt: serverTimestamp(),
        }),
        15000,
        'Saving attendance proof details timed out. Please try again.',
      );

      void notifyWorkflowParticipants({
        registration,
        message: `${registration.studentName} submitted attendance proof for ${registration.eventTitle}.`,
        type: 'external_attendance_proof_submitted',
      }).catch(() => {});
    };

    const login = async ({ email, password }) => {
      const normalizedEmail = normalizeEmail(email);
      if (!normalizedEmail || !password) {
        return { success: false, message: 'Provide college email and password.' };
      }

      try {
        const credential = await apiLogin({ email: normalizedEmail, password });
        const fbUser = credential.user;
        const user = await withPermissionRetry(
          () =>
            ensureUserProfile({
              uid: fbUser.uid,
              email: fbUser.email,
              name: fbUser.displayName,
              role: fbUser.role,
              metadata: fbUser.profile_json || {},
              allowCreate: false,
            }),
          fbUser,
        );

        dispatch({
          type: ACTIONS.LOGIN,
          payload: {
            user,
            role: user.role,
          },
        });

        return { success: true, role: user.role };
      } catch (err) {
        if (err?.code === 'profile-not-found') {
          return {
            success: false,
            message: 'Profile is missing for this account. Please sign up again with the same email and password to complete profile setup.',
          };
        }
        return { success: false, message: authErrorMessage(err) };
      }
    };

    const signup = async ({ name, role, email, password, metadata }) => {
      const normalizedEmail = normalizeEmail(email);
      const normalizedName = `${name || ''}`.trim();
      const selectedRole = isValidRole(role) ? role : ROLES.STUDENT;
      const normalizedMetadata = normalizeProfileMetadata(selectedRole, metadata || {});

      if (!normalizedName || !normalizedEmail || !password || !selectedRole) {
        return { success: false, message: 'Provide name, role, college email, and password.' };
      }

      if (selectedRole === ROLES.STUDENT && !normalizedMetadata.classKey) {
        return { success: false, message: 'Student signup requires department, year, and section.' };
      }

      if (selectedRole === ROLES.STUDENT && !normalizedMetadata.registerNumber) {
        return { success: false, message: 'Student signup requires register number.' };
      }

      if (selectedRole === ROLES.TEACHER && normalizedMetadata.handledClasses.length !== 1) {
        return { success: false, message: 'Teacher signup requires exactly one class-incharge class.' };
      }

      try {
        const credential = await apiSignup({
          email: normalizedEmail,
          password,
          name: normalizedName,
          role: selectedRole,
          profile: normalizedMetadata,
        });
        const fbUser = credential.user;
        const user = await withPermissionRetry(
          () =>
            ensureUserProfile({
              uid: fbUser.uid,
              email: fbUser.email,
              name: normalizedName,
              role: selectedRole,
              metadata: normalizedMetadata,
              allowCreate: true,
            }),
          fbUser,
        );

        dispatch({
          type: ACTIONS.LOGIN,
          payload: {
            user,
            role: user.role,
          },
        });

        return { success: true, role: user.role };
      } catch (err) {
        if (err?.code === 'auth/email-already-in-use') {
          try {
            const credential = await apiLogin({ email: normalizedEmail, password });
            const recoveredUser = await withPermissionRetry(
              () =>
                ensureUserProfile({
                  uid: credential.user.uid,
                  email: credential.user.email,
                  name: normalizedName,
                  role: selectedRole,
                  metadata: normalizedMetadata,
                  allowCreate: true,
                }),
              credential.user,
            );

            dispatch({
              type: ACTIONS.LOGIN,
              payload: {
                user: recoveredUser,
                role: recoveredUser.role,
              },
            });

            return { success: true, role: recoveredUser.role };
          } catch (recoveryErr) {
            return { success: false, message: authErrorMessage(recoveryErr) };
          }
        }
        return { success: false, message: authErrorMessage(err) };
      }
    };

    const logout = async () => {
      try {
        await signOut(auth);
      } finally {
        dispatch({ type: ACTIONS.LOGOUT });
        dispatch({ type: ACTIONS.SET_NOTIFICATIONS, payload: [] });
      }
    };

    const addEvent = async ({ title, description, date, type, organizer, time, location }) => {
      assertEventWritePermission(state.auth.role);

      const cleanTitle = `${title || ''}`.trim();
      const cleanDate = `${date || ''}`.trim();
      if (!cleanTitle || !cleanDate) {
        const err = new Error('Title and date are required.');
        err.code = 'invalid-argument';
        throw err;
      }

      assertDateIsTodayOrFuture(cleanDate);

      const payload = {
        title: cleanTitle,
        description: `${description || ''}`.trim() || 'No description provided.',
        date: cleanDate,
        time: `${time || ''}`.trim(),
        location: `${location || ''}`.trim(),
        type: `${type || ''}`.trim() || 'Internal',
        organizer: `${organizer || state.auth.user?.name || ''}`.trim() || 'Organizer',
        createdBy: state.auth.user?.id,
        createdByName: `${state.auth.user?.name || ''}`.trim() || null,
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await createEvent(payload);
      await notifyUsersByRoles({
        roles: [ROLES.STUDENT],
        message: `New event published: ${payload.title}.`,
        type: 'event_created',
      });
      await notifyUsersByRoles({
        roles: [ROLES.TEACHER, ROLES.ADMIN],
        message: `Event created successfully: ${payload.title}.`,
        type: 'event_created',
      });
    };

    const updateEvent = async (eventId, updates) => {
      assertEventWritePermission(state.auth.role);
      const existing = state.events.find((item) => item.id === eventId);
      if (!existing) {
        const err = new Error('Event not found.');
        err.code = 'not-found';
        throw err;
      }
      assertEventOwnerPermission(existing, state.auth.user);

      const ref = doc(db, 'events', eventId);

      const cleanDate = `${updates?.date || ''}`.trim();
      if (!cleanDate) {
        const err = new Error('Date is required.');
        err.code = 'invalid-argument';
        throw err;
      }

      assertDateIsTodayOrFuture(cleanDate);

      const allowedUpdates = {
        title: `${updates?.title || ''}`.trim(),
        description: `${updates?.description || ''}`.trim() || 'No description provided.',
        date: cleanDate,
        time: `${updates?.time || ''}`.trim(),
        location: `${updates?.location || ''}`.trim(),
        type: `${updates?.type || ''}`.trim() || 'Internal',
        organizer: `${updates?.organizer || state.auth.user?.name || ''}`.trim() || 'Organizer',
        status: `${updates?.status || ''}`.trim() || 'published',
        updatedAt: serverTimestamp(),
      };

      await updateDoc(ref, allowedUpdates);
      dispatch({ type: ACTIONS.PUSH_NOTIFICATION, payload: buildNotification('Event updated successfully.') });
    };

    const registerForEvent = async (eventId) => {
      try {
        const selectedEvent = state.events.find((item) => item.id === eventId);
        if (!selectedEvent || !state.auth.user) {
          return {
            success: false,
            message: 'Unable to register for this event right now.',
          };
        }

        if (state.auth.role !== ROLES.STUDENT) {
          return {
            success: false,
            message: 'Only students can register for events.',
          };
        }

        if (!hasCompleteProfileForRole(state.auth.user)) {
          return {
            success: false,
            message: 'Complete your department, year, section, and register number in profile before registering.',
          };
        }

        const registrationId = `${state.auth.user.id}_${eventId}`;
        const registrationRef = doc(db, 'registrations', registrationId);
        const existingRegistration = await getDoc(registrationRef);

        if (existingRegistration.exists()) {
          return {
            success: true,
            message: 'You are already registered for this event.',
          };
        }

        const registration = {
          studentId: state.auth.user.id,
          studentName: state.auth.user.name,
          studentClassKey: `${state.auth.user.classKey || ''}`.trim().toUpperCase(),
          eventId,
          eventCreatorId: selectedEvent.createdById || selectedEvent.createdBy || null,
          eventTitle: selectedEvent.title,
          eventType: selectedEvent.type || 'Internal',
          status: isExternalEventType(selectedEvent.type) ? 'PendingProof' : 'Pending',
          qrCode: null,
          qrData: null,
          registrationProof: null,
          attendanceProof: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await registerEvent({ registrationId, registration });
        const teacherMessage = isExternalEventType(selectedEvent.type)
          ? `${state.auth.user.name} registered for external event ${selectedEvent.title}. Waiting for proof upload.`
          : `${state.auth.user.name} registered for ${selectedEvent.title}.`;

        const studentMessage = isExternalEventType(selectedEvent.type)
          ? `Registered for ${selectedEvent.title}. Upload registration proof in My Registrations.`
          : `Registered for ${selectedEvent.title}.`;

        const staffRecipientIds = await getRegistrationStakeholderTeacherIds({
          event: selectedEvent,
          registration,
        });

        await notifySpecificUsers({
          recipientIds: staffRecipientIds,
          message: teacherMessage,
          type: 'registration_created',
        });

        await createNotification({
          recipientId: state.auth.user.id,
          message: studentMessage,
          type: 'registration_created_student',
        });

        return {
          success: true,
          message: studentMessage,
        };
      } catch (err) {
        return {
          success: false,
          message: err?.message || 'Unable to register right now. Please try again.',
        };
      }
    };

    const cancelRegistration = async (registrationId) => {
      if (!state.auth.user?.id || state.auth.role !== ROLES.STUDENT) {
        const err = new Error('Only students can cancel registrations.');
        err.code = 'permission-denied';
        throw err;
      }

      const registration = state.registrations.find((item) => item.id === registrationId);
      if (!registration || registration.studentId !== state.auth.user.id) {
        const err = new Error('Registration not found for this account.');
        err.code = 'not-found';
        throw err;
      }

      if (['Attended', 'Cancelled'].includes(registration.status)) {
        const err = new Error('This registration cannot be cancelled.');
        err.code = 'failed-precondition';
        throw err;
      }

      await updateDoc(doc(db, 'registrations', registrationId), {
        status: 'Cancelled',
        qrCode: null,
        attendanceCode: null,
        qrData: null,
        attendanceProof: null,
        updatedAt: serverTimestamp(),
      });

      const relatedEvent = state.events.find((item) => item.id === registration.eventId);
      const staffRecipientIds = await getRegistrationStakeholderTeacherIds({
        event: relatedEvent,
        registration,
      });

      await notifySpecificUsers({
        recipientIds: staffRecipientIds,
        message: `${registration.studentName} cancelled registration for ${registration.eventTitle}.`,
        type: 'registration_cancelled',
      });

      await createNotification({
        recipientId: registration.studentId,
        message: `You cancelled registration for ${registration.eventTitle}.`,
        type: 'registration_cancelled_student',
      });
    };

    const deleteRegistration = async (registrationId) => {
      if (!state.auth.user?.id || state.auth.role !== ROLES.STUDENT) {
        const err = new Error('Only students can delete registrations.');
        err.code = 'permission-denied';
        throw err;
      }

      const registration = state.registrations.find((item) => item.id === registrationId);
      if (!registration || registration.studentId !== state.auth.user.id) {
        const err = new Error('Registration not found for this account.');
        err.code = 'not-found';
        throw err;
      }

      await deleteDoc(doc(db, 'registrations', registrationId));

      const relatedEvent = state.events.find((item) => item.id === registration.eventId);
      const staffRecipientIds = await getRegistrationStakeholderTeacherIds({
        event: relatedEvent,
        registration,
      });

      await Promise.all([
        notifySpecificUsers({
          recipientIds: staffRecipientIds,
          message: `${registration.studentName} deleted registration for ${registration.eventTitle}.`,
          type: 'registration_deleted',
        }),
        createNotification({
          recipientId: registration.studentId,
          message: `You deleted registration for ${registration.eventTitle}.`,
          type: 'registration_deleted_student',
        }),
      ]);
    };

    const updateRegistrationStatus = async (registrationId, status) => {
      assertApprovalWritePermission(state.auth.role);

      const registration = state.registrations.find((item) => item.id === registrationId);
      if (!registration) {
        return;
      }

      if (!['Pending', 'Approved', 'Rejected', 'Attended', 'NotAttended'].includes(status)) {
        const err = new Error('Invalid registration status update.');
        err.code = 'invalid-argument';
        throw err;
      }

      const event = state.events.find((item) => item.id === registration.eventId);
      const isExternal = isExternalEventType(event?.type || registration.eventType);

      const updatePayload = {
        status,
        updatedAt: serverTimestamp(),
      };

      if (isExternal) {
        if (status === 'Approved') {
          if (state.auth.role !== ROLES.TEACHER) {
            const err = new Error('External event approvals must be verified in teacher dashboard.');
            err.code = 'permission-denied';
            throw err;
          }

          if (registration.status !== 'ProofSubmitted' || !registration.registrationProof?.proofValue) {
            const err = new Error('Registration proof must be verified before approving this external event.');
            err.code = 'failed-precondition';
            throw err;
          }

          updatePayload.qrCode = null;
          updatePayload.attendanceCode = null;
          updatePayload.qrData = null;
          updatePayload.approvedBy = {
            id: state.auth.user?.id || null,
            name: state.auth.user?.name || null,
            role: state.auth.role,
          };
          updatePayload.approvedAt = serverTimestamp();
        }

        if (status === 'Rejected') {
          updatePayload.qrCode = null;
          updatePayload.attendanceCode = null;
          updatePayload.qrData = null;
        }

        if (status === 'Attended') {
          if (state.auth.role !== ROLES.TEACHER) {
            const err = new Error('External attendance must be verified in teacher dashboard.');
            err.code = 'permission-denied';
            throw err;
          }

          if (registration.status !== 'AttendanceProofSubmitted' || !registration.attendanceProof?.proofValue) {
            const err = new Error('Attendance proof must be verified before marking external attendance.');
            err.code = 'failed-precondition';
            throw err;
          }

          updatePayload.qrCode = null;
          updatePayload.attendanceCode = null;
          updatePayload.qrData = null;
          updatePayload.attendedMarkedBy = {
            id: state.auth.user?.id || null,
            name: state.auth.user?.name || null,
            role: state.auth.role,
          };
          updatePayload.attendedAt = serverTimestamp();
        }

        if (status === 'NotAttended') {
          if (state.auth.role !== ROLES.TEACHER) {
            const err = new Error('External attendance must be verified in teacher dashboard.');
            err.code = 'permission-denied';
            throw err;
          }

          if (registration.status !== 'AttendanceProofSubmitted') {
            const err = new Error('Not Attended can only be marked after attendance proof submission.');
            err.code = 'failed-precondition';
            throw err;
          }

          // Reviewer marks external attendance proof as not accepted.
          // Keep explicit status and clear proof so student can re-submit.
          updatePayload.status = 'NotAttended';
          updatePayload.attendanceProof = null;
          updatePayload.attendedMarkedBy = null;
          updatePayload.attendedAt = null;
        }
      }

      if (!isExternal && status === 'Approved') {
        const code = registration.qrCode || (await generateUniqueFourDigitCodeFromStore(state.registrations));
        if (!code) {
          const err = new Error('Unable to generate a unique attendance code.');
          err.code = 'resource-exhausted';
          throw err;
        }

        updatePayload.qrCode = code;
        updatePayload.attendanceCode = code;
        updatePayload.qrData = registration.qrData || buildQrData(registration);
      }

      if (!isExternal && (status === 'Rejected' || status === 'Pending')) {
        updatePayload.qrCode = null;
        updatePayload.attendanceCode = null;
        updatePayload.qrData = null;
      }

      await approveRegistration({ registrationId, updates: updatePayload });

      const statusMessage =
        !isExternal && status === 'Approved'
          ? `Your registration for ${registration.eventTitle} is Approved. 4-digit code: ${updatePayload.qrCode}.`
          : status === 'Approved' && isExternal
          ? `Your external registration for ${registration.eventTitle} is Approved.`
          : status === 'Attended' && isExternal
          ? `Attendance marked for external event ${registration.eventTitle} after certificate verification.`
          : status === 'NotAttended' && isExternal
          ? `Your attendance proof for ${registration.eventTitle} was not accepted. Please submit valid proof again.`
          : `Your registration for ${registration.eventTitle} is ${status}.`;

      const staffStatusMessage =
        status === 'Approved'
          ? `${registration.studentName} is approved for ${registration.eventTitle}.`
          : status === 'Attended'
          ? `${registration.studentName} is marked attended for ${registration.eventTitle}.`
          : status === 'NotAttended'
          ? `${registration.studentName} is marked not attended for ${registration.eventTitle}.`
          : `${registration.studentName} is ${status.toLowerCase()} for ${registration.eventTitle}.`;

      const stakeholderTeacherIds = await getRegistrationStakeholderTeacherIds({
        event,
        registration,
      });
      const filteredStakeholders = stakeholderTeacherIds.filter((id) => id !== state.auth.user?.id);

      await Promise.all([
        createNotification({
          recipientId: registration.studentId,
          message: statusMessage,
          type: status === 'Attended' ? 'attendance_marked' : 'registration_status',
        }),
        notifySpecificUsers({
          recipientIds: filteredStakeholders,
          message: staffStatusMessage,
          type: status === 'Attended' ? 'attendance_marked_admin' : 'registration_status_staff',
        }),
      ]);

      if (status === 'Approved' && state.auth.role === ROLES.TEACHER && state.auth.user?.id) {
        await createNotification({
          recipientId: state.auth.user.id,
          message: `${registration.studentName} is approved for ${registration.eventTitle}.`,
          type: 'registration_approved_teacher',
        });
      }
    };

    const markRegistrationAttendance = async (registration) => {
      assertApprovalWritePermission(state.auth.role);

      if (isExternalEventType(registration.eventType)) {
        return {
          success: false,
          message: 'External event attendance must be marked from teacher dashboard after certificate verification.',
        };
      }

      if (registration.status === 'Attended') {
        return {
          success: false,
          message: 'Attendance already marked for this registration.',
        };
      }

      if (registration.status !== 'Approved') {
        return {
          success: false,
          message: `Code found, but current status is ${registration.status}. Only Approved requests can be scanned.`,
        };
      }

      await updateDoc(doc(db, 'registrations', registration.id), {
        status: 'Attended',
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        recipientId: registration.studentId,
        message: `Attendance marked for ${registration.eventTitle}.`,
        type: 'attendance_marked',
      });

      await notifyUsersByRoles({
        roles: [ROLES.TEACHER, ROLES.ADMIN],
        message: `Attendance marked successfully for ${registration.studentName} in ${registration.eventTitle}.`,
        type: 'attendance_marked_admin',
      });

      return {
        success: true,
        message: `Attendance marked successfully for ${registration.studentName}.`,
      };
    };

    const scanRegistrationByCode = async (rawCode) => {
      const code = `${rawCode || ''}`.trim();

      if (!/^\d{4}$/.test(code)) {
        return {
          success: false,
          message: 'Enter a valid 4-digit code.',
        };
      }

      const registration = state.registrations.find(
        (item) => item.qrCode === code || item.attendanceCode === code,
      );

      if (!registration) {
        return {
          success: false,
          message: 'Invalid code. No matching registration found.',
        };
      }

      if (isExternalEventType(registration.eventType)) {
        return {
          success: false,
          message: 'External events do not use attendance codes. Verify certificate in teacher dashboard.',
        };
      }

      return markRegistrationAttendance(registration);
    };

    const scanRegistrationByQrPayload = async (rawPayload) => {
      const payloadText = `${rawPayload || ''}`.trim();

      if (!payloadText) {
        return {
          success: false,
          message: 'Paste scanned QR payload to continue.',
        };
      }

      let parsed;
      try {
        parsed = JSON.parse(payloadText);
      } catch {
        return {
          success: false,
          message: 'Invalid QR payload. Please scan a SmartOD QR code.',
        };
      }

      const registrationId = parsed?.registrationId;
      const registration = state.registrations.find((item) => item.id === registrationId);

      if (!registration) {
        return {
          success: false,
          message: 'No registration found for this QR payload.',
        };
      }

      if (isExternalEventType(registration.eventType)) {
        return {
          success: false,
          message: 'External events do not use QR attendance. Verify certificate in teacher dashboard.',
        };
      }

      const parsedToken = `${parsed?.token || ''}`.trim();
      const expectedToken = `${registration?.qrData?.token || ''}`.trim();
      if (!parsedToken || !expectedToken || parsedToken !== expectedToken) {
        return {
          success: false,
          message: 'QR token mismatch. Please scan a valid SmartOD QR code.',
        };
      }

      return markRegistrationAttendance(registration);
    };

    const toggleEventStatus = async (eventId) => {
      assertEventWritePermission(state.auth.role);
      const existing = state.events.find((item) => item.id === eventId);
      if (!existing) {
        const err = new Error('Event not found.');
        err.code = 'not-found';
        throw err;
      }
      assertEventOwnerPermission(existing, state.auth.user);

      const nextStatus = existing?.status === 'published' ? 'draft' : 'published';
      await updateDoc(doc(db, 'events', eventId), { status: nextStatus, updatedAt: serverTimestamp() });
    };

    const deleteEvent = async (eventId) => {
      assertEventWritePermission(state.auth.role);
      const existing = state.events.find((item) => item.id === eventId);
      if (!existing) {
        const err = new Error('Event not found.');
        err.code = 'not-found';
        throw err;
      }
      assertEventOwnerPermission(existing, state.auth.user);

      try {
        await deleteDoc(doc(db, 'events', eventId));

        const registrationsQuery = query(
          collection(db, 'registrations'),
          where('eventId', '==', eventId),
          limit(500),
        );
        const registrationsSnapshot = await getDocs(registrationsQuery);
        if (!registrationsSnapshot.empty) {
          const batch = writeBatch(db);
          registrationsSnapshot.docs.forEach((registrationDoc) => {
            batch.delete(registrationDoc.ref);
          });
          await batch.commit();
        }

        dispatch({ type: ACTIONS.PUSH_NOTIFICATION, payload: buildNotification('Event deleted successfully.') });
      } catch (err) {
        // Avoid unhandled rejections from click handlers.
        dispatch({
          type: ACTIONS.PUSH_NOTIFICATION,
          payload: buildNotification(err?.message || 'Unable to delete event right now.'),
        });
      }
    };

    const cancelEvent = async (eventId, reason) => {
      assertEventWritePermission(state.auth.role);
      const existing = state.events.find((item) => item.id === eventId);
      if (!existing) {
        const err = new Error('Event not found.');
        err.code = 'not-found';
        throw err;
      }
      assertEventOwnerPermission(existing, state.auth.user);

      const cleanReason = `${reason || ''}`.trim();
      if (!cleanReason) {
        throw new Error('Cancellation reason is required.');
      }

      await updateDoc(doc(db, 'events', eventId), {
        status: 'cancelled',
        cancellationReason: cleanReason,
        cancelledAt: serverTimestamp(),
        cancelledBy: state.auth.user?.name || 'Teacher',
        updatedAt: serverTimestamp(),
      });

      dispatch({
        type: ACTIONS.PUSH_NOTIFICATION,
        payload: buildNotification(`Event cancelled. Reason: ${cleanReason}`),
      });
    };

    const markNotificationRead = async (notificationId) => {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true,
      });
    };

    const markAllNotificationsRead = async () => {
      if (!state.auth.user?.id) {
        return;
      }

      const unreadNotifications = state.notifications.filter((item) => !item.read);
      if (unreadNotifications.length === 0) {
        return;
      }

      const writes = unreadNotifications.map((item) =>
        updateDoc(doc(db, 'notifications', item.id), {
          read: true,
        }),
      );

      await Promise.all(writes);
    };

    const removeNotification = async (notificationId) => {
      if (!state.auth.user?.id || !notificationId) {
        return;
      }

      const target = state.notifications.find((item) => item.id === notificationId);
      if (!target) {
        return;
      }

      if (target.recipientId && target.recipientId !== state.auth.user.id) {
        const err = new Error('You can only remove your own notifications.');
        err.code = 'permission-denied';
        throw err;
      }

      await deleteDoc(doc(db, 'notifications', notificationId));
    };

    const clearNotifications = async () => {
      if (!state.auth.user?.id || state.notifications.length === 0) {
        return;
      }

      const batch = writeBatch(db);
      state.notifications.forEach((item) => {
        if (!item?.id) {
          return;
        }
        if (item.recipientId && item.recipientId !== state.auth.user.id) {
          return;
        }
        batch.delete(doc(db, 'notifications', item.id));
      });

      await batch.commit();
    };

    return {
      state,
      login,
      signup,
      logout,
      addEvent,
      updateEvent,
      registerForEvent,
      cancelRegistration,
      deleteRegistration,
      uploadRegistrationProof,
      uploadAttendanceProof,
      updateRegistrationStatus,
      scanRegistrationByCode,
      scanRegistrationByQrPayload,
      toggleEventStatus,
      deleteEvent,
      cancelEvent,
      markNotificationRead,
      markAllNotificationsRead,
      removeNotification,
      clearNotifications,
    };
  }, [state]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used inside AppProvider.');
  }
  return context;
}
