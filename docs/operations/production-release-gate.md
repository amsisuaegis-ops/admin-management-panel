# Production release gate

This checklist is the operational gate for promoting the current administration-panel work. A green GitHub Actions run proves the application can be linted, type-checked and built; it does not prove that Supabase migrations have been applied or that authenticated workflows work against production data.

## 1. Merge order

Do not merge the stacked pull requests out of order.

- PR #78: private-sitemap protection. Merge this before PR #80 because both change `proxy.ts`; then refresh/rebase PR #80 and resolve any overlap against the updated base.
- PR #79, then PR #80: UI baseline followed by route-authorization test coverage.
- PR #81: supporting index for `announcements.created_by`; independent of the application feature chains.
- PR #82, then PR #83, then PR #84: audit trigger foundation, activity browser, then enrollment-request workflow.

Before each merge, refresh the PR and confirm the head SHA, mergeability, required checks and changed-file scope. Re-check the stacked PR bases after each upstream merge; a previously green check does not validate a newly rebased commit. Resolve any conflict against the latest base. This checklist does not authorize merging or deployment.

## 2. Database backup and migration gate

Before applying any production DDL:

1. Confirm a recent recoverable Supabase backup exists and record its timestamp.
2. Apply and verify migrations in a non-production Supabase project first.
3. Review the exact SQL diff and confirm the target project ref.
4. Schedule a maintenance window and ensure a database owner is available.
5. Apply migrations in timestamp order. The relevant new migrations are:
   - `20261219051000_announcements_created_by_index.sql` (PR #81)
   - `20261219052000_audit_core_mutation_triggers.sql` (PR #82)
   - `20261219083000_enrollment_request_management.sql` (PR #84)
6. Confirm the Supabase migration history contains the expected versions before deploying application code that depends on them.

The audit trigger migration must precede the enrollment-request migration because the latter attaches `private.audit_row_change()` to the new table. PR #83 also depends on the audit foundation.

## 3. Read-only preflight SQL

Run this query against the intended project before application deployment. All expected values must be true:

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

Also inspect `supabase_migrations.schema_migrations` and confirm the three migration versions above are recorded. Do not treat the existence of a table alone as proof that its RLS policies and grants are correct.

## 4. Authenticated smoke tests

Use dedicated test accounts with known roles; never test destructive flows using real student records.

- Read-only support role: can view requests but cannot create, edit, review or convert them.
- Intake role: can create requests; cannot change review state unless it also has the update permission.
- Reviewer role: can review and edit requests, but cannot convert without `students.create`.
- Authorized manager: can accept a request and convert it; if a class is selected, class enrollment must succeed atomically.
- Capacity failure: a full class must cause conversion to fail without leaving a student record or a converted request.
- State machine: verify allowed transitions and reject invalid transitions, including attempts to directly update protected review fields.
- Audit: verify successful mutations create audit records containing action/resource/changed field names only, never personal values or free-form notes.
- Unauthenticated request: all server actions and RPCs must reject it.

Use synthetic data and clean it up only through the approved test-environment process.

## 5. Application and security checks

Before public release:

- Confirm the production build and Cloudflare OpenNext build pass on the final merge commit.
- Verify authentication, session expiry, server-side permission checks and RLS using each test role.
- Verify that private routes and metadata endpoints are not exposed to crawlers.
- Enable Supabase leaked-password protection in Authentication → Settings → Password Security. This is a dashboard setting and is not changed by the repository migrations.
- Review Edge Function rate limiting and authentication logs; do not infer safety from a successful build.
- Confirm monitoring, backup restore procedure, error reporting and incident ownership.

## 6. Rollback and recovery

Do not automatically reverse database migrations after application deployment. First stop writes to affected workflows, capture relevant logs, and assess whether new data has been written. Prefer a forward corrective migration when data or schema dependencies exist. Restore from backup only under the database owner's recovery decision.

## Current verified state (2026-12-19)

- PR #84 application CI passed dependency security audit, ESLint, TypeScript, Next production build and Cloudflare OpenNext build.
- The production Supabase migration history currently ends at the announcements-management migration. The #81, #82 and #84 migrations are not recorded there.
- A read-only catalog check found `public.audit_logs`, but did not find `private.audit_row_change()` or `public.enrollment_requests`.
- Therefore the activity audit triggers and enrollment-request workflow are not production-ready until the ordered migrations and authenticated smoke tests above have passed.
- No production migration, merge or deployment is performed by this checklist.
