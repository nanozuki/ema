# EMA

Exodus Media Awards

## Accounts and access

EMA has no accounts of its own. Visitors sign in at [exodus.ing](https://exodus.ing), which scopes its session cookie to `exodus.ing` so that `ema.exodus.ing` receives it. The server forwards that cookie to `GET {EXODUS_URL}/auth/session` to learn who the visitor is; see `src/lib/server/exodus.ts`.

Nominating and voting require a voter record linked to the exodus.ing account. A signed-in visitor gets one by opening the invite link, `/invite?key=<EMA_INVITE_KEY>`, optionally with `&redirect=<path>`.

Voters from before exodus.ing sign-in remain in the `voter` table with their login names and password hashes, unlinked, so they can be linked to exodus.ing accounts later.

## Configuration

| Variable         | Where                                  | Purpose                          |
| ---------------- | -------------------------------------- | -------------------------------- |
| `EXODUS_URL`     | `wrangler.toml`                        | The site that holds the accounts |
| `EMA_INVITE_KEY` | Secret in the Cloudflare Pages project | The key in the invite link       |

## Development

Copy `.env.example` to `.env`, then:

```shell
pnpm install
pnpm migration:local   # apply migrations to the local D1 database
pnpm dev --port 5174
```

Signing in locally needs an exodus.ing dev server on `http://localhost:5173` started with `TRUSTED_NEXT_ORIGINS=http://localhost:5174`.

## Database changes

Edit `src/lib/server/data/schema.ts`, run `pnpm migration:generate`, and commit the new file under `migrations/`. Apply it to production with `pnpm migration:prod` before deploying code that needs it.
