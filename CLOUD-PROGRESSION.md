# Cloud Progression — beta 0.9.4.4

Cloud accounts are optional. Without all credentials, the game remains playable as a guest, and the account panel reports unavailable. The beta database can be checked independently from OAuth; the official game uses no database from this setup.

## Activation
1. Provision a dedicated, durable PostgreSQL database for Tactical Strike Online beta, not a database used by any other game. Render free Postgres expires after 30 days; use it only for disposable testing.
2. In Google Cloud Console, configure an OAuth web application and authorized redirect URI exactly `https://tactical-strike-online-beta.onrender.com/api/cloud/callback`. Use the openid scope only. Configure consent and authorized test users as appropriate.
3. In Render beta service Environment, set `DATABASE_URL` (prefer the provider's internal URL when same region; use verified TLS for external connections), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and optionally `TSO_PUBLIC_ORIGIN` (defaults to the beta origin). Never place secrets in GitHub source or client code.
4. For hosted Supabase, provision the private `tso` schema with RLS and a dedicated limited backend role; set `TSO_DB_CA_PEM` to the official CA certificate downloaded from Supabase Database Settings (verified TLS, scoped to PostgreSQL), and set `TSO_DB_SCHEMA=tso` to require the pre-provisioned tables, rather than creating tables in public. Deploy and check GET /api/cloud/status: `databaseReady:true` confirms the three tables can be reached; `oauthConfigured:true` indicates both Google variables are present. Cloud accounts are enabled only when both checks are true. Verify Google sign-in, logout, an online completed match and the same account on another browser. Configure backups and retention before opening to users.

## Trust boundary
Guest and local profiles stay separate; they cannot be promoted to verified XP. The server creates match IDs and derives rewards from online match results for participating authenticated humans. The database locks player rows and stores unique match reward records in the same transaction, preventing repeated rewards or lost concurrent updates. The browser cannot submit XP or tokens. Private/custom matches with bots remain unranked, and anti-farming/anti-cheat and global ranking are not implemented. A process restart during a database outage may lose queued match settlements; production needs a durable match event queue, monitoring and backups.

Google OAuth exchanges the authorization code server-side with state and PKCE and retrieves the Google subject from UserInfo. No access token, Google email or password is stored. Session cookies are Secure, HttpOnly, SameSite=Lax, and database session tokens are hashed with seven-day expiry. Mutating account routes require the configured same-origin request and an authenticated session. Account access uses the session identity, not request-supplied user IDs.

## Testing
`npm test` includes cloud regression tests. Set `TEST_DATABASE_URL` to a disposable PostgreSQL database for integration tests (CI creates an isolated Postgres service). Do not point test fixtures at production. Real Google sign-in and cross-device tests require actual provider configuration.

References:
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/identity/openid-connect/openid-connect
- https://render.com/docs/free
- https://render.com/docs/postgresql-creating-connecting
