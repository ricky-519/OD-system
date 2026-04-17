# Integration Readiness Notes

This backend provides a role-based OD & Event Management system with event lifecycle management, student registrations, approval workflows, QR-based attendance tracking, and in-app notifications, designed for easy integration with external systems.

## Base URL and Versioning
- Base URL (local): `http://localhost:5000`
- API version prefix: `/v1`
- Example final endpoint: `/v1/events`

## Authentication
- Auth method: JWT Bearer token.
- Login endpoint: `POST /v1/auth/login`
- Use header on protected endpoints:
  - `Authorization: Bearer <token>`
- JWT payload includes:
  - `userId`
  - `email`
  - `role`

## Architecture Note
All role-based permissions are enforced in the service layer.

## Standard Response Envelope
All endpoints return one of these shapes.

Success:
```json
{
  "success": true,
  "data": {},
  "meta": {},
  "requestId": "string"
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": null
  },
  "requestId": "string"
}
```

## Role Requirements (Implemented)
- `student`: register/cancel/delete own registrations, list own registrations.
- `teacher|admin`: create/update/cancel/delete events, approvals actions, attendance scanning.
- `student|teacher|admin`: list notifications and manage own notifications.

## Registration Status Enum (Exact)
Use these exact values in client logic:
- `Pending`
- `PendingProof`
- `ProofSubmitted`
- `Approved`
- `AttendanceProofSubmitted`
- `Attended`
- `NotAttended`
- `Rejected`
- `Cancelled`

## Structured QR Payload (Exact)
Attendance scan-qr expects this structured object:
```json
{
  "registrationId": "uuid",
  "eventId": "uuid",
  "attendanceCode": "1234"
}
```

## Attendance Flow
1. Student registers for event.
2. Teacher/Admin approves registration.
3. Backend generates:
  - `attendanceCode` (4-digit)
  - `qr_code_payload_json`
4. Student presents QR or code.
5. Teacher/Admin scans via:
  - `POST /v1/attendance/scan-qr`
  - `POST /v1/attendance/scan-code`
6. Backend validates:
  - role must be teacher/admin
  - registration status must be Approved
7. Registration marked as Attended.

Attendance can only be marked when registration status = Approved.

## Common Error Codes
- `UNAUTHORIZED`
- `FORBIDDEN`
- `VALIDATION_ERROR`
- `INVALID_STATUS`
- `INVALID_STATUS_TRANSITION`
- `NOT_FOUND`
- `DUPLICATE_REGISTRATION`
- `QR_PAYLOAD_MISMATCH`

## external_id Mapping Notes
`external_id` is a nullable integration mapping key for external systems.

### users.external_id
- Purpose: map a backend user row to an upstream user id from another system.
- Behavior:
  - nullable
  - unique when present
- Recommendation:
  - store upstream immutable id (not email) to avoid drift.

### events.external_id
- Purpose: map event rows to external LMS/ERP/event ids.
- Behavior:
  - nullable
  - unique when present
- Current implementation notes:
  - event create/update accepts `external_id`.
  - `is_external` is derived from whether `external_id` is present.
  - registration/approval workflows use `is_external` to select status flow.

## Integration Checklist
1. Authenticate and cache JWT access token.
2. Always include `Authorization` on protected endpoints.
3. Parse response by `success` first, then read `data` or `error`.
4. Persist `requestId` in logs for backend troubleshooting.
5. Use exact registration statuses and QR payload structure defined above.
6. Provide and maintain `external_id` mappings for cross-system sync.
