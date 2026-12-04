# LocoVend Backend Deployment

This folder contains the backend source. The updated authentication and PostgreSQL changes are not deployed yet. Do not point the live service at Neon main until this version has been deployed and verified.

Database and first-admin setup are documented in [DATABASE_SETUP.md](./DATABASE_SETUP.md). The Render service needs these server-side environment variables:

- `DATABASE_URL`: pooled Neon `main` URL for application traffic.
- `ADMIN_SESSION_SECRET`: at least 32 random bytes; signs eight-hour dashboard sessions.
- `BREVO_API_KEY`: rotated email-provider key for admin verification messages.
- `BREVO_SENDER_EMAIL`: verified sender address configured in Brevo.
- `API_KEY`: legacy Android API key, retained until Android no longer depends on it.
- `PAYSTACK_SECRET_KEY`: optional payment integration key.

Keep every value in Render’s server environment only. Do not place database URLs or server secrets in Android or dashboard code. Leave the existing `API_KEY` unchanged until the Android client has migrated; rotate it during the final cutover.
