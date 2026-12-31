# Learning Tree Browser E2E

This browser workflow runs on pull requests only when a dedicated isolated Preview environment has been configured. It does not deploy the application, run database migrations, or intentionally mutate learning-tree data.

## Required GitHub configuration

Create a GitHub Actions environment named `learning-tree-preview`. Configure required reviewers on this environment so a trusted maintainer must approve release of the test credentials before browser tests run against the Preview.

Add this **repository-level Actions variable** to control whether the job is enabled:

- `LEARNING_E2E_PREVIEW_ENABLED=true`

The gate is repository-level because GitHub evaluates a job-level `if` before the environment is attached to the runner. Environment-level variables are not available at that point.

Add this **environment-level variable** to `learning-tree-preview`:

- `LEARNING_E2E_BASE_URL`: HTTPS URL of the isolated, non-production Preview deployment.

Add these **environment-level secrets** using dedicated test accounts in the isolated Preview Supabase project:

- `LEARNING_E2E_MANAGER_EMAIL`
- `LEARNING_E2E_MANAGER_PASSWORD`
- `LEARNING_E2E_STUDENT_CODE`
- `LEARNING_E2E_STUDENT_PASSWORD`

Do not reuse production credentials or paste passwords into workflow inputs or chat. Do not configure production credentials in this environment.

Until the repository variable is set to `true`, the browser job is intentionally skipped. Once enabled, the job validates the environment-scoped Preview URL, rejects the known production Worker hostname, and refuses non-HTTPS targets.

## Run

After configuring the repository variable and protected environment, open PR #280. The Learning tree browser E2E workflow will start automatically. A required environment reviewer must approve the job before the protected environment secrets are released.

## Coverage and limitations

- Manager authentication and access to the Learning Management workspace.
- Collection library visibility.
- Student authentication and assigned learning page visibility.
- Establishment of the Supabase Realtime WebSocket from the student learning page.
- Acknowledgement (`phx_reply` with `status=ok`) of the Realtime channel join; a raw WebSocket upgrade alone is not treated as a successful subscription.

These are browser smoke tests. A WebSocket connection is not proof that a Postgres change event was delivered or that the UI refreshed without manual reload. Full live synchronization verification still requires a controlled mutation in the isolated Preview database, followed by an assertion in a second browser session. Do not run such a mutation against production.
