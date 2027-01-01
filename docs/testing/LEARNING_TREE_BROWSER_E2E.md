# Learning Tree Browser E2E

This browser workflow runs on pull requests only when a dedicated isolated Preview environment has been configured. It does not deploy the application or run database migrations. Current browser tests are read-only smoke tests; full live-sync verification requires a separately controlled Preview-only mutation.

## Required GitHub configuration

Create a GitHub Actions environment named `learning-tree-preview`. Configure at least one trusted required reviewer on this environment so a maintainer must approve release of the dedicated Preview test credentials.

Add these **repository-level Actions variables**:

- `LEARNING_E2E_PREVIEW_ENABLED=true`: enables the job. It must remain disabled until the protected environment and all Preview settings are ready.
- `LEARNING_E2E_ALLOWED_HOST`: the exact Preview hostname only, without scheme, port, path or trailing slash (for example, the hostname assigned to the isolated Preview deployment).

The gate is repository-level because GitHub evaluates a job-level `if` before the environment is attached. The workflow also refuses fork-originated pull requests, so Preview credentials are not released to code from an external repository.

Add these **environment-level variables** to `learning-tree-preview`:

- `LEARNING_E2E_BASE_URL`: the exact HTTPS origin of the isolated, non-production Preview (no credentials, path, query or fragment).

Add these **environment-level secrets** using dedicated test accounts in the isolated Preview Supabase project:

- `LEARNING_E2E_MANAGER_EMAIL`
- `LEARNING_E2E_MANAGER_PASSWORD`
- `LEARNING_E2E_STUDENT_CODE`
- `LEARNING_E2E_STUDENT_PASSWORD`

Do not reuse production credentials or paste passwords into workflow inputs or chat. Do not configure production credentials in this environment.

## Credential and target protections

- The browser job runs only for same-repository pull requests and only after the repository-level gate is enabled.
- A required environment reviewer must approve the job before protected environment secrets are released.
- The configured Preview hostname must exactly match `LEARNING_E2E_ALLOWED_HOST`.
- Production hostname, non-HTTPS URLs, URL-embedded credentials, paths, query strings and fragments are rejected.
- Checkout credentials are not persisted.
- npm lifecycle scripts are disabled during dependency installation because tests run against the remote Preview and do not need to build the PR application inside the credentialed job.

Until the repository gate is set to `true` and the environment is configured, the browser job is intentionally skipped. Do not enable the gate before all variables, secrets, Preview isolation and required reviewers are verified.

## Run

After configuring the repository variables and protected environment, open a same-repository PR. The Learning tree browser E2E workflow will start automatically. A required environment reviewer must approve the job before the protected environment secrets are released.

## Coverage and limitations

- Manager authentication and access to the Learning Management workspace.
- Collection library visibility.
- Student authentication and assigned learning page visibility.
- Establishment of the Supabase Realtime WebSocket from the student learning page.
- Acknowledgement (`phx_reply` with `status=ok`) of the Realtime channel join; a raw WebSocket upgrade alone is not treated as a successful subscription.

These are browser smoke tests. A WebSocket connection is not proof that a Postgres change event was delivered or that the UI refreshed without manual reload. Full live synchronization verification still requires a controlled mutation in the isolated Preview, followed by an assertion in a second browser session. Do not run such a mutation against Production.
