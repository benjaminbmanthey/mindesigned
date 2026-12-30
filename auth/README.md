# Optional passkey accounts

Guest editing remains available. Files → Account appears on mindesigned.com when the browser supports WebAuthn JSON methods and the account endpoint is configured. A generated account name identifies the user. No email, password, subscription or cloud map storage. Signing out does not remove or lock local maps. Keep another passkey in a separate store because there is no recovery after losing every key.

The Pages Function checks the origin and verifies user presence and verification via SimpleWebAuthn. One-time challenges last three minutes. The server stores a digest of each session token for up to 12 hours. Sign-out revokes that session. Adding a backup requires fresh verification. Expired records are pruned on subsequent challenge creation. The five-minute network limit is shared on school networks. Review usage, privacy, recovery and abuse controls before onboarding schools.

## Release checklist

- Use Node 24 and pnpm 11 with pnpm install --frozen-lockfile. Run node build.mjs from a clean checkout. Pages build output must be dist, with functions at repository root.
- Create an empty dedicated D1 database, apply auth/schema.sql once, and bind it as ACCOUNTS in production only. Do not use live data for testing. With no binding or on another hostname the endpoint returns 404.
- Run node tests/accounts.cjs with Playwright and Edge installed. The disposable server uses in-memory SQLite and virtual authenticators. Also check the Pages Functions bundle with Wrangler. Verify on real mobile and desktop devices before wider release.
- Check both the custom domain and Pages URL. Roll back to the previous static deployment if needed. Preserve the database.
