# Production readiness and release gate

Last reviewed: 2026-12-19
Repository: `amsisuaegis-ops/admin-management-panel`
Current main commit: `adf968f5835d747b8f306b36dc992aaf78cc8e9f`
Current Cloudflare Worker: https://nova-admin-management-panel.amsisu-aegis.workers.dev/

This document separates source-code completion, CI/build evidence, production deployment, database readiness and authenticated runtime verification. A green build or successful Worker deployment does not prove that database-backed workflows are operational.

## 1. Current release snapshot

### Completed and verified

- PRs #78 (private sitemap protection), #79 (UI baseline and working controls), #81 (announcements.created_by index), #82 (audit mutation trigger foundation) and #86 (integrated audit browser, enrollment requests and route authorization) are merged into `main`.
- PR #86 includes the work previously developed in #80, #83 and #84. PR #85 was closed as superseded.
- Main commit after PR #86: `adf968f5835d747b8f306b36dc992aaf78cc8e9f`.
- Post-merge Quality workflow run `50468466236`: success.
- Post-merge Cloudflare deployment workflow run `50468466202`: success.
- Cloudflare deployment ID: `c765769e-d274-4147-8236-395a1bfbf317`.
- Active Cloudflare version: `64b47099-1dd4-450a-ac16-394871ca5035`, serving 100% of traffic.
- The pre-merge PR #86 quality workflow `50467160702` passed all 10 steps, including dependency audit, ESLint, unit tests, TypeScript, Next production build and Cloudflare OpenNext build.

### Not yet verified or completed

- Production Supabase migrations #81, #82 and #84 have not been applied. Read-only catalog checks did not find `private.audit_row_change()` or `public.enrollment_requests`.
- No authenticated end-to-end smoke test has been completed with role-specific accounts. Unauthenticated external checks did not provide a reliable application response; do not treat them as a successful or failed application test.
- Static migration contract tests are not live PostgreSQL/RLS integration tests.
- Enrollment requests are currently capped at 200 records, with search/filtering performed client-side within that set.
- The Activity navigation link is currently static; a user without `audit.read` may see the link even though the route denies access.
- Supabase leaked-password protection is disabled and requires a dashboard setting change.
- PR #16 (live user/role directories) and PR #26 (dashboard UI component stack upgrade) were still open at the last GitHub review. They are not part of the deployed main commit and must be separately reviewed and tested before inclusion. Do not assume either is deployment-ready.

## 2. Focused completion roadmap

Execute in this order. Each phase has an explicit exit criterion.

### Phase A — Repository and release documentation hygiene

1. Keep this checklist aligned with the actual merged state; do not follow the historical stacked-PR merge order below.
2. Review open PR #16 and #26 independently for current head, base, conflicts, CI, scope and security implications.
3. Decide whether each open PR is required for the first operational release. If not required, defer it rather than expanding release scope.
4. Fix the Activity navigation visibility so it reflects the same `audit.read` permission as the route, with a regression test.
5. Decide whether the 200-record enrollment cap is acceptable for the initial scale. If not, implement server-side pagination and search before broad rollout.

Exit criterion: mainline code and release docs accurately describe the shipped feature set; optional UI/user-directory work is either separately approved and merged or explicitly deferred.

### Phase B — Database migration readiness (no-cost preparation first)

The required migration sequence is:

1. `20261219051000_announcements_created_by_index.sql` (PR #81)
2. `20261219052000_audit_core_mutation_triggers.sql` (PR #82)
3. `20261219083000_enrollment_request_management.sql` (PR #84, now included in PR #86)

Before production execution:

- Inspect the exact SQL diff and target project ref.
- Confirm a recoverable backup and record its timestamp.
- Use a free/local or already-available non-production PostgreSQL/Supabase environment for migration rehearsal. Do not create a paid Supabase branch.
- Check migration idempotency, dependencies, grants, RLS policies, trigger behavior, RPC permissions and rollback/recovery notes.
- Confirm migration history and schema preflight after application.

Production migration execution is a separate, high-impact action and requires explicit approval. Do not run it as part of routine code cleanup.

Exit criterion: all three versions are present in the intended database migration history; expected tables, function, RPCs, grants, RLS policies and triggers are verified against the live catalog.

### Phase C — Authenticated workflow validation

Use dedicated synthetic test accounts; do not use real student records for destructive tests.

- Unauthenticated users: protected pages, server actions and RPCs reject access.
- Support/read-only role: can read permitted requests but cannot create, edit, review or convert.
- Intake role: can create requests within its permissions.
- Reviewer role: can edit/review only when granted the relevant permissions; cannot convert without `students.create`.
- Authorized manager: can approve and convert; optional class enrollment succeeds atomically.
- Capacity/state-machine tests: full class and invalid transitions fail without partial student/request changes.
- Audit tests: expected audit records are written; personal values and free-form notes are not stored in audit metadata.
- Route tests: `/activity` requires `audit.read`; all other protected routes match their intended permission.
- Session tests: expiry, logout, revoked/insufficient permissions and direct URL access behave correctly.

Exit criterion: recorded pass/fail evidence for each role and workflow, with no unresolved authorization or data-integrity defect.

### Phase D — Security and operational controls

- Enable Supabase leaked-password protection in Authentication → Settings → Password Security.
- Review Edge Function token validation, rate limiting and 401/410 logs; determine attribution before changing controls.
- Confirm backups, restore procedure, monitoring, error reporting and incident ownership.
- Review unused indexes and security advisor findings; do not remove indexes or change privileged RPC grants without workload and permission evidence.
- Verify private routes and metadata endpoints do not leak sensitive information.

Exit criterion: security settings and operational controls are verified and documented.

### Phase E — Final release decision

- Re-run the complete CI suite on the exact release commit.
- Run authenticated smoke tests against the intended environment.
- Verify Cloudflare deployment version and perform a real signed-in browser check of dashboard, Activity and Enrollment Requests.
- Confirm no pending migration or configuration dependency remains.
- Record release owner, date, tested roles, migration versions and rollback/recovery decision.

Exit criterion: every release gate above is green. Only then label the application production-ready.

## 3. Read-only database preflight SQL

Run against the intended project before any production migration. Expected values must be true after the approved migration sequence:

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

Also inspect `supabase_migrations.schema_migrations` and confirm the three migration versions above are recorded. Table existence alone is not proof that RLS policies, grants or triggers are correct.

## 4. Recovery rules

Do not automatically reverse production migrations after application deployment. First stop writes to affected workflows, capture logs and assess whether new data has been written. Prefer a forward corrective migration when schema/data dependencies exist. Restore from backup only under the database owner's recovery decision.

## 5. Change-control boundaries

- Updating source code or documentation on a feature branch does not authorize merge or deployment.
- Merging to `main` triggers the configured automatic Cloudflare deployment workflow; obtain explicit approval before any such merge.
- Production Supabase DDL/data changes require separate explicit approval.
- Do not create paid Supabase branches or other billable resources without explicit cost approval.
- Never request the user's password in chat. Use an approved signed-in browser session for authenticated verification.
