# Blake Quality Plumbing Service, Inc.

The Artisan Home Services site layout, section flow, and office workflows, adapted for Blake Quality Plumbing Service, Inc. in Durham, North Carolina. The public site is a Vite React app. The API is a Hono app on **Cloudflare Pages Functions**, with Neon Postgres and Resend.

## Local development

```bash
npm install
npm run build
cp .env.example .dev.vars
npm run dev
```

`npm run dev` serves the built site with `wrangler pages dev` at http://localhost:8787. Leave `DATABASE_URL` empty to use the in-memory store for that process.

Local office login, created automatically in the preview store:

- Email: `office@blakequalityplumbing.local`
- Password: `12345` (override with `ADMIN_DEFAULT_PASSWORD` before any shared deploy)

## Cloudflare Pages

1. In the Cloudflare dashboard, create a **Pages** project and connect this GitHub repository.
2. Build command: `npm run build`
3. Build output directory: `dist`
4. Pages will also deploy the `functions/` directory. `/api/*` is handled by `functions/api/[[route]].ts` (`hono/cloudflare-pages` `handle(app)`).

Deploy from this machine after a build:

```bash
npm run build
npx wrangler pages deploy dist
```

Check the Functions bundle:

```bash
npx wrangler pages functions build
```

`wrangler.toml` sets `pages_build_output_dir = "./dist"` and does not set a Worker `main` entry.

## Environment variables

Set these in the Pages project under **Settings → Environment variables** for Production and Preview, or with Wrangler:

```bash
npx wrangler pages secret put DATABASE_URL
npx wrangler pages secret put SESSION_SECRET
npx wrangler pages secret put RESEND_API_KEY
npx wrangler pages secret put EMAIL_FROM
npx wrangler pages secret put NOTIFICATION_EMAIL
npx wrangler pages secret put APP_URL
```

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon pooled Postgres URL. When unset, the API uses memory. |
| `SESSION_SECRET` | Signs office session tokens. |
| `RESEND_API_KEY` | Resend API key. When missing, email is a logged preview and is not sent. |
| `EMAIL_FROM` | Verified sender, for example `Blake Quality Plumbing <notifications@yourdomain.com>`. |
| `NOTIFICATION_EMAIL` | Office inbox. Use `blakequalityplumbing@yahoo.com`. |
| `APP_URL` | Public origin with no trailing slash. Used in email links and the sitemap. |

`EMAIL_FROM` cannot be a Yahoo address. Yahoo is the notification inbox, not the sender.
