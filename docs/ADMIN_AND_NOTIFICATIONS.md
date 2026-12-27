# CodeArena — Admin Dashboard & Student Notification Centre (Stage 14)

## 1. Routes

### Admin Console Routes (Requires `role = ADMIN`)
- `/admin` — Overview (live platform statistics, recent registrations, recent submissions, popular subjects/problems, recent announcements)
- `/admin/problems` — Problem Management (search, filters, create/edit/publish problems, sample & hidden test case editor)
- `/admin/subjects` — Subject Management (create, edit, activate/deactivate, Coming Soon toggle, publish)
- `/admin/users` — User Management (search, status filter, inspect XP/rank/submissions, activate/deactivate accounts)
- `/admin/submissions` — Submissions (paginated search by username/subject/language/verdict, inspect submitted source code)
- `/admin/notifications` — Notification Stats & Targeted Notification Dispatch
- `/admin/announcements` — Announcement Management (draft, edit, publish, unpublish, archive)
- `/admin/settings` — Admin Session Info, Provisioning Guide & Audit Logs

### Student Notification Centre Routes (Requires Authenticated User)
- Navbar Bell (`NotificationBell` + `NotificationDropdown`) — Unread badge count, quick dropdown, mark-as-read, mark-all-as-read
- `/notifications` — Full paginated Notification Centre (`All`, `Unread`, `Read` filters)

---

## 2. Database Migrations

Existing baseline migrations `V1`–`V5` remain untouched. Subsequent migrations applied in order (`V1` through `V7`) are:
- `backend/src/main/resources/db/migration/V6__remove_verification_dummy_students.sql`:
  - Removes temporary verification student accounts (`verify_1797066394` and `fe_int_1797066907`) from `user_problem_solves`, `submissions`, and `users`
- `backend/src/main/resources/db/migration/V7__stage14_admin_notifications_announcements.sql`:
  - Alters `subjects`: `is_coming_soon`, `is_published`, `updated_at`
  - Alters `problems`: `explanation`, `display_order`, `updated_at`
  - Creates `announcements`
  - Creates `notifications` (with `UNIQUE (user_id, event_key)` deduplication constraint)
  - Creates `admin_audit_logs`

---

## 3. Safe Admin Account Provisioning & Revocation

Public registration (`POST /api/auth/register`) **always** assigns `STUDENT`. There is no public admin registration endpoint and no domain-based auto-promotion.

### Creating the First `ADMIN` Account Safely
1. Register your owner account normally through the CodeArena Sign Up page (with a strong password).
2. Connect to your MySQL / TiDB Cloud database (`codearena_db`) and run a parameterized update targeting only your exact registered email:
   ```sql
   UPDATE users
   SET role = 'ADMIN'
   WHERE LOWER(email) = LOWER(:ownerEmail)
     AND is_active = TRUE;
   ```
3. Verify only the intended owner account has `ADMIN`:
   ```sql
   SELECT id, username, email, role, is_active
   FROM users
   WHERE role = 'ADMIN';
   ```
4. Sign out and sign back in on the frontend so the client profile reflects `role: "ADMIN"`.

### Revoking Admin Access Safely
To demote an admin back to a normal student account:
```sql
UPDATE users
SET role = 'STUDENT'
WHERE LOWER(email) = LOWER(:targetEmail);
```
Because `JwtAuthenticationFilter` reads the user's current `role` and `is_active` state from the database on every authenticated request, revoking `ADMIN` in the database takes effect immediately even for previously issued JWT tokens.

---

## 4. API Endpoints

### Student Notification Endpoints (`/api/notifications`)
- `GET /api/notifications?filter=all|unread|read&page=0&size=15`
- `GET /api/notifications/unread-count`
- `PATCH /api/notifications/{id}/read`
- `PATCH /api/notifications/read-all`

### Admin Endpoints (`/api/admin/**` — Requires `ROLE_ADMIN`)
- `GET /api/admin/dashboard`
- `GET /api/admin/subjects`
- `POST /api/admin/subjects`
- `PUT /api/admin/subjects/{id}`
- `PATCH /api/admin/subjects/{id}/status`
- `GET /api/admin/problems`
- `GET /api/admin/problems/{id}`
- `POST /api/admin/problems`
- `PUT /api/admin/problems/{id}`
- `PATCH /api/admin/problems/{id}/publish`
- `POST /api/admin/problems/{id}/test-cases`
- `PUT /api/admin/problems/{id}/test-cases/{testCaseId}`
- `DELETE /api/admin/problems/{id}/test-cases/{testCaseId}`
- `GET /api/admin/users`
- `GET /api/admin/users/{id}`
- `PATCH /api/admin/users/{id}/status`
- `GET /api/admin/submissions`
- `GET /api/admin/submissions/{id}`
- `GET /api/admin/announcements`
- `POST /api/admin/announcements`
- `PUT /api/admin/announcements/{id}`
- `PATCH /api/admin/announcements/{id}/publish`
- `PATCH /api/admin/announcements/{id}/unpublish`
- `PATCH /api/admin/announcements/{id}/archive`
- `GET /api/admin/notifications`
- `POST /api/admin/notifications`
- `GET /api/admin/audit-logs`

---

## 5. Notification Workflow & Security Architecture

- **Automatic Notifications**:
  - Publishing a problem (`draft -> published`) transactionally creates `"New Problem Available!"` notifications for active students (`event_key = problem-published:<id>`).
  - Publishing a subject (active, published, not Coming Soon) creates `"New Subject Available!"` notifications (`event_key = subject-published:<id>`).
  - Publishing an announcement creates `"CodeArena Announcement: <title>"` notifications for the selected audience (`event_key = announcement-published:<id>`). Unpublishing or archiving preserves existing student notification history.
  - Database unique constraint `uq_notifications_user_event (user_id, event_key)` and pre-insert checks guarantee zero duplicate notifications on retries.
- **Security Controls**:
  - `SecurityConfig` enforces `.requestMatchers("/api/admin/**").hasRole("ADMIN")` and `@EnableMethodSecurity`, backed by `@PreAuthorize("hasRole('ADMIN')")` on every admin controller.
  - `JwtAuthenticationFilter` loads `role` and `is_active` from the database on every request (spoofed JWT claims or frontend role flags are ignored).
  - Student notification endpoints filter strictly by authenticated `user.id`, preventing cross-user reads or read-state tampering.
  - Hidden test cases (`is_sample = false`) remain isolated to admin endpoints and server-side evaluation; student problem APIs never return hidden inputs or expected outputs.
  - Admin user endpoints never return password hashes or JWT tokens, and block self-deactivation or deactivating the last active admin.
  - Sensitive admin actions are recorded in `admin_audit_logs` without storing secrets.

---

## 6. Local Testing Instructions

Run all automated tests locally without connecting to production TiDB:

```powershell
cd backend
.\mvnw.cmd test "-Dtest=!CodearenaBackendApplicationTests"
```

```powershell
cd frontend
npm.cmd run test:unit
npm.cmd run test:e2e
npm.cmd run lint
npm.cmd run build
```
