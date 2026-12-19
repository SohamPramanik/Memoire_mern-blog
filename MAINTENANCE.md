# Memoire maintenance report

## Initial diagnosis and priorities

Work began from a clean main branch at 14ed59e. Changes are local on fix/memoire-stability-and-enhancements. The repository confirms React, Vite, React Router, Axios, Express, Mongoose, bcryptjs, JWT, Multer and Cloudinary. It contains a Vercel rewrite but no authoritative live Render or Atlas settings. The original README overstated theme and profile management. Neither package had a test command.

| Priority | Evidence and action |
| --- | --- |
| P0 | The tracked frontend/.env sent every build without an override to localhost. Moved it to development mode and require an explicit production HTTPS API endpoint. Express previously listened and returned success before MongoDB connected. Startup now waits for the connection and account indexes. |
| P0 | Public comment reads and authenticated comment and like writes bypassed visibility checks. Journey privacy was ignored. Centralized the filters and restricted guest access at the server. |
| P1 | Original controller against fresh MongoDB returned 500 for a short name, 201 for valid input and 201 for malformed email with a one-character password. Mongoose checked the hash length. Input checks and duplicate responses now happen at the correct stage. The specific deployed failure remains unconfirmed. |
| P1 | Login returned id while the client stored _id. Repaired session restoration and comment ownership, removed response logging, handled 401s and invalid stored users, and fixed profile video handling. |
| P2 | Dependency advisories, missing request limits, provider error exposure, MIME-only checks, per-journey count queries, repeated comments requests, clipped registration and blank unknown routes. Addressed in this branch. |
| P3 | Defer optional features pending staging verification. Tags and a private draft workflow are candidates after launch checks. |

## Changes and compatibility

- New accounts use trimmed usernames and normalized email, bcrypt cost 12 and a sparse unique lowercased usernameKey. Existing accounts remain unchanged and are checked via a case-insensitive username index. Existing case variants may coexist. Audit those separately before any backfill. Email remains unique. Validation returns 400, duplicate registration 409, invalid credentials or session 401, forbidden comment deletion 403, unavailable or inaccessible stories 404, oversized media 413 and throttled auth 429.
- Startup requires MONGO_URI and JWT_SECRET. Production also requires CLIENT_URL and at least 32 signing-key characters. The locally configured secret falls below that production minimum. Connection errors expose only type and code. Readiness pings MongoDB. SIGTERM and SIGINT drain HTTP before disconnecting. Auth throttling is process-local.
- JWT remains in browser storage for compatibility. Logout clears the current browser session. Previously issued tokens remain valid until expiry or signing-key rotation. React renders story text without raw HTML. Server checks account existence and content ownership. Private collections detach entries as private. Followers-only visibility stays owner-only and the unavailable selector is disabled.
- Public details now match Explore's three-story preview. List responses use commentsCount instead of full threads. Guest lists omit liker IDs. Retrieve comments via the detail or comments endpoint. Feed and profile list queries project out comment text. Journey counts use one grouped query. Added owner, visibility and chronological indexes without dropping existing indexes.
- Route-based lazy loading, session-aware navigation, focus styles, reduced motion, a 404 route, form errors, a small monogram favicon and a mobile registration fix preserve the existing visual theme. Writing defaults to standalone to avoid accidental attachment to an unrelated journey. Journey-specific links select the intended mode. The profile moment total counts standalone posts. Appreciation includes journey entries.
- New uploads still use Cloudinary. Multer enforces size and checks file signatures before external upload. Replacement preserves the original public ID for cleanup. A failed provider delete can leave orphaned media. Header checks do not fully decode files. Legacy local uploads still need durable storage.
- No optional feature was launched. Moment deletion and journey metadata editing/deletion exist in the API only. No follow workflow, draft editor, bookmarks, tag authoring, public storyteller profile editor or server-side pagination was found. Explore has client-side search, tag filtering where data exists, sorting, reading estimates and progressive display.

## Verification

| Check | Observed result |
| --- | --- |
| Node 24.11.1, local MongoDB 8.3.2, npm start | API started with local overrides. Unreachable local database produced exit 1 before listening. /health returned 503 disconnected and 200 connected. |
| npm --prefix backend test | Five passing groups. Registration, concurrent username collision, hashes, login, invalid and expired tokens, authorization, timeline order, journey counts, private collections, CRUD, comment deletion, likes, preview, invalid and oversized multipart files, CORS, malformed JSON, missing routes and rate limits. |
| Media | Used synthetic PNG and MP4 headers with an offline Cloudinary transport for metadata, replacement and deletion. No external upload, playback or restart durability was verified. |
| Chrome against local Vite and API | Passed home, profile redirect, registration and duplicate feedback, login, refresh, create and edit, empty search, like persistence and unlike, comment and delete, new journey and entry edit, sorting control, logout, locked guest feed, load more, invalid-session recovery and unknown route. Checked horizontal overflow at 360 px and desktop routes at 1366 px. External fonts were isolated. The ad hoc browser harness is local QA tooling. |
| Frontend | ESLint clean and production build successful with the repository's candidate Render URL. Built assets checked for the local test API. |
| npm audit | Original totals were 12 backend and 16 frontend findings. Both final audits reported zero. Replaced nodemon with Node watch mode and updated compatible lockfile versions. |
| Atlas | Local SRV DNS lookup returned three records. No cluster connection or production data access attempted. |

## Files

- Root additions include .gitignore and MAINTENANCE.md. README.md contains [setup, variables, deployment steps and the staging checklist](README.md).
- Backend additions include .env.example, api.test.js and middleware/validate.js. Modified server.js, config/db.js, config/cloudinary.js, controllers/{auth,journey,post}Controller.js, middleware/{authMiddleware,upload}.js, models/{User,Journey,Post}.js, routes/postRoutes.js and both package files.
- Frontend moved .env to .env.development and added .env.example and public/memoire.svg. Updated index.html, vite.config.js, package-lock.json, src/App.jsx, src/index.css, src/services/api.js, components/{NavBar,ProtectedRoute}.jsx and pages/{Blogs,CreatePost,EditPost,JourneyPage,Login,PostDetails,Profile,Register}.jsx plus Register.css.

## Remaining release gates

1. Confirm the effective Vercel API URL, Render origin allowlist, proxy chain and signing key. Check Atlas network access, database user privileges, database name, actual indexes and any orphan references in an authorized staging copy. Local DNS success cannot validate these. Never change the database name on speculation.
2. Test real media formats, provider errors, legacy delivery, confidential media access and restart persistence in staging. Validate external fonts, additional browsers, keyboard and screen-reader flows, and exercise a real deployment restart.
3. Profile large feeds before server pagination. The full public list and private journey ID exclusion can grow. Monitor memory under simultaneous buffered uploads. Test multi-instance throttling and reconciliation after interrupted multi-document journey writes. Current local tests do not establish load capacity or transaction guarantees.
4. No production deployment, remote push, destructive migration or production configuration change was performed.
