# Admin Management Panel

A Persian-first, RTL administration dashboard built with Next.js, React, TypeScript, and a modular UI foundation.

## Current foundation

- Responsive RTL dashboard shell
- Persian typography and purple design tokens
- Overview metric cards
- Revenue trend visualization
- User distribution visualization
- Recent activity table
- System health summary
- Sidebar navigation and mobile navigation
- TypeScript strict mode

> The current dashboard uses representative demo data. Authentication, persistence, authorization, and live metrics are not implemented yet.

## Requirements

- Node.js 20.9+
- npm 10+

## Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Validation

```bash
npm run typecheck
npm run build
```

## Planned architecture

1. Application shell and design system
2. Authentication and session management
3. RBAC (role-based access control)
4. User and organization management
5. Operational modules and audit trail
6. Reporting and analytics
7. Settings, integrations, and observability

## Security baseline

- Never commit secrets or environment files.
- Enforce authorization on the server for every protected operation.
- Validate and normalize all untrusted input.
- Record security-sensitive actions in an append-only audit log.
- Use least-privilege access for service credentials.

## License

Private project. All rights reserved.