# Memoire

Memoire is a React 19 and Vite storytelling app with an Express 5 API. MongoDB stores accounts, journeys, moments and embedded comments. New images and videos use Cloudinary. See [the maintenance report](MAINTENANCE.md) for the audit, test evidence and remaining launch checks.

For the redesigned interface, see the [frontend guide](frontend/README.md) for current page behavior, the visual system, browser checks and artwork. The earlier maintenance report describes the application before this frontend pass.

## Local setup

Install Node 24 and MongoDB Community Server. In PowerShell, check that
`Get-Command mongod` finds the executable. The normal Windows MongoDB service
on port 27017 can stay running. Memoire starts its own authenticated instance
on 127.0.0.1:27018 for development.

From the repository root, run these commands once. Existing environment files
are preserved. The generated signing key stays in the ignored backend file.

```powershell
npm --prefix backend ci
npm --prefix frontend ci
if (!(Test-Path backend/.env)) {
  node -e "const fs=require('node:fs'); fs.writeFileSync('backend/.env',fs.readFileSync('backend/.env.example','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+require('node:crypto').randomBytes(48).toString('hex')),{flag:'wx',mode:0o600})"
}
if (!(Test-Path frontend/.env.development)) {
  Copy-Item frontend/.env.example frontend/.env.development
}
```

If upgrading, compare the files with [backend/.env.example](backend/.env.example)
and [frontend/.env.example](frontend/.env.example). Use a fresh terminal without
production overrides. Set `NODE_ENV=development`, `PORT=5000`,
`MONGO_URI=mongodb://127.0.0.1:27018/memoire_dev` and
`CLIENT_URL=http://localhost:5173`. Keep the local JWT key separate from Render.
The only frontend setting needed is `VITE_API_URL=http://localhost:5000/api`.

Run each command in a separate terminal at the repository root.

```powershell
npm --prefix backend run dev
```

```powershell
npm --prefix frontend run dev -- --port 5173 --strictPort
```

Alternatively, use `npm run dev` inside each directory. Open
[Memoire](http://localhost:5173) and check [API readiness](http://localhost:5000/health).
Use Ctrl+C to stop each terminal. Avoid running two backend watchers or starting
a second mongod manually on 27018. If startup fails, check
`Get-NetTCPConnection -State Listen -LocalPort 27018,5000,5173` and the private
`.mongo/local/mongod.log`. A refused loopback connection means the local listener
was unavailable. Atlas IP rules do not affect this connection.

The development launcher creates local operator and application credentials in
`.mongo/local` beside its data directory. Protect this ignored directory as a
unit. Never commit, share or discard it while keeping the database files.
The API signs in as `memoire_dev` with read/write access only to that database.
The launcher rejects other database URIs. Render uses `npm start` and its own
environment. No Atlas login is needed for development.

Text stories work without media credentials. For uploads, supply the three
Cloudinary variables in backend/.env using a development account. Development
uploads use the `memoire-dev/` prefix, and cleanup skips other prefixes. A folder
does not restrict the privileges of a shared API key. Never put secrets in Vite.

## Verification

The automated API suite uses a fresh random database on a separate local
MongoDB test service (default 27017) and an offline media transport. It ignores
backend/.env. Use a test-only instance that permits the suite to create its
database. The managed application account on 27018 cannot create test databases.

```powershell
$env:TEST_MONGO_PORT = '27017'
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix backend audit
npm --prefix frontend audit
```

Run the production build in a separate terminal. Keep the production URL out
of your development terminal.

```powershell
$env:VITE_API_URL = 'https://mern-blog-backend-0igg.onrender.com/api'
npm --prefix frontend run build
```

## Before updating an existing deployment

- Rotate any database credentials or signing keys previously committed to version control. Update private development settings separately. Rotating the JWT key invalidates active sessions. Do not reuse historical values.
- Verify a restorable Atlas backup and separately preserve any original local uploads. No bulk rewrite or index drop is part of this release. Confirm the intended database name and inspect existing indexes and duplicate names before rollout. Duplicate legacy usernames need individual review before any future backfill.
- Startup awaits the user, post and journey indexes. Existing users can omit the sparse unique usernameKey. Registration and profile edits also check username with case-insensitive collation. Post and Journey indexes support discovery, author and timeline queries. Allow index creation and budget startup time for large collections.
- Keep the existing root health check until the new backend serves /health successfully. Test a gallery and profile photo on staging, restart the service, and verify the same files still load before approving production.

## Deployment checklist

1. **MongoDB Atlas** — Confirm the cluster, database name and existing collections. The inspected URI lacks an explicit database name. Check which database holds the actual accounts before changing the path. A new name can make existing content appear missing. Configure a database user with read/write and index creation rights on the intended database. Encode reserved characters in credentials. Allow only approved Render outbound addresses in [Atlas network access](https://www.mongodb.com/docs/atlas/connect-to-cluster/). Verify SRV DNS resolution from the host. Do not open access globally.
2. **Render** — Select backend as the root, Node 24 as the runtime, `npm ci` as the build command and `npm start` as the start command. Leave [PORT to Render](https://render.com/docs/web-services) and set the [health check path](https://render.com/docs/health-checks) to `/health`. Set NODE_ENV to production. Supply MONGO_URI, JWT_SECRET (a randomly generated value of at least 32 characters) and CLIENT_URL (the exact frontend origin or comma-separated trusted origins, no paths). Confirm the repository's candidate origin `https://mern-blog-delta-olive.vercel.app`. If changing the signing key, plan a sign-in reset. Set TRUST_PROXY_HOPS to 1 only if the deployment has exactly one trusted proxy that overwrites forwarded client addresses. Otherwise verify the proxy configuration before relying on per-client throttling.
3. **Media** — Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on Render only. New uploads require all three. Existing /uploads links require their original files. Back up and inventory legacy files before redeploying. No migration runs automatically. Cloudinary delivery URLs can be shared outside the app. Use authenticated delivery before promising confidential media.
4. **Vercel** — Choose frontend as the root, Vite, Node 24, `npm ci`, `npm run build` and output directory `dist`. Set VITE_API_URL to the confirmed Render origin plus /api in the correct environment. Use a staging API for preview builds. Keep [the SPA rewrite](frontend/vercel.json) for [deep-link refreshes](https://vercel.com/docs/frameworks/frontend/vite). Rebuild after environment changes.
5. **Staging gate** — Confirm /health returns 200, allowed-origin preflight succeeds, and a new staging account can register, log in, refresh and log out. Exercise two-account privacy, upload actual images and videos, restart staging and verify delivery again. Review index creation logs and account counts. Obtain approval before releasing or changing production configuration.

### Verify API compatibility before promoting a frontend

Deploy the matching backend first. Keep the previous health check until the new
`/health` returns 200. When testing a trusted preview, include both exact HTTPS
origins in Render's comma-separated `CLIENT_URL`. The older backend treats
that variable as one origin, so apply the list with the new server version.
Remove temporary preview access after testing.

Run the read-only check from the repository root. Append the trusted preview
origin as another argument when applicable.

```sh
node backend/check-deployment.js https://mern-blog-backend-0igg.onrender.com https://mern-blog-delta-olive.vercel.app
```

Stop on a nonzero exit. A signed-out profile request should return 401 and
the public Journey list should return 200. A 404 for the profile or media
limits can indicate an older backend. Confirm the deployed Git revision and
run authenticated QA including a profile edit before promoting the frontend.

## API conventions

All data routes start with /api. Register with POST /auth/register and sign in with POST /auth/login. Send the JWT as a Bearer token for authenticated requests. Sessions expire after seven days. New usernames use 3–30 characters. New passwords require 8 characters and at most 72 UTF-8 bytes. Login preserves legacy password compatibility.

- /posts supports feed and creation. /posts/myposts lists the caller's moments. /posts/:id supports read, edit and delete. Repeat the multipart field `media` for each new file.
- /posts/:id/like toggles appreciation. /posts/:id/comments supports read and add. Only the commenter may delete /posts/:id/comments/:commentId.
- /journeys lists the caller's journeys and accepts creation. GET /journeys/public returns the public directory with author, entry count and engagement totals. GET /journeys/:id accepts guests for public timelines. Edits and deletion require ownership. Removing a journey detaches entries. Entries detached from a private journey become private.
- Guests can read the three newest public moments. Older public feed items expose title, ID, date and public parent journey. The same preview limit applies across timelines. Private journeys override public entry settings. Legacy followers-only moments remain author-only because no follow API exists.

- GET /auth/me returns the current account. PUT /auth/me accepts `username`, a single optional image in `avatar`, or `removeAvatar=true`. The JWT determines the account. Name changes preserve the ID, apply NFC normalization and trim whitespace. New and updated accounts use the existing unique username key.

## Gallery deployment and compatibility

Release the backend first. No data conversion is needed. GET /api/media-limits returns the server settings. Optional environment overrides take integer values in the following ranges. Out-of-range values use the default.

| Setting | Default | Allowed |
| --- | --- | --- |
| MEDIA_MAX_FILES | 5 | 1–8 |
| MEDIA_MAX_MB | 20 | 1–20 per file |
| AVATAR_MAX_MB | 5 | 1–10 per image |

Match these limits to the provider plan and available server memory. The upload parser buffers each request in memory. Verify simultaneous uploads and request timeouts on staging. Post media supports JPEG, PNG, GIF, WebP, MP4, WebM and MOV. Playback depends on the browser codec. Journey containers retain their existing cover behavior. Each entry can hold its own gallery.

The ordered `attachments` array mirrors its first item to `media`. Existing single-file records remain readable. When editing attachments, send the saved `mediaVersion` (default 0) and a JSON string in `mediaOrder` containing retained attachment IDs and zero-based file references such as `["new:0","<saved ID>"]`. A legacy attachment uses the post ID. Use `[]` to clear. Omit both fields and files for a text-only edit. A stale version returns 409.

The server checks remaining post, avatar and cover references before requesting deletion of an app-managed Cloudinary asset. Older files without verified ownership stay in storage. Review cleanup warnings manually after provider outages or ambiguous database writes. No automatic deletion job runs.
