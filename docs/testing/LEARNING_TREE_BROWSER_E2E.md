# Learning Tree Browser E2E

This browser workflow runs on pull requests only when a dedicated isolated Preview environment has been configured. It does not deploy the application, run database migrations, or intentionally mutate learning-tree data.

## Required GitHub configuration

Create a GitHub Actions environment named `learning-tree-preview`. Configure required reviewers on this environment so a trusted maintainer must approve release of the test credentials before browser tests run against the Preview.

Add this environment variable:

- `LEARNING_E2E_BASE_URL`: HTTPS URL of the isolated, non-production Preview deployment.

Add these environment secrets using dedicated test accounts in the isolated Preview Supabase project:

- `LEARNING_E2E_MANAGER_EMAIL`
- `LEARNING_E2E_MANAGER_PASSWORD`
- `LEARNING_E2E_STUDENT_CODE`
- `LEARNING_E2E_STUDENT_PASSWORD`

Do not reuse production credentials or paste passwords into workflow inputs or chat. Do not configure production credentials in this environment.

Until `LEARNING_E2E_BASE_URL` exists, the browser job is intentionally skipped. The workflow rejects the known production Worker hostname and refuses non-HTTPS targets.

## Run

After configuring the environment, open PR #280. The Learning tree browser E2E workflow will start automatically. A required environment reviewer must approve the job before the protected environment secrets are released.

## Coverage and limitations

- Manager authentication and access to the Learning Management workspace.
- Collection library visibility.
- Student authentication and assigned learning page visibility.
- Establishment of the Supabase Realtime WebSocket from the student learning page.

These are browser smoke tests. A WebSocket connection is not proof that a Postgres change event was delivered or that the UI refreshed without manual reload. Full live synchronization verification still requires a controlled mutation in the isolated Preview database, followed by an assertion in a second browser session. Do not run such a mutation against production.
