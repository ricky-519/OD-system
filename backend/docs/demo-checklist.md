# Demo Checklist

## Seed / Demo Accounts
Use known accounts from seed data if available, or create fresh users via signup:

- Student:
  - role: `student`
  - email: `<student email>`
  - password: `<password>`
- Teacher:
  - role: `teacher`
  - email: `<teacher email>`
  - password: `<password>`
- Admin:
  - role: `admin`
  - email: `<admin email>`
  - password: `<password>`

## Environment Readiness
- Backend starts successfully (`npm run dev`).
- Database schema and seed are applied.
- OpenAPI docs and Postman collection are present:
  - `docs/openapi.yaml`
  - `docs/postman_collection.json`

## API Sanity Checks
1. `GET /v1/health` returns success envelope.
2. `POST /v1/auth/login` returns JWT token.
3. `GET /v1/auth/me` works with Bearer token.

## Core Click-Flow Verification (End-to-End)
1. Teacher creates published event (`POST /v1/events`).
2. Student registers for that event (`POST /v1/events/:eventId/register`).
3. Teacher views pending approvals (`GET /v1/approvals/pending`).
4. Teacher approves registration (`POST /v1/approvals/:registrationId/approve`).
5. Verify generated fields in response:
   - `attendance_code` (4-digit)
   - `qr_code_payload_json` with `{ registrationId, eventId, attendanceCode }`
6. Teacher marks attendance:
   - by code (`POST /v1/attendance/scan-code`) and/or
   - by QR payload (`POST /v1/attendance/scan-qr`)
7. Confirm registration reaches `Attended` status.

## Notifications Verification
1. Trigger workflow actions:
   - event created/cancelled
   - registration created/cancelled/deleted
   - approval decision
   - attendance marked
2. Student lists notifications (`GET /v1/notifications`).
3. Student marks one read (`PATCH /v1/notifications/:notificationId/read`).
4. Student marks all read (`PATCH /v1/notifications/read-all`).
5. Student deletes one and clear all notifications.
6. Verify ownership protection by attempting cross-user delete (should fail).

## RBAC Verification
- Student cannot:
  - create/update/cancel/delete events
  - approve/reject registrations
  - mark attendance
- Teacher/Admin can perform approvals and attendance actions.

## Status Rule Verification
- Attendance marking succeeds only when registration status is `Approved`.
- Attendance marking fails for non-approved states.
- Registration status enum remains:
  - `Pending`
  - `PendingProof`
  - `ProofSubmitted`
  - `Approved`
  - `AttendanceProofSubmitted`
  - `Attended`
  - `NotAttended`
  - `Rejected`
  - `Cancelled`

## Final QA Sign-Off
- Critical e2e tests pass (`npm test`).
- RBAC and status-rule tests pass.
- Demo flow is reproducible end-to-end without manual DB edits.
