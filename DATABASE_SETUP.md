# PostgreSQL setup

The backend code in this workspace now uses PostgreSQL as its only persistence source. Android and the admin dashboard continue to use the API; neither client connects directly to the database. The production API has not been deployed.

The Neon main branch and a seven-day `schema-work` branch both have the versioned schema applied. The main branch contains the bootstrapped first superadmin; no legacy records have been imported.

## Connection variables

- `DATABASE_URL`: pooled Neon URL used by the running API.
- `DATABASE_URL_UNPOOLED`: direct Neon URL used for migrations and snapshot imports.
- `API_KEY`: server-side API key currently required by non-admin `/api/*` routes.
- `ADMIN_SESSION_SECRET`: random secret of at least 32 bytes used to sign expiring dashboard sessions.
- `BREVO_API_KEY`: server-side email provider key used for admin verification and account deletion notices.
- `BREVO_SENDER_EMAIL`: verified sender address configured in Brevo.
- `PAYSTACK_SECRET_KEY`: optional payment integration key. Payment endpoints return `503` when it is not configured.

Copy `.env.example` to `.env` for local work. Keep `.env` private and never commit or paste its values into chat.
Use `neon env pull --service postgres --branch <branch> --file .env` to populate the local variables for a linked branch.

## Migrations

Run migrations against a development branch first:

```powershell
npm install
npm run db:migrate
```

The migration creates separate tables for each existing API collection. Each row keeps the original record as JSONB, along with a stable primary key and its original array position so the current API response shape and ordering can be preserved.

## First superadmin

The user chose a clean database; do not import records from the legacy database. After confirming the schema is applied to Neon `main`, run:

```powershell
.\scripts\bootstrap-admin.ps1
```

The script asks for the direct Neon connection URL and password using hidden prompts, and prompts for the superadmin email twice for confirmation. It displays the target host and requires typing `MAIN`. It rejects pooled URLs and refuses to write if any application table already contains records. It creates only the confirmed first superadmin, with a salted password hash. Do not use the development branch URL.

Before enabling dashboard sign-in, configure `ADMIN_SESSION_SECRET` in the backend environment with at least 32 random bytes. Keep it server-side; never paste it into chat or put it in either client.

The separate snapshot importer remains available for a future, explicitly approved migration, but it is not part of this clean-database setup. Local JSON snapshots are not an authoritative source.

## Backups and recovery

The Dashboard workspace contains an encrypted local backup and restore workflow, but it is not yet configured, scheduled, or restore-tested. No legacy records were imported; configure backups against Neon main with its direct connection URL before production data accumulates. See `BACKUP_AND_RECOVERY.md` in the companion Dashboard workspace.

On the current Neon Free plan, the documented history window is up to six hours (up to 1 GB of changes), with one manual snapshot. It is useful for recent incidents, not a long-term or independent backup. An off-device archive destination is still unconfigured.

Do not delete or retire the legacy JSON snapshots until the live data has been imported, verified, and a rollback has been tested.

## Security prerequisite for production

The legacy API key is still embedded in the Android client. Moving it to Render environment variables does not make it secret while the client ships it. Replace shared-key access with user sessions before rotating the key or exposing the new production database through the API. The dashboard now uses signed admin sessions rather than sending the shared key.

Passwords are stored as salted scrypt hashes; the authentication endpoints no longer accept legacy plaintext password records. Admin verification codes are delivered by the backend and are not returned or logged. After code verification, the dashboard receives an eight-hour signed session; admin API routes require that session. Non-admin routes still require the legacy API key until Android session authentication is implemented.
