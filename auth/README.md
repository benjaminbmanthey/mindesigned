# Optional passkey accounts

Guest editing remains available. Files → Account appears on mindesigned.com when the browser supports WebAuthn JSON methods and the account endpoint is configured. A generated account name identifies the user. No email, password or subscription. Signing out does not remove or lock local maps. Keep another passkey in a separate store because there is no recovery after losing every key.

The Pages Function checks the origin and verifies user presence and verification via SimpleWebAuthn. One-time challenges last three minutes. The server stores a digest of each session token for up to 12 hours. Sign-out revokes that session. Adding a backup requires fresh verification. Expired records are pruned on subsequent challenge creation. The five-minute network limit is shared on school networks. Review usage, privacy, recovery and abuse controls before onboarding schools.

## Private cloud maps

Files → Cloud explicitly saves a named snapshot. Save changes replaces the selected revision. Save a copy creates a separate entry. On another device sign in with the same account and open the entry from Cloud. Only local recovery is automatic. Opening copies a document to the browser, including on shared devices. Signing out does not erase this copy.

POST /api/maps uses the verified session and a session-specific guard for all actions except listing. Cloudflare D1 stores ordinary JSON readable by authorised database administrators. No public link or end-to-end encryption. A successful update replaces the old contents. Confirming deletion removes the active map and its parts. Infrastructure backups may retain older records within the D1 recovery window. Keep independent downloads.

The stored UTF-8 document matches .mindesigned downloads. Required keys are format (Mindesigned), version (1, or 2 with video), theme, nextId, nodeList and edgeList. Optional background and view (scale, panX, panY) preserve presentation. Nodes store parent and children IDs, geometry, style, text, fold state and optional inline base64 media. The server checks the tree. The editor validates the full document before opening. No session, local reference or map owner is embedded in files. Limits are 8 MiB encoded per map, 100 maps and 64 MiB per account to bound shared database usage. Larger maps can still use Download.

Run node tests/cloud.cjs for disposable cross-device and ownership tests. Apply auth/maps.sql once after auth/schema.sql. This adds empty tables without modifying account records. Roll back the app to b0b7eb3 if necessary and retain both tables. Never reinitialise the database.

## Release checklist

- Use Node 24 and pnpm 11 with pnpm install --frozen-lockfile. Run node build.mjs from a clean checkout. Pages build output must be dist, with functions at repository root.
- Create an empty dedicated D1 database, apply auth/schema.sql once, and bind it as ACCOUNTS in production only. Do not use live data for testing. With no binding or on another hostname the endpoint returns 404.
- Run node tests/accounts.cjs with Playwright and Edge installed. The disposable server uses in-memory SQLite and virtual authenticators. Also check the Pages Functions bundle with Wrangler. Verify on real mobile and desktop devices before wider release.
- Check both the custom domain and Pages URL. Roll back to the previous static deployment if needed. Preserve the database.
