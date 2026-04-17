-- ✅ 1. Insert users
INSERT INTO users (external_id, email, password_hash, role, full_name, profile_json)
VALUES
  ('student-ext-001', 'student1@example.com', '$2b$10$examplehashedpassword.student', 'student', 'Sample Student', '{"year":"3","department":"CSE"}'),
  ('teacher-ext-001', 'teacher1@example.com', '$2b$10$examplehashedpassword.teacher', 'teacher', 'Sample Teacher', '{"department":"CSE"}'),
  ('admin-ext-001', 'admin1@example.com', '$2b$10$examplehashedpassword.admin', 'admin', 'Sample Admin', '{"scope":"campus"}')
ON CONFLICT (email) DO UPDATE
SET
  external_id = EXCLUDED.external_id,
  role = EXCLUDED.role,
  full_name = EXCLUDED.full_name,
  profile_json = EXCLUDED.profile_json;

-- ✅ 2. Insert events
INSERT INTO events (external_id, title, description, date, status, is_external, created_by_id)
VALUES
  (
    'event-ext-001',
    'Campus Tech Talk',
    'Non-external event requiring normal approval flow.',
    NOW() + INTERVAL '7 days',
    'published',
    FALSE,
    (SELECT id FROM users WHERE email = 'teacher1@example.com')
  ),
  (
    'event-ext-002',
    'Industry Visit',
    'External event requiring proof-based workflow.',
    NOW() + INTERVAL '10 days',
    'published',
    TRUE,
    (SELECT id FROM users WHERE email = 'teacher1@example.com')
  )
ON CONFLICT (external_id) DO UPDATE
SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  date = EXCLUDED.date,
  status = EXCLUDED.status,
  is_external = EXCLUDED.is_external,
  created_by_id = EXCLUDED.created_by_id;

-- ✅ 3. Insert registrations
INSERT INTO registrations (
  event_id,
  student_id,
  status,
  registration_proof_value,
  attendance_proof_value
)
SELECT
  e.id,
  u.id,
  CASE
    WHEN e.external_id = 'event-ext-002' THEN 'PendingProof'::registration_status
    ELSE 'Pending'::registration_status
  END,
  NULL,
  NULL
FROM events e
JOIN users u ON u.email = 'student1@example.com'
ON CONFLICT (event_id, student_id) DO UPDATE
SET status = EXCLUDED.status;

-- ✅ 4. Insert notification
INSERT INTO notifications (recipient_id, type, title, message, payload_json)
SELECT
  u.id,
  'seed',
  'Welcome to OD System',
  'Your sample account and registrations are ready.',
  jsonb_build_object('source', 'seed.sql')
FROM users u
WHERE u.email = 'student1@example.com'
AND NOT EXISTS (
  SELECT 1 FROM notifications n
  WHERE n.recipient_id = u.id AND n.type = 'seed'
);