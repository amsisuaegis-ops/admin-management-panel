# Production release gate

This checklist describes the release state of the administration panel as of 2026-12-19. A successful build and deployment prove that the application artifact was built and published; they do not prove that production database migrations, authenticated workflows, role-specific authorization, or every module are operational.

## 1. Current source and deployment state

- Main commit: `1396262b0cbb285d7e7d5f9981285d06a32a6365`.
- PRs #78, #79, #81, #82, #86, #89, #90, #91 and #92 are merged.
- PR #86 integrated the audit activity browser, enrollment-request workflow and route-authorization tests.
- Post-merge quality workflow run #50468466236: successful.
- Post-merge Cloudflare deployment workflow run #50468466202: successful.
- Latest verified Cloudflare Worker version: 108, serving 100% traffic.
- Worker URL: https://nova-admin-management-panel.amsisu-aegis.workers.dev/
- Public unauthenticated HTTP checks did not establish authenticated application functionality. A role-based browser smoke test is still required.

Do not infer database readiness from the deployed application version. Do not merge a change or trigger a deployment without explicit approval when it can affect production.

## 2. Production database migration gate

The following migrations are present in the repository but were not recorded as applied in the production Supabase migration history at the last read-only verification:

1. `20261219051000_announcements_created_by_index.sql` — PR #81.
2. `20261219052000_audit_core_mutation_triggers.sql` — PR #82.
3. `20261219083000_enrollment_request_management.sql` — PR #86.

The audit trigger migration must precede the enrollment-request migration because the latter attaches `private.audit_row_change()` to the enrollment table.

Before applying any production DDL:

1. Verify a recent recoverable backup and record its timestamp.
2. Use a non-production database for migration rehearsal. Do not create a paid Supabase branch unless cost is explicitly approved.
3. Review the exact SQL and confirm the target project ref: `juxbfcwwxcnewagecbfg`.
4. Confirm migration order and inspect the expected schema, grants, RLS policies, triggers and function ownership.
5. Obtain explicit approval for production database changes.
6. Apply the migrations in timestamp order and verify the migration ledger and resulting schema.

No production migration should be run as part of this checklist.

## 3. Read-only schema preflight

Run against the intended project and confirm all expected values:

```sql
select jsonb_build_object(
  'announcements_table', to_regclass('public.announcements') is not null,
  'audit_logs_table', to_regclass('public.audit_logs') is not null,
  'audit_trigger_function', to_regprocedure('private.audit_row_change()') is not null,
  'enrollment_requests_table', to_regclass('public.enrollment_requests') is not null,
  'review_rpc', to_regprocedure('public.review_enrollment_request(uuid,text)') is not null,
  'conversion_rpc', to_regprocedure('public.convert_enrollment_request(uuid)') is not null,
  'class_enrollment_rpc', to_regprocedure('public.enroll_student_in_class(uuid,uuid)') is not null
);
```

Also inspect `supabase_migrations.schema_migrations` and verify the three versions above. Table existence alone does not prove that RLS, grants, triggers or function permissions are correct.

## 4. Authenticated smoke tests

Use dedicated test accounts and synthetic records. Never use real student records for destructive tests.

- Unauthenticated visitor: protected routes, server actions and RPCs reject access.
- Support/read-only role: can read only the permitted requests and cannot create, edit, review or convert.
- Intake role: can create requests but cannot perform review transitions without the update permission.
- Reviewer: can edit and review but cannot convert without `students.create`.
- Authorized manager: can accept a request and convert it to a student.
- Class capacity: a full class causes conversion to fail atomically; no orphan student or converted request remains.
- State machine: permitted transitions succeed; invalid transitions and direct writes to protected review fields fail.
- Audit: successful mutations create records with action, resource and changed field names only; personal values and free-form notes are absent.
- Role boundaries: users without `audit.read` cannot access `/activity`; users without the relevant enrollment permission cannot access enrollment workflows.

After tests, clean up synthetic records only through the approved test-environment process.

## 5. Application gaps to close

- Enrollment request listing currently loads at most 200 records and filters that set client-side. Implement server-side search, filtering and pagination before treating it as a high-volume operational module.
- Permission-aware sidebar filtering was added in PR #89 using `has_permission`; verify it with authenticated roles. Route/server authorization remains the actual security boundary.
- Users and roles are not yet full operational management workflows; some controls are intentionally read-only or disabled.
- Dashboard totals for core entities are queried from Supabase, but exercise-definition count is not completion progress and financial/payment metrics remain placeholders.
- Pricing, finance, reminders, banners, Telegram, reports, settings, projects, orders and module tools still need real end-to-end workflows.
- Mobile modal, scroll-lock and numeric-picker refinements were deployed in PR #91; daily progress-ring UI was deployed in PR #92. Physical-device testing and authenticated end-to-end/live database integration coverage remain incomplete.

## 6. Security and operations

- Enable Supabase leaked-password protection in Authentication → Settings → Password Security. This dashboard setting is not changed by repository migrations.
- Review Edge Function authentication, rate limiting and logs; do not infer safety from a green build.
- Verify session expiry, role-specific route access, server-side permission checks and RLS.
- Confirm monitoring, error reporting, backup/restore ownership and incident response.
- Keep all secret keys out of Git and browser-exposed variables.

## 7. Rollback and recovery

Do not automatically reverse database migrations after application deployment. Stop affected writes, capture logs and assess whether data has been written. Prefer a forward corrective migration when data or schema dependencies exist. Restore from backup only under the database owner's recovery decision.

## 8. Verified state and release decision

At the last verification on 2026-12-19:

- Main CI and the Cloudflare deployment workflow succeeded.
- Cloudflare reports the latest Worker version at 100% traffic.
- Production Supabase migration history did not include migrations #81, #82 or #86.
- `public.audit_logs` existed, while `private.audit_row_change()` and `public.enrollment_requests` were not found.
- No production migration or production data mutation was performed.
- Authenticated browser smoke tests have not been completed.

**Release decision:** the application artifact is deployed, but the audit-trigger and enrollment-request features are not production-operational until the ordered migrations and role-based smoke tests pass. The wider panel is not feature-complete while the modules listed above remain partial or sample-backed.
