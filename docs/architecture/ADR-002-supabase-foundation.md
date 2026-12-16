# ADR-002: Supabase backend foundation

- Status: Accepted
- Date: 2026-12-17
- Project: Nova Admin Panel
- Region: eu-central-1 (Frankfurt)

## Decision

Use an independent Supabase project named **Nova Admin Panel** for PostgreSQL and Supabase Auth. The existing **StudyHub** Supabase project is unrelated and must not be used by this application.

The application uses @supabase/ssr with the Next.js 16 proxy.ts convention. Browser sessions are cookie-based; the proxy refreshes and validates claims, while database Row Level Security remains the actual data boundary.

## Database foundation

The initial migration creates:

- profiles: one-to-one profile records for auth.users, synchronized on user creation/email changes.
- app_roles, app_permissions, app_role_permissions, app_user_roles: server-enforced RBAC catalog and assignments.
- audit_logs: append-only audit records intended for trusted server-side writes.

RLS is enabled on all six tables. Users cannot insert or change role assignments through the client. Profile updates are limited to display_name and avatar_url. Authorization data is never read from user-editable Auth metadata.

## Initial access

No user is seeded or automatically promoted. The first owner is created through the Supabase Dashboard and assigned super_admin using the documented SQL bootstrap procedure. The application has no public sign-up screen. Before public deployment, provider-side sign-up restrictions must also be reviewed and disabled in Supabase Auth settings.

## Boundaries

- The publishable key is the only key allowed in browser-facing configuration.
- Service-role and secret keys must remain server-only and are not configured in this repository.
- Current dashboard, user, and role page content remains demonstration data until each module receives server-side data access and permission checks.
- No production host is configured yet. GitHub Pages is not supported for this server-rendered application.
- No paid infrastructure was added by this decision.
