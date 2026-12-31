# Learning Tree Browser E2E

This workflow is deliberately manual and must target an isolated Preview deployment. It does not deploy the application, run database migrations, or write learning-tree data.

## Required GitHub Actions configuration

Add these repository Actions secrets using dedicated test accounts in the isolated Preview Supabase project:

- `LEARNING_E2E_MANAGER_EMAIL`
- `LEARNING_E2E_MANAGER_PASSWORD`
- `LEARNING_E2E_STUDENT_CODE`
- `LEARNING_E2E_STUDENT_PASSWORD`

Do not reuse production credentials or paste passwords into workflow inputs or chat.

## Run

Open Actions → Learning tree browser E2E → Run workflow. Supply the HTTPS Preview URL. The workflow rejects the known production Worker hostname and refuses non-HTTPS targets.

## Coverage and limitations

- Manager authentication and access to the Learning Management workspace.
- Collection library visibility.
- Student authentication and assigned learning page visibility.
- Establishment of the Supabase Realtime WebSocket from the student learning page.

These are browser smoke tests. A WebSocket connection is not proof that a Postgres change event was delivered or that the UI refreshed without manual reload. Full live synchronization verification still requires a controlled mutation in the isolated Preview database, followed by an assertion in a second browser session. Do not run such a mutation against production.
