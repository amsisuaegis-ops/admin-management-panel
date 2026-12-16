# ADR-001: Server runtime and backend boundary

- Status: Accepted for the application architecture; hosting and data-provider choices remain open.
- Date: 2026-12-17

## Context

The application is an administrative panel. Its planned capabilities require server-side authentication, authorization, protected data access, and eventually API endpoints. A static export cannot provide those server capabilities. The previous GitHub Pages deployment also failed because Pages was not enabled/available for this private repository.

## Decision

1. Use the standard Next.js server runtime; do not use `output: "export"` or a Pages-specific `basePath` in the application configuration.
2. Treat all existing dashboard, user, and role data as demonstration data until backed by a persistent data source.
3. Enforce authentication and authorization on the server for every protected operation. Hiding UI controls is not an authorization boundary.
4. Keep the database and identity-provider choice open until deployment region, account access, pricing, backups, and operational constraints are evaluated.
5. Prefer PostgreSQL as the relational data model target. The concrete provider and data-access library must be selected before adding migrations or credentials.
6. Keep secrets in the hosting provider's environment configuration. Never commit real credentials or service-role keys.
7. Do not deploy or create paid resources as part of this architecture change.

## Consequences

- Next.js can later host Route Handlers and server-only modules.
- GitHub Pages is no longer a valid deployment target for the intended production application.
- A server-capable host is required. Render previously requested billing information; no paid resource was created.
- Authentication, database schema, RBAC policies, audit logging, backups, and operational monitoring remain unimplemented.
- A committed dependency lockfile is still required before CI can use fully reproducible `npm ci` installs.

## Security requirements for the backend phase

- Deny by default; grant least privilege.
- Verify identity and permission in server-side code on every request.
- Never trust role or user identifiers supplied by the browser without server-side verification.
- Validate and normalize all external input.
- Record privileged mutations in an audit trail.
- Use secure, HTTP-only, same-site cookies for browser sessions where applicable.
- Add negative tests proving that unauthorized users cannot access protected operations.
