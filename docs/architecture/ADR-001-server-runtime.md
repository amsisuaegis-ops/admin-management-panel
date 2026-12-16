# ADR-001: Server runtime and backend boundary

- Status: Accepted; the database-provider decision is superseded by ADR-002. Hosting remains open.
- Date: 2026-12-17

## Context

The application is an administrative panel. Its planned capabilities require server-side authentication, authorization, protected data access, and eventually API endpoints. A static export cannot provide those server capabilities. The previous GitHub Pages deployment also failed because Pages was not enabled/available for this private repository.

## Decision

1. Use the standard Next.js server runtime; do not use `output: "export"` or a Pages-specific `basePath` in the application configuration.
2. Treat all existing dashboard, user, and role data as demonstration data until backed by a persistent data source.
3. Enforce authentication and authorization on the server for every protected operation. Hiding UI controls is not an authorization boundary.
4. Use Supabase as the PostgreSQL and Auth provider, as recorded in ADR-002.
5. Keep hosting separate from database selection and evaluate it against region, cost, backups, and operational constraints.
6. Keep secrets in the hosting provider's environment configuration. Never commit real credentials or service-role keys.
7. Do not deploy or create paid resources as part of this architecture change.

## Consequences

- Next.js can later host Route Handlers and server-only modules.
- GitHub Pages is no longer a valid deployment target for the intended production application.
- A server-capable host is required. Render previously requested billing information; no paid resource was created.
- Base Supabase Auth integration, schema, RLS, and RBAC foundations are implemented by ADR-002. Module CRUD, audit-event writers, backups configuration, and operational monitoring remain incomplete.
- A committed dependency lockfile is still required before CI can use fully reproducible `npm ci` installs.

## Security requirements for the backend phase

- Deny by default; grant least privilege.
- Verify identity and permission in server-side code on every request.
- Never trust role or user identifiers supplied by the browser without server-side verification.
- Validate and normalize all external input.
- Record privileged mutations in an audit trail.
- Use secure, HTTP-only, same-site cookies for browser sessions where applicable.
- Add negative tests proving that unauthorized users cannot access protected operations.
